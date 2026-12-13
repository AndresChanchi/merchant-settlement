import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST,DEFAULT_PROTOCOL_PARAMETERS,serializeData} from '@meshsdk/core';
import {buildFinance,quote,tokenName} from '../../dist/merchant/finance.js';
import {derive} from '../../frontend/src/features/access/passkey.mjs';
import {payer} from '../../frontend/src/features/access/payer.mjs';
import {publicId} from '../../frontend/src/features/access/identity.mjs';

test('Preprod desk builds and signs seven paths with an embedded signer and separate collateral',async()=>{
 const id=await publicId('fixture','1'),k=await derive(id,new Uint8Array(32).fill(8)),to=await derive(id,new Uint8Array(32).fill(7));
 const policy='32'.repeat(28),unit=policy+tokenName;
 const coin=(n,v,tokens=0)=>({input:{txHash:'aa'.repeat(32),outputIndex:n},output:{address:k.address,amount:[{unit:'lovelace',quantity:String(v)},...(tokens?[{unit,quantity:String(tokens)}]:[])]}});
 const c=coin(1,5000000);
 const w=payer(k,[coin(0,54000000),coin(2,5000000,40000),c],[c],()=>true);
 const pool=coin(3,23000000,10000),credit=coin(4,6000000);
 pool.output.plutusData=serializeData([k.hash,policy]);credit.output.plutusData=serializeData([k.hash]);
 const provider={fetchCostModels:async()=>[DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST],
  fetchAddressUTxOs:async address=>[pool,credit].map(u=>({...u,output:{...u.output,address}})),fetchProtocolParameters:async()=>DEFAULT_PROTOCOL_PARAMETERS};
 const build=p=>buildFinance(provider,w,p,1797150000000);
 const ref=pool.input.txHash+'#3';
 const swap={kind:'swap',ref,policy,buy:true,amount:2000000n,expected:906n};
 for(const p of [{kind:'credit',ada:6000000n,to:to.address},{kind:'split',total:9900n,bps:7000n,policy,to:to.address},{kind:'pool',policy,ada:20000000n,tokens:10000n},swap,
  {...swap,buy:false,amount:1000n,expected:quote(23000000n,10000n,false,1000n).out},{kind:'exit',ref},{kind:'exit',ref:ref.slice(0,-1)+'4'}]){
  const tx=await build(p);w.approve(tx.txHash);await tx.sign({partial:false});
  assert(BigInt(tx.fee)>0n&&BigInt(tx.fee)<2000000n);
 }
 await assert.rejects(build({...swap,expected:905n}),/Quote changed/);
 await assert.rejects(build({...swap,ref:ref+'9'}),/Position spent/);
 await assert.rejects(build({...swap,policy:'22'.repeat(28)}),/Different market/);
 credit.output.plutusData=serializeData([to.hash]);
 await assert.rejects(build({kind:'exit',ref:ref.slice(0,-1)+'4'}),/Different owner/);
});

test('borrower and lender sign offer, acceptance, repayment, cancellation and default',async()=>{
 const {mConStr0,mConStr1}=await import('@meshsdk/core');
 const id=await publicId('fixture','loan'),a=await derive(id,new Uint8Array(32).fill(6)),b=await derive(id,new Uint8Array(32).fill(2));
 const now=1797150000000,due=now+86400000,ref='44'.repeat(32)+'#0';
 const coin=(address,v,n)=>({input:{txHash:n?'ab'.repeat(32):'44'.repeat(32),outputIndex:n},output:{address,amount:[{unit:'lovelace',quantity:String(v)}]}});
 let active=false;
 const provider={fetchCostModels:async()=>[DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST],
 fetchProtocolParameters:async()=>DEFAULT_PROTOCOL_PARAMETERS,fetchAddressUTxOs:async addr=>{
  const u=coin(addr,15000000,0);
  u.output.plutusData=serializeData(mConStr0([a.hash,b.hash,due,active?mConStr1([]):mConStr0([])]));
  return [u];
 }};
 for(const [action,k] of [['borrow',a],['cancel',a],['accept',b],['repay',a],['claim',b]]){
  const w=payer(k,[coin(k.address,60000000,1)],[coin(k.address,5000000,2)],()=>true);
  const plan=action==='borrow'?{kind:'borrow',lender:b.hash,due}:{kind:'loan',ref,action};
  const tx=await buildFinance(provider,w,plan,action==='claim'?due+120000:now);
  w.approve(tx.txHash);await tx.sign({partial:false});
  if(action==='accept')active=true;
 }
});

test('a single withdrawal pays both recipients from the selected invoice',async()=>{
 const {MerchantProtocol}=await import('../../dist/merchant/protocol.js');
 const {accountData,lotData}=await import('../../dist/merchant/abi.js');
 const id=await publicId('fixture','invoice'),a=await derive(id,new Uint8Array(32).fill(6)),b=await derive(id,new Uint8Array(32).fill(2));
 const coin=(address,v,n)=>({input:{txHash:String(n).repeat(64),outputIndex:n},output:{address,amount:[{unit:'lovelace',quantity:String(v)}]}});
 const wallet=payer(a,[coin(a.address,60000000,1)],[coin(a.address,5000000,2)],()=>true);
 const provider={fetchCostModels:async()=>[DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST],fetchProtocolParameters:async()=>DEFAULT_PROTOCOL_PARAMETERS};
 const p=new MerchantProtocol({wallet,provider,network:'preprod',settings:{policyId:'11'.repeat(28),tokenName:'73657474696e6773',address:''}});
 const asset={name:tokenName,policy:'32'.repeat(28)},marker='33'.repeat(32);
 const account={marker,asset,root:{members:[a.hash],threshold:1},revision:0n};
 const anchor=coin(p.scripts.merchantAddress,5000000,3),lot=coin(p.scripts.treasuryAddress,3000000,4);
 anchor.output.amount.push({unit:p.scripts.merchantPolicy+marker,quantity:'1'});
 anchor.output.plutusData=serializeData(accountData(account));
 lot.output.amount.push({unit:asset.policy+tokenName,quantity:'9900'});
 lot.output.plutusData=serializeData(lotData({marker,asset}));
 const rule={ref:lot.input.txHash,total:9900n,pct:30n,address:b.address,partner:b.hash};
 const build=r=>p.withdraw({utxo:anchor,datum:account},[{utxo:lot,datum:{marker,asset}}],[a.hash],a.hash,r);
 const tx=await build(rule);
 wallet.approve(tx.txHash);await tx.sign({partial:false});
 const {cst}=await import('@meshsdk/core');
 const outputs=cst.Transaction.fromCbor(cst.HexBlob(tx.tx)).body().outputs();
 for(const [addr,n] of [[a.address,6930n],[b.address,2970n]])assert(outputs.some(o=>o.address().toBech32()===addr&&o.amount().multiasset()?.get(asset.policy+tokenName)===n));
 await assert.rejects(build({...rule,address:a.address}));
 await assert.rejects(build({...rule,ref:anchor.input.txHash}));
});
