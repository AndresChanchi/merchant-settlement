import test from 'node:test';
import assert from 'node:assert/strict';
import {begin,advance,attest,verify} from '../../frontend/src/features/access/jury.mjs';
for(const [role,steps] of [['merchant',[0,3]],['customer',[1]],['relayer',[2]]]){
 test('jury: '+role+' controls only its steps, cannot replay or mutate',async()=>{
  const k=await crypto.subtle.generateKey('Ed25519',false,['sign','verify']);
  let state=begin(role,15001);
  for(const step of steps){
   assert.equal(state.step,step);
   const a=await attest(state,k);
   assert(await verify(state,a,k.publicKey));
   assert(!await verify({...state,gross:999},a,k.publicKey));
   assert(!await verify(begin(role,15001),a,k.publicKey));
   const next=await advance(state,a,k.publicKey);
   await assert.rejects(advance(next,a,k.publicKey));
   state=next;
  }
  assert.deepEqual([state.step,state.net,state.fee],[4,14851,150]);
 });
}
test('jury: invalid amount and actor fail closed',()=>{
 for(const n of [0,1.25,-1,Infinity,1000001])assert.throws(()=>begin('customer',n));
 assert.throws(()=>begin('admin',100));
});
