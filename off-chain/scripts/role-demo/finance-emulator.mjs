import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {cst,serializeData,mConStr0,mConStr1,TxBuilder,DEFAULT_PROTOCOL_PARAMETERS} from '@meshsdk/core';
import {bundledBlueprint,findValidator} from '../../dist/contract.js';
import {quote,tokenName,splitIncome} from '../../dist/merchant/finance.js';
const {Lucid,Emulator,CML,validatorToAddress,credentialToAddress,keyHashToCredential}=await import(pathToFileURL(process.argv[2]));
function user(){
 const sk=CML.PrivateKey.generate_ed25519(),hash=sk.to_public().hash().to_hex();
 return {sk,hash,address:credentialToAddress('Custom',keyHashToCredential(hash))};
}
const lp=user(),other=user(),policy='ab'.repeat(28),unit=policy+tokenName;
const ledger=new Emulator([lp,other].flatMap(u=>[100n,8n,9n].map(x=>({address:u.address,assets:{lovelace:x*1000000n,...(x===100n?{[unit]:20000n}:{})}}))));
const lucid=await Lucid(ledger,'Custom');
const use=u=>lucid.selectWallet.fromPrivateKey(u.sk.to_bech32());
use(lp);ledger.awaitSlot(100);
const code=cst.normalizePlutusScript(findValidator(bundledBlueprint,'finance.finance.spend'),'DoubleCBOR');
const script={type:'PlutusV3',script:code},addr=validatorToAddress('Custom',script);
assert.equal(addr,new TxBuilder({network:'preprod',params:DEFAULT_PROTOCOL_PARAMETERS}).scriptAddress({code,version:'V3'}));
const data=(...xs)=>({kind:'inline',value:serializeData(xs)});
async function send(built){
 const signed=await (await built).sign.withWallet().complete();
 await signed.submit();ledger.awaitBlock(1);
}
const state=async()=>await lucid.utxosAt(addr);
const pay=(a,t)=>({lovelace:a,[unit]:t});
const [share,keep]=splitIncome(9900n,7000n);
await send(lucid.newTx().pay.ToContract(addr,data(lp.hash,policy),pay(23000000n,10000n))
 .pay.ToContract(addr,data(other.hash),{lovelace:6000000n})
 .pay.ToAddress(other.address,pay(2000000n,share))
 .pay.ToAddress(lp.address,pay(2000000n,keep)).complete());
const first=await state(),credit=first.find(x=>!x.assets[unit]);
assert.equal(first.length,2);
assert((await lucid.utxosAt(other.address)).some(x=>x.assets[unit]===share));
assert((await lucid.utxosAt(lp.address)).some(x=>x.assets[unit]===keep));
const exit=(u,key)=>lucid.newTx().collectFrom([u],serializeData(mConStr0([]))).attach.SpendingValidator(script).addSignerKey(key).complete();
await assert.rejects(exit(credit,lp.hash));
use(other);
await send(exit(credit,other.hash));
assert.equal((await state()).length,1);
const trade=(u,a,t)=>lucid.newTx().collectFrom([u],serializeData(mConStr1([0]))).attach.SpendingValidator(script)
 .pay.ToContract(addr,data(lp.hash,policy),pay(a,t)).complete();
let [pool]=await state();
const buy=quote(23000000n,10000n,true,2000000n);
await assert.rejects(trade(pool,buy.ada,buy.tokens-1n));
await assert.rejects(exit(pool,other.hash));
await send(trade(pool,buy.ada,buy.tokens));
[pool]=await state();
assert.equal(pool.assets[unit],9094n);
const sell=quote(buy.ada,buy.tokens,false,500n);
await send(trade(pool,sell.ada,sell.tokens));
[pool]=await state();
assert.equal(pool.assets.lovelace,sell.ada);
use(lp);await send(exit(pool,lp.hash));
assert.equal((await state()).length,0);
console.log('PASS Plutus V3 · credit, distribution, buy, sell, close and unauthorized spends');

const {mConStr2,mConStr3}=await import('@meshsdk/core');
for(const v2 of [false,true]){
const base=(a,b)=>v2?credentialToAddress('Custom',keyHashToCredential(a.hash),keyHashToCredential(b.hash)):a.address;
const advance={type:'PlutusV3',script:cst.normalizePlutusScript(findValidator(bundledBlueprint,v2?'advance_base.advance_base.spend':'advance.advance.spend'),'DoubleCBOR')};
const escrow=validatorToAddress('Custom',advance);
for(const late of [false,true]){
 use(lp);
 const due=ledger.now()+86400000;
 const lock=active=>({kind:'inline',value:serializeData(mConStr0([lp.hash,other.hash,...(v2?[other.hash,lp.hash]:[]),due,active?mConStr1([]):mConStr0([])]))});
 const deposit={lovelace:15000000n};
 await send(lucid.newTx().pay.ToContract(escrow,lock(false),deposit).complete());
 const [offer]=await lucid.utxosAt(escrow);
 const consume=(u,action,actor)=>lucid.newTx().collectFrom([u],serializeData(action)).attach.SpendingValidator(advance).addSignerKey(actor.hash);
 use(other);
 if(v2)await assert.rejects(consume(offer,mConStr1([0]),other).validTo(ledger.now()+180000).pay.ToContract(escrow,lock(true),deposit).pay.ToAddress(lp.address,{lovelace:10000000n}).complete());
 await send(consume(offer,mConStr1([0]),other).validTo(ledger.now()+180000).pay.ToContract(escrow,lock(true),deposit).pay.ToAddress(base(lp,other),{lovelace:10000000n}).complete());
 const [debt]=await lucid.utxosAt(escrow);
 await assert.rejects(consume(debt,mConStr3([]),other).validFrom(ledger.now()-5000).complete());
 if(late){
  ledger.awaitSlot(86500);
  await send(consume(debt,mConStr3([]),other).validFrom(ledger.now()-5000).complete());
 }else{
  use(lp);
  await assert.rejects(consume(debt,mConStr2([]),lp).validTo(ledger.now()+180000).pay.ToAddress(base(other,lp),{lovelace:10999999n}).complete());
  await send(consume(debt,mConStr2([]),lp).validTo(ledger.now()+180000).pay.ToAddress(base(other,lp),{lovelace:11000000n}).complete());
 }
 assert.equal((await lucid.utxosAt(escrow)).length,0);
}
console.log(v2?'base':'legacy','PASS Plutus V3 · bilateral credit, repayment, expired claim and rejected early seizure');
}
