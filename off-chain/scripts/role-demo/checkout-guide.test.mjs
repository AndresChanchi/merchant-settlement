import test from 'node:test';
import assert from 'node:assert/strict';
import {destination} from '../../frontend/src/features/welcome/guide.mjs';
test('customer shortcuts reject wrong network and self-payment before review',()=>{
 const a='addr_test1'+'a'.repeat(50);
 assert.equal(destination(' '+a+' ','other'),a);
 for(const value of [a,'addr1'+'b'.repeat(50),'',a+'?x'])assert.throws(()=>destination(value,a));
});
