import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nextAction,choose,advance,roles,order} from './flow.mjs';
const ready={settings:{},asset:{},account:{},runs:0};
for(const role of roles) test(`${role}: only its own actions require a click`,()=>{
 let state=choose(ready,role);let human=[];
 for(const action of order){const n=nextAction(state);assert.equal(n.action,action);if(n.kind==='human')human.push(action);else assert.equal(n.kind,'auto');state=advance(state,action);}
 assert.equal(nextAction(state).kind,'complete');assert.deepEqual(human,role==='merchant'?['issue','withdraw']:role==='customer'?['fund']:['settle']);
});
test('setup order and pending stop',()=>{assert.equal(nextAction({}).action,'settings');assert.equal(nextAction({settings:{}}).action,'test-asset');assert.equal(nextAction({settings:{},asset:{}}).action,'merchant');assert.equal(nextAction({...ready,pending:{}}).kind,'reconcile');assert.throws(()=>choose({...ready,pending:{}},'merchant'));});
test('budget, invalid role, concurrent role replacement',()=>{assert.throws(()=>choose({...ready,runs:3},'merchant'));assert.throws(()=>choose(ready,'admin'));assert.throws(()=>choose(choose(ready,'customer'),'merchant'));assert.throws(()=>advance(choose(ready,'customer'),'settle'));});
