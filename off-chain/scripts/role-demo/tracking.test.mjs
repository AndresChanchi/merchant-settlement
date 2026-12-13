import test from 'node:test';
import assert from 'node:assert/strict';
import {observe} from '../../frontend/src/features/access/tracking.mjs';
test('observes inclusion across transient indexer failures without resubmission',async()=>{
 let n=0;
 assert.equal(await observe(async()=>{if(!n++)throw Error();return n===3},async()=>{},4),true);
 assert.equal(n,3);
 assert.equal(await observe(async()=>false,async()=>{},2),false);
});
