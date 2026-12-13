import {issue,restore} from '../../frontend/src/features/access/portable.mjs';
import {publicId} from '../../frontend/src/features/access/identity.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
test('portable code recovers identical nonexportable payment key for same identity only',async()=>{
 const id=await publicId('client','one'),a=await issue(id),b=await restore(id,a.code);
 assert.equal(a.key.address,b.address);assert.equal(b.privateKey.extractable,false);
 assert.notEqual((await issue(id)).key.address,b.address);
 await assert.rejects(restore(await publicId('client','two'),a.code));
 await assert.rejects(restore(id,a.code.slice(0,-2)+'!!'));
 const m=crypto.getRandomValues(new Uint8Array(32));
 assert(await crypto.subtle.verify('Ed25519',a.key.publicKey,await crypto.subtle.sign('Ed25519',b.privateKey,m),m));
});
