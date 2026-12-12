import {test} from 'node:test';
import assert from 'node:assert/strict';
import {plan,allowFee} from './policy.mjs';
const sample={network:'preprod',phase:'funded',step:2,runs:1,role:'relayer',intent:{customer:'c',terms:{expiresAt:200000n,gross:10000n,feeBps:100n}}};
test('bounded settlement and expired exits',()=>{
 assert.equal(plan(sample,100000),'settle');
 assert.equal(plan(sample,140000),'wait');
 assert.equal(plan(sample,200000),'refund');
 const open={...sample,phase:'open',step:1,intent:{...sample.intent,customer:null}};
 assert.equal(plan(open,199999),'wait');
 assert.equal(plan(open,200000),'cancel');
});
test('never repeats pending or completed work',()=>{
 assert.equal(plan({...sample,pending:{}},100),'reconcile');
 assert.equal(plan({...sample,step:4},100),'idle');
 assert.equal(plan({...sample,step:3},100),'idle');
});
test('rejects inconsistent and unbounded states',()=>{
 for(const patch of [{network:'mainnet'},{runs:4},{phase:'open'},{intent:null},{role:'admin'}]) assert.throws(()=>plan({...sample,...patch},100));
 for(const x of [NaN,0,-1,0.5])assert.throws(()=>plan(sample,x));
});
test('whole journal fee envelope',()=>{
 assert.equal(allowFee([],2000000n),true);
 for(const fee of [-1n,0n,2000001n])assert.throws(()=>allowFee([],fee));
 assert.throws(()=>allowFee(Array(15).fill({feeLovelace:'1'}),1n));
 assert.throws(()=>allowFee([{feeLovelace:'-1'}],10n));
});
