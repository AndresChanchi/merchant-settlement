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
