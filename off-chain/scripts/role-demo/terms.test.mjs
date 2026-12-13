import test from 'node:test';
import assert from 'node:assert/strict';
import {allocation,repayment,marketQuote} from '../../dist/merchant/terms.js';
test('withdrawal binds the settlement, net amount, partner and exact integer shares',()=>{
 const ref='ad'.repeat(32),partner='bb'.repeat(28),owner='aa'.repeat(28);
 const rule={ref,total:9901n,partner,pct:30n};
 assert.deepEqual(allocation(rule,ref,9901n,owner),[2970n,6931n]);
 for(const patch of [{ref:ref.toUpperCase()},{total:9900n},{pct:0n},{pct:100n},{partner:owner},{partner:'00'}])
  assert.throws(()=>allocation({...rule,...patch},ref,9901n,owner));
});
test('secured credit binds lender, borrower and time',()=>{
 const k='ab'.repeat(28),l='12'.repeat(28),due=5000000;
 assert.equal(repayment(k,l,k,due,1000000),'repay');
 assert.equal(repayment(k,l,l,due,5100000),'claim');
 assert.throws(()=>repayment(k,l,l,due,4999999));
 assert.throws(()=>repayment(k,l,k,due,5000000));
});
test('external quotes use directional fees and must have positive output',()=>{
 assert.equal(marketQuote(10000000n,3000n,2000000n,30n),498n);
 assert.throws(()=>marketQuote(10n,1n,1n,0n));
 assert.throws(()=>marketQuote(10n,100n,20n,10000n));
});
test('Minswap V2 rejects a different pool, variable fee or missing authentication token',async()=>{
 const {auth,poolHash,decodePool}=await import('../../dist/merchant/minswap.js');
 const {serializePlutusScript,serializeData,mConStr0,mConStr1,serializeAddressObj,scriptAddress}=await import('@meshsdk/core');
 const address=serializeAddressObj(scriptAddress(poolHash),0),asset='12'.repeat(28);
 const raw=flag=>serializeData(mConStr0([mConStr0([]),mConStr0(['','']),mConStr0([asset,'aa']),9999,10000000,3000,30,30,mConStr1([]),flag]));
 const row={address,is_spent:false,tx_hash:'ab'.repeat(32),tx_index:0,value:'14500000',inline_datum:{bytes:raw(mConStr0([]))},asset_list:[{policy_id:auth,asset_name:'4d5350',quantity:'1'},{policy_id:asset,asset_name:'aa',quantity:'3000'}]};
 assert.equal(decodePool(row).quote(2000000n),498n);
 for(const patch of [{address:'addr_test1zz'},{is_spent:true},{inline_datum:{bytes:raw(mConStr1([]))}},{asset_list:row.asset_list.slice(1)}])assert.throws(()=>decodePool({...row,...patch}));
});
