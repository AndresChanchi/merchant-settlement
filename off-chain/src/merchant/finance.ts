import {buildLoan,type CreditPlan} from './advance.js';
import {cst,deserializeAddress,deserializeDatum,guard,mConStr0,mConStr1,output,spend,TxBuilder,validity,type TxWallet,type UTxO} from '@meshsdk/core';
import {bundledBlueprint,findValidator,type GiftCardProvider} from '../contract.js';
import {bounded,hex,invariant} from './abi.js';

export const tokenName='4d532d54455354';
const deposit=3000000n;
export function units(raw:string){
  invariant(/^[1-9][0-9]{0,18}$/.test(raw),'Use positive whole units');
  return bounded(BigInt(raw));
}
export function splitIncome(total:bigint,bps:bigint){
  bounded(total);bounded(bps);
  invariant(bps<10000n,'Invalid percentage');
  const first=total*bps/10000n;
  return [bounded(first),bounded(total-first)] as const;
}
export function quote(ada:bigint,tokens:bigint,buy:boolean,input:bigint){
  const x=bounded(ada-deposit),y=bounded(tokens);
  const feeAdjusted=bounded(input)*997n;
  const out=bounded(feeAdjusted*(buy?y:x)/((buy?x:y)*1000n+feeAdjusted));
  const a=bounded(ada+(buy?input:-out)),b=bounded(tokens+(buy?-out:input));
  invariant((a-deposit)*b>=x*y,'Reserve loss');
  return {ada:a,tokens:b,out};
}
export function position(data:string[],amount:UTxO['output']['amount']){
  invariant(data.length===1||data.length===2,'Unknown position');
  const owner=hex(data[0],28),policy=data.length===2?hex(data[1],28):'';
  const unit=policy?policy+tokenName:'lovelace';
  const ada=units(amount.find(a=>a.unit==='lovelace')?.quantity??'');
  invariant(amount.length===data.length,'Unexpected assets');
  const tokens=policy?units(amount.find(a=>a.unit===unit)?.quantity??''):0n;
  invariant(!policy||ada>deposit,'Insufficient reserves');
  return {kind:policy?'pool':'credit',owner,policy,unit,ada,tokens};
}
function market(provider:GiftCardProvider){
  invariant(bundledBlueprint,'Build blueprint first');
  const code=cst.normalizePlutusScript(findValidator(bundledBlueprint,'finance.finance.spend'),'DoubleCBOR');
  const script={version:'V3' as const,code};
  const builder=new TxBuilder({provider,network:'preprod'});
  return {builder,script,address:builder.scriptAddress(script)};
}
export type Position=ReturnType<typeof position>&{ref:string;utxo:UTxO};
export async function positions(provider:GiftCardProvider){
  const {address}=market(provider);
  const rows=await provider.fetchAddressUTxOs(address);
  const seen=new Set<string>(),result:Position[]=[];
  for(const utxo of rows){
    const {input,output:o}=utxo;
    if(!o.plutusData||o.address!==address||o.scriptRef)continue;
    try{
      const ref=hex(input.txHash,32)+'#'+input.outputIndex;
      const d=deserializeDatum<{list:{bytes:string}[]}>(o.plutusData);
      const pos=position(d.list.map(x=>x.bytes),o.amount);
      if(!seen.has(ref)&&Number.isSafeInteger(input.outputIndex)&&input.outputIndex>=0){
        result.push({...pos,ref,utxo});seen.add(ref);
      }
    }catch{ /* Unsolicited malformed deposits do not form markets. */ }
  }
  return result;
}
export type Plan=CreditPlan
 | {kind:'credit';to:string;ada:bigint}
 | {kind:'pool';policy:string;ada:bigint;tokens:bigint}
 | {kind:'split';to:string;total:bigint;bps:bigint;policy:string}
 | {kind:'exit';ref:string}
 | {kind:'swap';ref:string;buy:boolean;amount:bigint;expected:bigint;policy:string};

export function paymentKey(address:string){
  invariant(/^addr_test1[a-z0-9]+$/.test(address),'Preprod address required');
  const data=deserializeAddress(address);
  invariant(data.pubKeyHash&&!data.scriptHash,'Payment key required');
  return hex(data.pubKeyHash,28);
}
export async function buildFinance(provider:GiftCardProvider,payer:TxWallet,plan:Plan,now:number){
  const {builder,script,address}=market(provider);
  const self=await payer.getChangeAddress(),owner=paymentKey(self);
  invariant(await payer.getNetworkId?.()===0&&Number.isSafeInteger(now)&&now>0,'Check Preprod');
  if(plan.kind==='borrow'||plan.kind==='loan')return buildLoan(provider,payer,plan,now,owner);
  const ttl=validity({from:now-60000,until:now+180000});
  const reserve=(key:string,policy:string,ada:bigint,tokens:bigint)=>output({
    address,label:'market',value:{lovelace:ada,[policy+tokenName]:tokens},
    datum:{type:'inline',data:[key,policy]}
  });
  if(plan.kind==='credit'){
    const holder=paymentKey(plan.to);
    invariant(bounded(plan.ada)>=3000000n,'Minimum 3 tADA');
    return builder.build([ttl,output({address,value:{lovelace:plan.ada},datum:{type:'inline',data:[holder]}})],{payer});
  }
  if(plan.kind==='split'){
    invariant(paymentKey(plan.to)!==owner,'Choose another recipient');
    const unit=hex(plan.policy,28)+tokenName;
    const [share,keep]=splitIncome(plan.total,plan.bps);
    return builder.build([ttl,output({address:plan.to,value:{lovelace:2000000n,[unit]:share}}),
      output({address:self,value:{lovelace:2000000n,[unit]:keep}})],{payer});
  }
  if(plan.kind==='pool'){
    return builder.build([ttl,reserve(owner,hex(plan.policy,28),bounded(bounded(plan.ada)+deposit),bounded(plan.tokens))],{payer});
  }
  const pos=(await positions(provider)).find(x=>x.ref===plan.ref);
  invariant(pos,'Position spent. Refresh.');
  if(plan.kind==='exit'){
    invariant(pos.owner===owner,'Different owner');
    const value:Record<string,bigint>={lovelace:pos.ada};
    if(pos.policy)value[pos.unit]=pos.tokens;
    return builder.build([ttl,guard.pubKey({keyHash:owner}),
      spend.plutus({script,utxo:pos.utxo,datum:'inline',redeemer:{data:mConStr0([])}}),
      output({address:self,value})],{payer});
  }
  invariant(plan.kind==='swap'&&pos.kind==='pool'&&pos.policy===plan.policy,'Different market');
  const next=quote(pos.ada,pos.tokens,plan.buy,plan.amount);
  invariant(next.out===plan.expected,'Quote changed');
  // Explicit principal output. Extra ADA for token outputs comes from the trader.
  const value:Record<string,bigint>=plan.buy?{lovelace:2000000n,[pos.unit]:next.out}:{lovelace:next.out};
  invariant(value.lovelace>=1000000n,'Trade too small');
  return builder.build([ttl,spend.plutus({script,utxo:pos.utxo,datum:'inline',redeemer:{data:tx=>mConStr1([tx.output('market')])}}),
    reserve(pos.owner,pos.policy,next.ada,next.tokens),output({address:self,value})],{payer});
}
