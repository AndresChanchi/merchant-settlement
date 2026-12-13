import {loanParty} from './loan-address.js';
import {cst,deserializeDatum,guard,mConStr0,mConStr1,mConStr2,mConStr3,output,spend,TxBuilder,validity,serializeAddressObj,pubKeyAddress,type TxWallet,type UTxO} from '@meshsdk/core';
import {bundledBlueprint,findValidator,type GiftCardProvider} from '../contract.js';
import {hex,invariant} from './abi.js';
import {repayment} from './terms.js';
export type Debt={borrower:string;lender:string;active:boolean;due:number;bs:string;ls:string;v2:boolean};
export type Advance=Debt & {utxo:UTxO;ref:string};
export type CreditPlan={kind:'borrow';lender:string;lenderAddress?:string;due:number}|{kind:'loan';ref:string;action:'cancel'|'accept'|'repay'|'claim'};
function contract(provider:GiftCardProvider,v2=false){
 invariant(bundledBlueprint,'Build blueprint');
 const code=cst.normalizePlutusScript(findValidator(bundledBlueprint,v2?'advance_base.advance_base.spend':'advance.advance.spend'),'DoubleCBOR');
 const script={version:'V3' as const,code},builder=new TxBuilder({provider,network:'preprod'});
 return {builder,script,address:builder.scriptAddress(script)};
}
export function parseLoan(raw:string,v2=false):Debt{
 const d=deserializeDatum<any>(raw),[b,l,...tail]=d.fields;
 const [t,a]=tail.slice(-2);
 const stake=(v:any)=>v.bytes===''?'':hex(v.bytes,28);
 const bs=v2?stake(tail[0]):'',ls=v2?stake(tail[1]):'';
 const borrower=hex(b.bytes,28),lender=hex(l.bytes,28),due=Number(t.int);
 invariant(d.constructor===0n&&d.fields.length===(v2?6:4)&&borrower!==lender&&Number.isSafeInteger(due)&&due>0&&due<8640000000000000&&a.fields.length===0&&(a.constructor===0n||a.constructor===1n),'Invalid loan');
 return {borrower,lender,bs,ls,v2,due,active:a.constructor===1n};
}
export async function loans(provider:GiftCardProvider,key:string){
 const rows:Advance[]=[];
 await Promise.all([true,false].map(async v2=>{
 const {address}=contract(provider,v2);
 for(const utxo of await provider.fetchAddressUTxOs(address)){
  const o=utxo.output;
  if(o.address!==address||o.scriptRef||!o.plutusData||o.amount.length!==1||o.amount[0]?.unit!=='lovelace'||o.amount[0].quantity!=='15000000')continue;
  try{
   const d=parseLoan(o.plutusData,v2);
   if([d.borrower,d.lender].includes(key))rows.push({...d,utxo,ref:hex(utxo.input.txHash,32)+'#'+utxo.input.outputIndex});
  }catch{ /* Ignore unrelated deposits */ }
 }
 }));
 return rows.sort((a,b)=>a.ref.localeCompare(b.ref));
}
export async function buildLoan(provider:GiftCardProvider,payer:TxWallet,p:CreditPlan,now:number,owner:string){
 const self=loanParty(await payer.getChangeAddress());
 invariant(self.key===owner,'Account changed');
 const r=p.kind==='loan'?(await loans(provider,owner)).find(x=>x.ref===p.ref):undefined;
 const other=p.kind==='borrow'&&p.lenderAddress?loanParty(p.lenderAddress):undefined;
 const v2=r?.v2??!!other,bs=r?.bs??self.stake,ls=r?.ls??other?.stake??'';
 const {address,builder,script}=contract(provider,v2);
 const lock=(b:string,l:string,due:number,active:boolean)=>output({label:'lock',address,value:{lovelace:15000000n},
  datum:{type:'inline',data:mConStr0([b,l,...(v2?[bs,ls]:[]),due,active?mConStr1([]):mConStr0([])])}});
 const pay=(key:string,n:bigint)=>output({address:serializeAddressObj(pubKeyAddress(key,r?.v2?(key===r.borrower?bs:ls)||undefined:undefined),0),value:{lovelace:n}});
 const ttl=(until=now+180000,from=now-60000)=>validity({from,until});
 if(p.kind==='borrow'){
  invariant(other?other.key===p.lender:!self.stake,'Check lender address');
  invariant(hex(p.lender,28)!==owner&&Number.isSafeInteger(p.due)&&p.due>=now+82800000&&p.due<=now+87000000,'Refresh terms');
  return builder.build([ttl(),lock(owner,p.lender,p.due,false)],{payer});
 }

 invariant(r,'Refresh loans');
 const {borrower:b,lender:l,due,active}=r;
 const action=active?repayment(b,l,owner,due,now):owner===b?'cancel':'accept';
 invariant(action===p.action,'Stale loan');
 const sign=guard.pubKey({keyHash:owner});
 if(action==='accept'){
  invariant(now+3800000<due,'Offer expired');
  return builder.build([ttl(),sign,spend.plutus({script,utxo:r.utxo,datum:'inline',redeemer:{data:tx=>mConStr1([tx.output('lock')])}}),lock(b,l,due,true),pay(b,10000000n)],{payer});
 }
 const exit=spend.plutus({script,utxo:r.utxo,datum:'inline',redeemer:{data:action==='cancel'?mConStr0([]):action==='claim'?mConStr3([]):mConStr2([])}});
 const window=action==='repay'?ttl(Math.min(now+180000,due-2000)):action==='claim'?ttl(now+180000,due+1000):ttl();
 return builder.build([window,sign,exit,pay(owner,15000000n),...(action==='repay'?[pay(l,11000000n)]:[])],{payer});
}
