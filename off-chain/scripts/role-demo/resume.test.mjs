import test from 'node:test';
import assert from 'node:assert/strict';
import {resume} from '../../frontend/src/features/access/resume.mjs';
test('local session must match the client, pinned account and original lifetime',()=>{
 const data={id:'a'.repeat(43),address:'addr_test1abcdef',until:910,client:'fixture'};
 const take=(d,t=10,p=data.address)=>resume(JSON.stringify(d),'fixture',t,()=>p);
 assert.deepEqual(take(data),data);
 assert.equal(take(data,910),null);
 assert.equal(take(data,9),null);
 assert.equal(take(data,10,'other'),null);
 assert.equal(take({...data,client:'other'}),null);
 assert.equal(resume('{'),null);
});
