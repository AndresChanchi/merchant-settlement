import test from 'node:test';
import assert from 'node:assert/strict';
import {reserve} from '../../frontend/src/features/access/reserve.mjs';
test('reserve excludes floor and reports two claims per payment key',()=>{
 const key='ab'.repeat(28);
 assert.deepEqual(reserve(23000000n,[key],key),{tickets:1,left:1,total:23});
 assert.equal(reserve(10000000n,[key,key],key).left,0);
 for(const n of [0n,23000001n,543000000n])assert.throws(()=>reserve(n,[],key));
 assert.throws(()=>reserve(23000000n,[key,key,key],key));
});
