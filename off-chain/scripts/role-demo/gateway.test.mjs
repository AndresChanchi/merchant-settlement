import test from 'node:test';
import assert from 'node:assert/strict';
import {origin} from '../sponsor/gateway.mjs';
test('remote relay only permits exact HTTPS origins',()=>{
 assert.equal(origin('https://shop.example.org'),'https://shop.example.org');
 for(const x of ['http://shop.example.org','https://user@shop.example.org','https://example.org/sub','*'])assert.throws(()=>origin(x));
});
import {dedicated} from '../sponsor/gateway.mjs';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('a dedicated operator is encrypted, cannot be overwritten, and needs its passphrase',()=>{
 const dir=mkdtempSync(join(tmpdir(),'ms-operator-'));
 try{
  const password='example for tests only';
  const words=dedicated(dir,password,true);
  assert.equal(words.length,24);
  assert.deepEqual(dedicated(dir,password,false),words);
  assert.ok(!readFileSync(join(dir,'operator.aes')).includes(words.join(' ')));
  assert.throws(()=>dedicated(dir,password,true));
  assert.throws(()=>dedicated(dir,password+'x',false));
 }finally{rmSync(dir,{recursive:true})}
});
