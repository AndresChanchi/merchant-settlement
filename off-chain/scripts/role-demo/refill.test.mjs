import {canRefill,poolV2} from '../../frontend/src/features/access/refill.mjs';
import {reserve} from '../../frontend/src/features/access/reserve.mjs';
test('V2 reserve and self grant eligibility',()=>{
 assert.match(poolV2,/^v2-[a-f0-9]{64}\.1$/);
 assert.equal(reserve(510000000n,[],null,true).tickets,20);
 assert(!canRefill(0n));assert(!canRefill(undefined));assert(canRefill(6600000n));
});
import {DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST,DEFAULT_PROTOCOL_PARAMETERS,TxBuilder,serializeData} from '@meshsdk/core';
import {community,poolIdentity} from '../../dist/merchant/community.js';
import {derive} from '../../frontend/src/features/access/passkey.mjs';
import {payer} from '../../frontend/src/features/access/payer.mjs';
import {publicId} from '../../frontend/src/features/access/identity.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('Google receives its own V2 payout without an extension',async()=>{
const id=await publicId('fixture','1'),k=await derive(id,new Uint8Array(32).fill(8)),to=await derive(id,new Uint8Array(32).fill(7));
const coin=(n,v)=>({input:{txHash:'aa'.repeat(32),outputIndex:n},output:{address:k.address,amount:[{unit:'lovelace',quantity:String(v)}]}});
const seed=coin(0,1650000),c=coin(1,5000000),ref='v2-'+seed.input.txHash+'.0';
const {script,unit}=poolIdentity(ref);
const address=new TxBuilder({network:'preprod',params:DEFAULT_PROTOCOL_PARAMETERS}).scriptAddress(script);
const pool=coin(3,35000000);
Object.assign(pool.output,{address,plutusData:serializeData([])});
pool.output.amount.push({unit,quantity:'1'});
const w=payer(k,[seed,c],[c],()=>true);
const provider={fetchCostModels:async()=>[DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST],fetchAddressUTxOs:async()=>[pool],fetchProtocolParameters:async()=>DEFAULT_PROTOCOL_PARAMETERS};
for(const [x,y] of [[undefined,k.address]]){
 const tx=await community(provider,w,ref,x,y,'preprod',undefined,x?40:y?1:2);
 assert.deepEqual(tx.outputs.filter(o=>o.address===k.address&&!o.change).map(o=>o.value.lovelace),[19000000n,5000000n]);w.approve(tx.txHash);
 await tx.sign({partial:false});
 assert.match(tx.txHash,/^[0-9a-f]{64}$/);
 assert(tx.fee>0n&&tx.fee<2000000n);
}
});
import {voucher,claim} from '../../frontend/src/features/access/voucher.mjs';
import {random,encode} from '../../frontend/src/features/access/identity.mjs';
test('one 7 ADA starter gives an empty account separate collateral and spendable change',async()=>{
 const bank=await voucher(encode(random(32))),dest=await voucher(encode(random(32)));
 const u={input:{txHash:'cc'.repeat(32),outputIndex:0},output:{address:bank.address,amount:[{unit:'lovelace',quantity:'7000000'}]}};
 const builder=new TxBuilder({network:'preprod',params:DEFAULT_PROTOCOL_PARAMETERS});
 const {tx,wallet}=await claim(bank,[u],dest.address,builder,7000000n);
 wallet.approve(tx.txHash);await tx.sign({partial:false});
 assert(tx.outputs.every(o=>o.address===dest.address));
 assert(tx.outputs.some(o=>o.value.lovelace===5000000n));
 await assert.rejects(claim(bank,[],dest.address,builder,7000000n));
 await assert.rejects(claim(bank,[u,u],dest.address,builder,7000000n));
});
