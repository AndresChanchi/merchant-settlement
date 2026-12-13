import test from 'node:test';
import assert from 'node:assert/strict';
import native from 'node:crypto';
import bridge,{randomFillSync,randomBytes,pbkdf2Sync,createHash,createHmac} from '../../frontend/crypto-browser.mjs';
test('fill exact window in pooled and typed views, including the largest Mesh nanoid pool',()=>{
 for(const v of [Buffer.alloc(131088),new Uint8Array(131088),new Uint16Array(65544),new Uint32Array(32772)]){
  const slice=v.subarray(1,-1);
  assert.equal(randomFillSync(slice,1,slice.length-2),slice);
  assert.deepEqual([...v.slice(0,2),...v.slice(-2)],[0,0,0,0]);
  assert.ok(v.slice(2,32).some(Boolean)&&v.slice(-32,-2).some(Boolean));
 }
 const a=new ArrayBuffer(40),d=new DataView(a,8,24);
 assert.equal(randomFillSync(d,8),d);
 assert.ok(new Uint8Array(a,16,16).some(Boolean));
 assert.ok(!new Uint8Array(a,0,16).some(Boolean)&&!new Uint8Array(a,32).some(Boolean));
 assert.equal(randomFillSync(a,40,0),a);
 assert.ok(Buffer.isBuffer(randomBytes(128)));
 assert.notDeepEqual(randomBytes(32),randomBytes(32));
 assert.equal(bridge.randomFillSync,randomFillSync);
 assert.throws(()=>bridge.generateKeyPairSync);
});
test('invalid ranges fail before writing',()=>{
 for(const args of [[-1],[33],[1,32],[NaN],[Infinity],[1.5],[0,-1],[0,'2'],[null]]){
  const b=Buffer.alloc(32);
  assert.throws(()=>randomFillSync(b,...args));assert.ok(!b.some(Boolean));
 }
 assert.throws(()=>randomFillSync({}));
});
test('18 native PBKDF2 cases including Mesh password, entropy, 4096, 96, sha512',()=>{
 for(const pwd of ['','rápido',Buffer.alloc(160,9)])for(const salt of [Buffer.alloc(16,17),Buffer.alloc(32,42)])for(const [n,size,d] of [[4096,96,'sha512'],[2,33,'sha256'],[1,64,'sha512']]){
  assert.deepEqual(pbkdf2Sync(pwd,salt,n,size,d),native.pbkdf2Sync(pwd,salt,n,size,d));
 }
 assert.throws(()=>pbkdf2Sync('a','b',2,32,'unsupported'));
 for(const d of ['sha256','sha512']){
  assert.equal(createHash(d).update('test').digest('hex'),native.createHash(d).update('test').digest('hex'));
  assert.equal(createHmac(d,'key').update('test').digest('hex'),native.createHmac(d,'key').update('test').digest('hex'));
 }
});
test('Web Crypto absence must fail closed',()=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'crypto');
 try{
  Object.defineProperty(globalThis,'crypto',{configurable:true,value:undefined});
  assert.throws(()=>randomFillSync(new Uint8Array(32)));
 }finally{Object.defineProperty(globalThis,'crypto',original)}
});
