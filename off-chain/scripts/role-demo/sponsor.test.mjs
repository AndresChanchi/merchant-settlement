import test from 'node:test';import assert from 'node:assert/strict';
import {createService,empty,feeAllowed,hasGrant,validate} from '../sponsor/service.mjs';
const pool='a'.repeat(64)+'.0', executor='addr_test1executor', alice='addr_test1alice',bob='addr_test1bob';
function fixture(opts={}){
 let saved=opts.initial||empty(pool,executor),builds=0,submits=0,observe=opts.observe||'pending';
 const service=createService({pool,executor,initial:saved,save:s=>{saved=structuredClone(s)},recipient:a=>a===alice?'1'.repeat(56):a===bob?'2'.repeat(56):a==='addr_test1alternate'?'1'.repeat(56):'',build:async()=>{builds++;return {hash:String(builds+(opts.offset||0)).padStart(64,'0'),fee:opts.fee??500000n,sign:async()=>{},submit:async()=>{submits++;if(opts.ambiguous)throw Error('timeout');}}},observe:async()=>observe,...opts});
 return {service,saved:()=>saved,builds:()=>builds,submits:()=>submits,observe:v=>observe=v};
}
const req=(address=alice,slot=1)=>({pool,address,slot});
test('empty account needs no signature; persist before submit and verify status',async()=>{const f=fixture();assert.equal((await f.service.claim(req(),'ip')).state,'pending');assert.equal(f.saved().records[0].state,'pending');assert.equal(f.submits(),1);f.observe('confirmed');assert.equal((await f.service.status(req())).state,'confirmed');});
test('repeat and concurrent claims cannot spend twice',async()=>{const f=fixture();const first=f.service.claim(req(),'ip');await assert.rejects(f.service.claim(req(),'ip'),/busy/);await first;await f.service.claim(req(),'ip');assert.equal(f.builds(),1);await assert.rejects(f.service.claim(req(bob),'ip'),/busy/);});
test('ambiguous submission survives restart without resubmitting',async()=>{const f=fixture({ambiguous:true});await f.service.claim(req(),'ip');const g=fixture({initial:f.saved()});assert.equal((await g.service.claim(req(),'ip')).state,'pending');assert.equal(g.builds(),0);await assert.rejects(g.service.claim(req(bob),'ip'),/busy/);g.observe('confirmed');assert.equal((await g.service.status(req())).state,'confirmed');});
test('second grant requires explicit next slot; third and alternate address rejected',async()=>{const f=fixture();await assert.rejects(f.service.claim(req(alice,2),'ip'),/slot/);await f.service.claim(req(),'ip');f.observe('confirmed');await f.service.status(req());await assert.rejects(f.service.claim(req('addr_test1alternate',2),'ip'),/slot/);await f.service.claim(req(alice,2),'ip');f.observe('confirmed');assert.equal((await f.service.status(req())).next,null);await assert.rejects(f.service.claim(req(alice,3),'ip'),/slot/);assert.equal(f.builds(),2);});
test('fee ceiling and pool/recipient validation',async()=>{const f=fixture({fee:1000001n});await assert.rejects(f.service.claim(req(),'ip'),/Fee/);assert.equal(f.submits(),0);await assert.rejects(f.service.claim({...req(),pool:'evil'},'ip'),/pool/);await assert.rejects(f.service.claim(req('bad'),'ip'),/recipient/);assert.equal(feeAllowed(0n),false);});
test('bounded budget and rate',async()=>{for(const opts of [{max:1},{rate:1}]){const f=fixture(opts);await f.service.claim(req(),'ip');f.observe('confirmed');await f.service.status(req());await assert.rejects(f.service.claim(req(bob),'ip'),/budget|Rate/);}});
test('failed ledger execution is terminal for relay receipt; no retry',async()=>{const f=fixture();await f.service.claim(req(),'ip');f.observe('failed');assert.equal((await f.service.status(req())).state,'failed');await f.service.claim(req(),'ip');assert.equal(f.builds(),1);await assert.rejects(f.service.claim(req(alice,2),'ip'),/slot/);});
test('grant receipt requires both exact plain ADA outputs',()=>{const o=n=>({output:{address:alice,amount:[{unit:'lovelace',quantity:n}]}});assert(hasGrant([o('7000000'),o('5000000')],alice));assert(!hasGrant([o('7000000')],alice));assert(!hasGrant([o('7000000'),o('5000000')],bob));assert(!hasGrant([o('7000000'),o('5000000'),o('5000000')],alice));});
test('invalid journal fails closed',()=>{assert.throws(()=>validate(empty('wrong',executor),pool,executor));});

import {endpoint,receipt,request} from '../../frontend/src/features/access/sponsor.mjs';

test('public endpoint requires HTTPS, loopback local only',()=>{assert.equal(endpoint('http://127.0.0.1:5175','http://localhost:5173'),'http://127.0.0.1:5175');assert.equal(endpoint('http://127.0.0.1:5175','https://app.example'),null);assert.equal(endpoint('https://relay.example/sponsor/','https://app.example'),'https://relay.example/sponsor');assert.equal(endpoint('https://secret@relay.example','https://app.example'),null);});
test('rejects substituted pool and fabricated invalid hash',()=>{assert.throws(()=>receipt({pool:'bad',state:'ready',count:0,next:1},pool));assert.throws(()=>receipt({pool,state:'confirmed',count:1,next:2,hash:'bad'},pool));assert.throws(()=>receipt({pool,state:'pending',count:1,next:2,hash:'a'.repeat(64)},pool));});
test('request has only address, pool and slot, no OAuth or credentials',async()=>{const fake=async(url,options)=>{assert.equal(url,'https://relay.example/claim');assert.deepEqual(JSON.parse(options.body),{pool,address:'addr_test1example',slot:1});assert.equal(options.credentials,'omit');return {ok:true,json:async()=>({pool,state:'pending',count:1,next:null,hash:'c'.repeat(64)})}};assert.equal((await request('https://relay.example',pool,'addr_test1example',1,fake)).state,'pending');});

test('independent relay reads global quota and does not replay first slot',async()=>{
 let count=1;const f=fixture({readCount:async()=>count});
 const r=await f.service.status(req());assert.equal(r.state,'external');assert.equal(r.next,2);
 await assert.rejects(f.service.claim(req(),'ip'),/slot/);assert.equal(f.builds(),0);
 await f.service.claim(req(alice,2),'ip');assert.equal(f.saved().records[0].slot,2);
 count=2;f.observe('confirmed');assert.equal((await f.service.status(req())).next,null);
 const restarted=fixture({initial:f.saved(),readCount:async()=>2});assert.equal((await restarted.service.status(req())).count,2);
});
test('external quota receipt is validated without a claimed transaction hash',()=>{
 assert.equal(receipt({pool,state:'external',count:1,next:2},pool).next,2);
 assert.throws(()=>receipt({pool,state:'external',count:2,next:1},pool));
});
