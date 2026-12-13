import {cst,deserializeDatum,guard,mConStr0,mConStr1,mConStr2,mConStr3,output,spend,TxBuilder,validity,serializeAddressObj,pubKeyAddress,type TxWallet,type UTxO} from '@meshsdk/core';
import {bundledBlueprint,findValidator,type GiftCardProvider} from '../contract.js';
import {hex,invariant} from './abi.js';
import {repayment} from './terms.js';
export type Debt={borrower:string;lender:string;active:boolean;due:number};
export type Advance=Debt & {utxo:UTxO;ref:string};
export type CreditPlan={kind:'borrow';lender:string;due:number}|{kind:'loan';ref:string;action:'cancel'|'accept'|'repay'|'claim'};
function contract(provider:GiftCardProvider){
 invariant(bundledBlueprint,'Build blueprint');
 const code=cst.normalizePlutusScript(findValidator(bundledBlueprint,'advance.advance.spend'),'DoubleCBOR');
 const script={version:'V3' as const,code},builder=new TxBuilder({provider,network:'preprod'});
 return {builder,script,address:builder.scriptAddress(script)};
}
export function parseLoan(raw:string):Debt{
 const d=deserializeDatum<any>(raw),[b,l,t,a]=d.fields;
 const borrower=hex(b.bytes,28),lender=hex(l.bytes,28),due=Number(t.int);
 invariant(d.constructor===0n&&d.fields.length===4&&borrower!==lender&&Number.isSafeInteger(due)&&due>0&&due<8640000000000000&&a.fields.length===0&&(a.constructor===0n||a.constructor===1n),'Invalid loan');
 return {borrower,lender,due,active:a.constructor===1n};
}
export async function loans(provider:GiftCardProvider,key:string){
 const {address}=contract(provider);
 const rows:Advance[]=[];
 for(const utxo of await provider.fetchAddressUTxOs(address)){
  const o=utxo.output;
  if(o.address!==address||o.scriptRef||!o.plutusData||o.amount.length!==1||o.amount[0]?.unit!=='lovelace'||o.amount[0].quantity!=='15000000')continue;
  try{
   const d=parseLoan(o.plutusData);
   if([d.borrower,d.lender].includes(key))rows.push({...d,utxo,ref:hex(utxo.input.txHash,32)+'#'+utxo.input.outputIndex});
  }catch{ /* Ignore unrelated deposits */ }
 }
 return rows;
}
export async function buildLoan(provider:GiftCardProvider,payer:TxWallet,p:CreditPlan,now:number,owner:string){
 const {address,builder,script}=contract(provider);
 const lock=(b:string,l:string,due:number,active:boolean)=>output({label:'lock',address,value:{lovelace:15000000n},
  datum:{type:'inline',data:mConStr0([b,l,due,active?mConStr1([]):mConStr0([])])}});
 const pay=(key:string,n:bigint)=>output({address:serializeAddressObj(pubKeyAddress(key),0),value:{lovelace:n}});
 const ttl=(until=now+180000,from=now-60000)=>validity({from,until});
 if(p.kind==='borrow'){
  invariant(hex(p.lender,28)!==owner&&Number.isSafeInteger(p.due)&&p.due>=now+82800000&&p.due<=now+87000000,'Refresh terms');
  return builder.build([ttl(),lock(owner,p.lender,p.due,false)],{payer});
 }
 const r=(await loans(provider,owner)).find(x=>x.ref===p.ref);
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
