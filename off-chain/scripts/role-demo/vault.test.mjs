import {test} from 'node:test';import assert from 'node:assert/strict';import {seal,unseal} from './vault.mjs';
const data={merchant:['local','test','only']};const pass='a-test-passphrase-only';
test('vault round-trip, random salts and authenticated encryption',()=>{const a=seal(data,pass),b=seal(data,pass);assert.deepEqual(unseal(a,pass),data);assert.notEqual(a.salt,b.salt);assert.notEqual(a.ciphertext,b.ciphertext);assert.ok(!JSON.stringify(a).includes('local'));assert.throws(()=>unseal(a,'incorrect-password'));assert.throws(()=>unseal({...a,tag:'00'.repeat(16)},pass));});
test('short password rejected',()=>assert.throws(()=>seal(data,'short')));
