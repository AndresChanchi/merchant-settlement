import {build} from 'vite';
import {resolve,join} from 'node:path';
import {writeFileSync} from 'node:fs';
import {pbkdf2Sync} from 'node:crypto';
import {cst} from '@meshsdk/core';
import {publicId} from '../../frontend/src/features/access/identity.mjs';
import {derive} from '../../frontend/src/features/access/passkey.mjs';
const outDir=process.argv[2];
if(!outDir)throw Error('Temporary directory required');
const id=await publicId('fixture','adapter');
const receiver=await derive(id,new Uint8Array(32).fill(4));
const entropy='11'.repeat(16);
const root=cst.buildBip32PrivateKey(entropy,'test');
const pub=cst.buildKeys(root.hex(),0).paymentKey.toPublic();
const address=cst.buildEnterpriseAddress(0,cst.Hash28ByteBase16(pub.hash().hex())).toAddress().toBech32();
await build({configFile:resolve('frontend/vite.config.ts'),publicDir:false,logLevel:'error',build:{
 outDir,emptyOutDir:false,rollupOptions:{input:resolve('scripts/role-demo/crypto-browser.mjs'),output:{entryFileNames:'probe.js'}}
}});
writeFileSync(join(outDir,'vectors.json'),JSON.stringify({address,receiver:receiver.address,digest:pbkdf2Sync('test',Buffer.from(entropy,'hex'),4096,96,'sha512').toString('hex')}));
