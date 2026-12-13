import test from 'node:test';
import assert from 'node:assert/strict';
import {connection} from '../../frontend/src/features/access/connection.mjs';
test('Google never falls back to an injected wallet',()=>{
 assert.equal(connection('google',true),'social');
 assert.equal(connection('eternl',false),'connect');
 assert.throws(()=>connection('google',false));
});
