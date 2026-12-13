import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../../'+p,import.meta.url),'utf8');
test('judge link opens the complete tree and the hosted report retains its acceptance boundary',()=>{
 const root=read('README.md');
 const sha='a0c7cec1cfec86b276f5835b082666ad8496cd08';
 assert.ok(root.includes('/tree/'+sha)&&!root.includes('/commit/'+sha)&&root.includes('/compare/'+sha+'...main'));
 const e=JSON.parse(read('evidence/verification/irys-ec805da.json'));
 assert.equal(e.sourceRevision,'ec805daf4c2a18c9b41d54e68f4d7af64f7f4708');
 assert.ok(e.gatewayVerified&&!e.browserAcceptance&&root.includes(e.effectiveUrl));
 assert.equal(e.files.length,58);
 assert.equal(new Set(e.files.map(x=>x.path)).size,58);
 assert.equal(e.files.reduce((n,x)=>n+x.bytes,0),6414432);
 assert.equal(e.googleCallback,new URL('auth/callback.html',e.effectiveUrl).href);
 assert.equal(new URL(e.effectiveUrl).origin,e.googleOrigin);
 assert.ok(e.files.every(f=>/^[a-f0-9]{64}$/.test(f.sha256)));
 assert.ok(read('docs/IRYS.md').includes(e.manifestId));
});
