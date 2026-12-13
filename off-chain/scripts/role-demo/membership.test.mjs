import test from 'node:test';
import assert from 'node:assert/strict';
import {enroll,prove,verify} from './membership.mjs';
test('private membership lab binds the full roster, one challenge and purpose',()=>{
 const group=Array.from({length:4},enroll),keys=group.map(x=>x.pub);
 const nonce='ab'.repeat(32),context='grant:preprod:1';
 for(const member of group){
  const p=prove(member.secret,keys,nonce,context);
  assert(verify(keys,nonce,context,p));
  assert(!verify(keys,'cd'.repeat(32),context,p));
  assert(!verify(keys,nonce,context+'x',p));
  assert(!verify(keys.slice().reverse(),nonce,context,p));
  assert(!verify(keys,nonce,context,p.slice(1)));
  assert(!JSON.stringify(p).includes(member.pub));
  p[0][0]='ff'.repeat(32);assert(!verify(keys,nonce,context,p));
 }
 assert.throws(()=>prove(enroll().secret,keys,nonce,context));
 assert.throws(()=>prove(group[0].secret,[keys[0],keys[0]],nonce,context));
});
import {proveOnce,consume} from './membership.mjs';
test('scoped nullifier survives fresh challenges and rejects a second use',()=>{
 const [a,b,c]=[enroll(),enroll(),enroll()],keys=[a.pub,b.pub,c.pub],n='ab'.repeat(32),m='ba'.repeat(32);
 const seen=new Set(),ctx='preprod:campaign1';
 const p=proveOnce(b.secret,keys,n,ctx,'pay A'),q=proveOnce(b.secret,keys,m,ctx,'pay B');
 assert.equal(p.tag,q.tag);
 assert(!consume(seen,keys,n,ctx,'pay B',p));
 assert(!consume(seen,keys,n,ctx,'pay A',{...p,tag:a.pub}));
 assert(consume(seen,keys,n,ctx,'pay A',p));
 assert(!consume(seen,keys,m,ctx,'pay B',q));
 assert(consume(seen,keys,m,ctx,'pay B',proveOnce(a.secret,keys,m,ctx,'pay B')));
 assert.notEqual(p.tag,proveOnce(b.secret,keys,m,'preprod:campaign2','pay B').tag);
});
