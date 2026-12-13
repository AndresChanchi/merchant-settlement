import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cst} from '@meshsdk/core';
import {generateKeyPairSync,sign} from 'node:crypto';
import {body,signedGrant,eligible,sourceAddress} from '../../frontend/src/features/access/sapphire.mjs';
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
const pub=publicKey.export({type:'spki',format:'der'}).subarray(-32).toString('hex');
const dest='11'.repeat(28),input={txHash:'ab'.repeat(32),outputIndex:0};
test('Cardano CBOR and Solidity agree on 100 tADA paid without a recipient input',async()=>{
 const address=await sourceAddress(pub);
 const coin={input,output:{address,amount:[{unit:'lovelace',quantity:'100300000'}]}};
 assert(eligible(coin,address));assert(!eligible(coin,address+'x'));
 assert(!eligible({...coin,output:{...coin.output,amount:[...coin.output.amount,...coin.output.amount]}},address));
 for(const n of [0,23,24,255,256,65535]){
  const x={...input,outputIndex:n};
  const hash=cst.blake2b.hash(body(x,dest),32);
  if(n===0)assert.equal(hash,'e84bd99d667c986b8108c83f0bdccef3447524767142daa7e8b6b51cf9f266b9');
  const sig=sign(null,Buffer.from(hash,'hex'),privateKey).toString('hex');
  const {raw,id}=await signedGrant(x,dest,pub,sig);
  const tx=cst.Transaction.fromCbor(cst.HexBlob(raw)),b=tx.body();
  assert.equal(id,hash);assert.equal(tx.getId(),hash);assert.equal(b.inputs().size(),1);
  assert.equal(b.fee(),300000n);
  assert.deepEqual(b.outputs().map(o=>o.amount().coin()),[95000000n,5000000n]);
  assert(b.outputs().every(o=>o.address().toBytes()==='60'+dest));
  await assert.rejects(signedGrant(x,'22'.repeat(28),pub,sig));
 }
 assert.throws(()=>body({...input,outputIndex:65536},dest));
});
