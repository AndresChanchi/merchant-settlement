import test from 'node:test';
import assert from 'node:assert/strict';
import {pollDelay} from '../../frontend/src/features/settlement/receipt.mjs';
test('stop polling a missing receipt without replay',()=>{
 assert.deepEqual([0,1,2,3,4,5,6].map(pollDelay),[15000,30000,60000,120000,120000,null,null]);
});
