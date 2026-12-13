import {DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST,DEFAULT_PROTOCOL_PARAMETERS,TxBuilder,serializeData} from '@meshsdk/core';
import {community,poolIdentity} from '../../dist/merchant/community.js';
import {derive} from '../../frontend/src/features/access/passkey.mjs';
import {payer} from '../../frontend/src/features/access/payer.mjs';
import {publicId} from '../../frontend/src/features/access/identity.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
test('Mesh builds and signs pool mint, contribution and release offline',async()=>{
const id=await publicId('fixture','1'),k=await derive(id,new Uint8Array(32).fill(8)),to=await derive(id,new Uint8Array(32).fill(7));
const coin=(n,v)=>({input:{txHash:'aa'.repeat(32),outputIndex:n},output:{address:k.address,amount:[{unit:'lovelace',quantity:String(v)}]}});
const seed=coin(0,54000000),c=coin(1,5000000),ref=seed.input.txHash+'.0';
const {script,unit}=poolIdentity(ref);
const address=new TxBuilder({network:'preprod',params:DEFAULT_PROTOCOL_PARAMETERS}).scriptAddress(script);
const pool=coin(3,23000000);
Object.assign(pool.output,{address,plutusData:serializeData([])});
pool.output.amount.push({unit,quantity:'1'});
const w=payer(k,[seed,c],[c],()=>true);
const provider={fetchCostModels:async()=>[DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST],fetchAddressUTxOs:async()=>[pool],fetchProtocolParameters:async()=>DEFAULT_PROTOCOL_PARAMETERS};
for(const [x,y] of [[seed,undefined],[undefined,undefined],[undefined,to.address]]){
 const tx=await community(provider,w,ref,x,y);
 w.approve(tx.txHash);
 await tx.sign({partial:false});
 assert.match(tx.txHash,/^[0-9a-f]{64}$/);
 assert(tx.fee>0n&&tx.fee<2000000n);
}
});

test('Mesh V2 builds and signs pool mint, contribution and release offline',async()=>{
const id=await publicId('fixture','1'),k=await derive(id,new Uint8Array(32).fill(8)),to=await derive(id,new Uint8Array(32).fill(7));
const coin=(n,v)=>({input:{txHash:'aa'.repeat(32),outputIndex:n},output:{address:k.address,amount:[{unit:'lovelace',quantity:String(v)}]}});
const seed=coin(0,1050000000),c=coin(1,5000000),ref='v2-'+seed.input.txHash+'.0';
const {script,unit}=poolIdentity(ref);
const address=new TxBuilder({network:'preprod',params:DEFAULT_PROTOCOL_PARAMETERS}).scriptAddress(script);
const pool=coin(3,35000000);
Object.assign(pool.output,{address,plutusData:serializeData([])});
pool.output.amount.push({unit,quantity:'1'});
const w=payer(k,[seed,c],[c],()=>true);
const provider={fetchCostModels:async()=>[DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST],fetchAddressUTxOs:async()=>[pool],fetchProtocolParameters:async()=>DEFAULT_PROTOCOL_PARAMETERS};
for(const [x,y] of [[seed,undefined],[undefined,undefined],[undefined,to.address]]){
 const tx=await community(provider,w,ref,x,y,'preprod',undefined,x?40:y?1:2);
 w.approve(tx.txHash);
 await tx.sign({partial:false});
 assert.match(tx.txHash,/^[0-9a-f]{64}$/);
 assert(tx.fee>0n&&tx.fee<2000000n);
}
});
