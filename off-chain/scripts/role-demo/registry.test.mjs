import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST,DEFAULT_PROTOCOL_PARAMETERS,serializeData} from '@meshsdk/core';
import {registry,publication,datum,identify} from '../registry/protocol.mjs';
import {attest} from '../../../tools/openid-oracle/local.mjs';
import {payer} from '../../frontend/src/features/access/payer.mjs';
import {derive} from '../../frontend/src/features/access/passkey.mjs';
import {publicId} from '../../frontend/src/features/access/identity.mjs';
const domain='cc'.repeat(32),ref='ab'.repeat(32)+'.0';
const jwks={keys:[{kid:'demo',alg:'RS256',use:'sig',kty:'RSA',e:'AQAB',n:Buffer.alloc(256,129).toString('base64url')}]};
const {privateKey}=generateKeyPairSync('ec',{namedCurve:'secp256k1'});
const now=Date.now();
const make=(time)=>attest(jwks,identify(domain,ref),time,time+300000,privateKey);
test('matches the Aiken deployment vector and isolates networks',()=>{
 assert.equal(identify(domain,ref),'27278eb30f2cf18a353534967e0dba364c82dafa930d0077e3babadc311226fa');
 assert.notEqual(identify(domain,ref),identify('01'.repeat(32),ref));
});
test('Mesh signs registry mint and refresh, rejects replay and tampering',async()=>{
 const k=await derive(await publicId('fixture','1'),new Uint8Array(32).fill(9));
 const coin=(n,v)=>({input:{txHash:'ab'.repeat(32),outputIndex:n},output:{address:k.address,amount:[{unit:'lovelace',quantity:String(v)}]}});
 const seed=coin(0,32000000),c=coin(1,5000000);
 const w=payer(k,[seed,c],[c],()=>true);
 const provider={fetchCostModels:async()=>[DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST],fetchProtocolParameters:async()=>DEFAULT_PROTOCOL_PARAMETERS};
 const a=make(now-20000),b=make(now-5000);
 const reg=registry(provider,domain,ref,a.publicKey);
 const prior={input:{txHash:'ef'.repeat(32),outputIndex:0},output:{address:reg.address,amount:[{unit:'lovelace',quantity:'5000000'},{unit:reg.unit,quantity:'1'}],plutusData:serializeData(datum(a.snapshot))}};
 for(const [x,input] of [[a,seed],[b,prior]]){
  const tx=await publication(reg,w,x,input,now);
  w.approve(tx.txHash);await tx.sign({partial:false});assert.ok(tx.fee>0n&&tx.fee<2000000n);
 }
 for(const bad of [a,{...b,signature:'00'.repeat(64)},{...b,publicKey:'02'+'ab'.repeat(32)}])await assert.rejects(publication(reg,w,bad,prior,now));
 await assert.rejects(publication(reg,w,b,prior,now+300000));
});
