import test from 'node:test';
import assert from 'node:assert/strict';
import {quote,splitIncome,units,tokenName,position} from '../../dist/merchant/finance.js';
const policy='ab'.repeat(28),key='12'.repeat(28);
test('exact trades in either direction keep fees in the reserves',()=>{
 for(const buy of [true,false]){
  for(let n=1n;n<=200n;n++){
   const {out,ada,tokens}=quote(23000000n,10000n,buy,buy?n*100000n:n*20n);
   assert(out>0n&&ada>3000000n&&tokens>0n);
   assert((ada-3000000n)*tokens>=20000000n*10000n);
   assert(quote(ada,tokens,!buy,out).out<(buy?n*100000n:n*20n));
  }
 }
 assert.equal(quote(23000000n,10000n,true,2000000n).out,906n);
 assert.throws(()=>quote(3000000n,1n,true,2n));
 assert.throws(()=>quote(23000000n,1n,true,1n));
});
test('distribution assigns all dust to the second recipient and rejects empty shares',()=>{
 assert.deepEqual(splitIncome(9901n,7000n),[6930n,2971n]);
 for(const bad of [-1n,0n,10000n,10001n])assert.throws(()=>splitIncome(9901n,bad));
 assert.throws(()=>splitIncome(1n,5000n));
 for(const bad of ['','-5','1e6','4.3',' 2','00','0','999999999999999999999'])assert.throws(()=>units(bad));
});
test('position parsing binds the policy and rejects extra assets and duplicated units',()=>{
 const amount=[{unit:'lovelace',quantity:'23000000'},{unit:policy+tokenName,quantity:'10000'}];
 assert.equal(position([key,policy],amount).tokens,10000n);
 assert.equal(position([key],amount.slice(0,1)).kind,'credit');
 for(const wrong of [[key],[key,key],[key,policy,key]])assert.throws(()=>position(wrong,amount));
 assert.throws(()=>position([key,policy],[...amount,amount[1]]));
});
