import test from 'node:test';
import assert from 'node:assert/strict';
import {signedGrant,sourceAddress} from '../../frontend/src/features/access/sapphire.mjs';

// Public Preprod fixture, block 5524308. No OAuth data or identity assertions.
test('published sponsor signed the exact Preprod 95 + 5 payout', async () => {
 const raw='84a30081825820ad8fe990f300408d53d0e12d8b33e36d7636f2d07a7377c064bd96cd37a733b100018282581d60ea37b07d4ac3ebd1bb4c7b6a150ba3394c8327612dbb2a04e1749e441a05a995c082581d60ea37b07d4ac3ebd1bb4c7b6a150ba3394c8327612dbb2a04e1749e441a004c4b40021a000493e0a10081825820491bd3d53f8e08b7a9ab2e1f889e7c7ccf5eab5064f63ccebaf92ee2520c93aa58407b40fc4b9417d004b0433b17f394f885f6eac9cc0544fcb6d343b2e858872007ef43ddc31669de08cc990ee87692c172400099c3cb1ab819e83537aa00e7cf04f5f6';
 const pub='491bd3d53f8e08b7a9ab2e1f889e7c7ccf5eab5064f63ccebaf92ee2520c93aa';
 assert.equal(await sourceAddress(pub),'addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62');
 const input={txHash:'ad8fe990f300408d53d0e12d8b33e36d7636f2d07a7377c064bd96cd37a733b1',outputIndex:0};
 const dest='ea37b07d4ac3ebd1bb4c7b6a150ba3394c8327612dbb2a04e1749e44';
 const sig=raw.slice(-132,-4);
 const tx=await signedGrant(input,dest,pub,sig);
 assert.equal(tx.id,'2649f43f3d24882cdfb41ddbd26a4f0aa71ec260356f16b7edb00b15e4e1e378');
 assert.equal(tx.raw,raw);
 await assert.rejects(signedGrant({...input,outputIndex:1},dest,pub,sig));
});
