import test from 'node:test';
import assert from 'node:assert/strict';
import {money,parseAda} from '../../frontend/src/features/finance/money.mjs';
test('tADA input has exact six-place precision in both languages',()=>{
 for(const x of [1n,999999n,1000000n,12345678910111213n])assert.equal(parseAda(money(x)),x);
 assert.equal(parseAda('1,5'),1500000n);
 for(const s of ['0','-4','1e6','0.0000001','12,3.4','01',''])assert.throws(()=>parseAda(s));
});
