import test from 'node:test';
import assert from 'node:assert/strict';
import {loanParty} from '../../dist/merchant/loan-address.js';
import {serializeAddressObj,pubKeyAddress} from '@meshsdk/core';
test('preserve both credentials and reject mainnet',()=>{
 const key='12'.repeat(28),stake='34'.repeat(28);
 for(const s of [undefined,stake]){
  const obj=pubKeyAddress(key,s);
  assert.deepEqual(loanParty(serializeAddressObj(obj,0)),{key,stake:s??''});
  assert.throws(()=>loanParty(serializeAddressObj(obj,1)));
 }
});
