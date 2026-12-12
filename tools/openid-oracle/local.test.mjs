import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {attest,check} from './local.mjs';
const keys={keys:[{kid:'fixture',alg:'RS256',use:'sig',kty:'RSA',e:'AQAB',n:Buffer.alloc(256,129).toString('base64url')}]};
const {privateKey}=generateKeyPairSync('ec',{namedCurve:'secp256k1'});
const domain='12'.repeat(32);
test('bound, fresh, low-S attestation',()=>{
  const x=attest(keys,domain,100,10100,privateKey);
  assert.ok(check(x,x.publicKey,domain,101));
  assert.equal(x.signature.length,128);
  assert.equal(x.publicKey.length,66);
  for(const t of [99,10100])assert.ok(!check(x,x.publicKey,domain,t));
  assert.ok(!check(x,x.publicKey,'34'.repeat(32),101));
  assert.ok(!check({...x,signature:'00'.repeat(64)},x.publicKey,domain,101));
  assert.ok(!check({...x,snapshot:{...x.snapshot,expiresAt:10101}},x.publicKey,domain,101));
  assert.ok(!check(x,'03'+'00'.repeat(32),domain,101));
});
test('rejects unsupported keys and lifetimes',()=>{
  assert.throws(()=>attest(keys,domain,100,3600101,privateKey));
  assert.throws(()=>attest({keys:[]},domain,100,101,privateKey));
});
