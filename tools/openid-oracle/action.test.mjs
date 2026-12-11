import { readFileSync } from 'node:fs';
import { createHash, generateKeyPairSync, sign, verify } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const code = readFileSync(new URL('./action.js', import.meta.url), 'utf8');
const api = runInNewContext(code + '\n({normalize,encodeSnapshot,ttl,decodeBase64url})');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const key = kid => ({kid, kty:'RSA', alg:'RS256', use:'sig', e:'AQAB', n:Buffer.alloc(256, 0x81).toString('base64url')});
const snapshot = keys => ({deployment:'ab'.repeat(32), observedAt:1700000000000, expiresAt:1700000060000, keys});

test('normalization is deterministic under input permutations', () => {
  const a = api.normalize({keys:[key('a'),key('b')]},hash);
  const b = api.normalize({keys:[key('b'),key('a')]},hash);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(Buffer.from(api.encodeSnapshot(snapshot(a))).toString('hex'),Buffer.from(api.encodeSnapshot(snapshot(b))).toString('hex'));
});
test('rejects duplicate kids, wrong algorithms, exponent and modulus', () => {
  for (const keys of [[], [key('a'),key('a')], [{...key('a'),alg:'none'}], [{...key('a'),e:'Aw'}], [{...key('a'),n:'AQ'}], Array.from({length:9},(_,i)=>key('k'+i))]) {
    assert.throws(()=>api.normalize({keys},hash));
  }
});
test('rejects noncanonical base64url', () => { assert.throws(()=>api.decodeBase64url('AB')); assert.throws(()=>api.decodeBase64url('AQ\n')); });
test('snapshot binds deployment and observation time', () => {
  const s=snapshot(api.normalize({keys:[key('a')]},hash));
  assert.notEqual(hash(api.encodeSnapshot(s)),hash(api.encodeSnapshot({...s,deployment:'cd'.repeat(32)})));
  assert.notEqual(hash(api.encodeSnapshot(s)),hash(api.encodeSnapshot({...s,observedAt:s.observedAt+1})));
  assert.throws(()=>api.encodeSnapshot({...s,expiresAt:s.observedAt}));
  assert.throws(()=>api.encodeSnapshot({...s,expiresAt:s.observedAt+3600001}));
});
test('raw secp256k1 signature authenticates exact bytes and rejects tampering', () => {
  const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'secp256k1'});
  const s=snapshot(api.normalize({keys:[key('a')]},hash));
  const payload=Buffer.from(api.encodeSnapshot(s));
  const signature=sign('sha256',payload,{key:privateKey,dsaEncoding:'ieee-p1363'});
  assert.equal(signature.length,64);
  assert.equal(verify('sha256',payload,{key:publicKey,dsaEncoding:'ieee-p1363'},signature),true);
  const tampered=Buffer.from(api.encodeSnapshot({...s,deployment:'cd'.repeat(32)}));
  assert.equal(verify('sha256',tampered,{key:publicKey,dsaEncoding:'ieee-p1363'},signature),false);
});
test('freshness respects cache age and cap', () => {
  assert.equal(api.ttl('public, max-age=9000','0'),3600);
  assert.equal(api.ttl('public, max-age=60','10'),50);
  for (const header of ['public','max-age=1, no-store','max-age=1, max-age=2']) assert.throws(()=>api.ttl(header,null));
  assert.throws(()=>api.ttl('max-age=60','60'));
});
