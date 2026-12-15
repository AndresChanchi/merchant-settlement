import {test} from 'node:test';
import assert from 'node:assert/strict';
import api from '../../api/ledger.mjs';
import {readFileSync} from 'node:fs';
const host='https://example.vercel.app', key='FAKE_PRIVATE_123';
const base=host+'/api/blockfrost/api/v0/';
const address='addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62';
const tx='12'.repeat(32);
function call(path,opts={}){return api.fetch(new Request(path.startsWith('/')?host+path:base+path,opts))}
function post(body=new Uint8Array([132,1,2,3,4]),origin=host,type='application/cbor'){
 return {method:'POST',headers:{origin,'content-type':type},body}
}
test('relay only talks to Demeter Preprod and keeps the credential server-side',async t=>{
 let count=0;
 const old=global.fetch;
 t.after(()=>{global.fetch=old;delete process.env.DEMETER_API_KEY});
 global.fetch=async(url,opts)=>{
  count++;
  assert.equal(String(url),'https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0/addresses/'+address+'/utxos?page=1');
  assert.equal(opts.headers.project_id,key);
  assert.equal(opts.headers.cookie,undefined);
  assert.equal(opts.redirect,'error');
  return Response.json([],{headers:{'set-cookie':key}});
 };
 delete process.env.DEMETER_API_KEY;
 assert.equal((await call('genesis')).status,503);
 process.env.DEMETER_API_KEY=key;
 const result=await call('/api/ledger?resource=addresses%2F'+address+'%2Futxos&page=1',{headers:{cookie:'no'}});
 assert.deepEqual(await result.json(),[]);
 assert.equal(result.headers.get('set-cookie'),null);
 assert.equal(result.headers.get('cache-control'),'no-store');
 for(const p of ['genesis?url=abc','genesis?page=2','tx/submit','genesis?resource=blocks/latest','addresses/addr1/utxos','txs/abc','/api/ledger?resource=../admin','/api/ledger?resource=genesis&resource=blocks/latest','addresses/'+address+'/utxos?page=99999']){
  assert.ok((await call(p)).status>=400,p);
 }
 for(const opts of [post(undefined,'https://other.example'),post('x',host,'text/plain'),post(new Uint8Array(20000))]){
  assert.ok((await call('tx/submit',opts)).status>=400);
 }
 assert.equal(count,1);
 global.fetch=async(url,opts)=>{
  assert.ok(String(url).endsWith('/utils/txs/evaluate/utxos'));
  assert.equal(opts.headers['content-type'],'application/json');
  return Response.json({result:{EvaluationResult:{}}});
 };
 assert.equal((await call('utils/txs/evaluate/utxos',post(JSON.stringify({cbor:'84ab',additionalUtxoSet:[]}),host,'application/json'))).status,200);
 assert.equal((await call('utils/txs/evaluate/utxos',post('{"url":"x"}',host,'application/json'))).status,400);
 global.fetch=async(url,opts)=>{count++;assert.ok(String(url).endsWith('/tx/submit'));assert.equal(opts.body[0],132);return Response.json(tx,{status:202})};
 assert.equal(await (await call('tx/submit',post())).json(),tx);
 global.fetch=async()=>new Response(tx);
 assert.equal(await (await call('tx/submit',post())).json(),tx);
 global.fetch=async()=>{count++;throw Error(key)};
 const failed=await call('tx/submit',post());
 assert.equal(failed.status,502);assert.ok(!(await failed.text()).includes(key));assert.equal(count,3);
 global.fetch=async()=>Response.json({message:key});
 assert.equal((await call('genesis')).status,502);
 global.fetch=async()=>Response.json({network_magic:2});
 assert.equal((await call('genesis')).status,502);
 global.fetch=async()=>Response.json({network_magic:1});
 assert.equal((await call('genesis')).status,200);
});
test('production build and historical evidence have separate paths',()=>{
 const read=f=>readFileSync(new URL('../../'+f,import.meta.url),'utf8');
 const conf=JSON.parse(read('vercel.json'));
 assert.equal(conf.outputDirectory,'off-chain/frontend/dist');
 assert.equal(conf.rewrites[0].source,'/api/blockfrost/api/v0/:resource*');
 assert.ok(read('README.md').includes('Vercel'));
 assert.ok(read('README.md').includes('ICP'));
 assert.ok(!read('README.md').includes('ROADMAP.md'));
});
test('closed release links point to the full snapshot, hosting decision and evidence',()=>{
 const read=f=>readFileSync(new URL('../../'+f,import.meta.url),'utf8');
 assert.match(read('README.md'),/tree\/a0c7cec1cfec86b276f5835b082666ad8496cd08/);
 assert.match(read('docs/CONNECTIVITY.md'),/research\/BROWSER-PREPROD.es.md/);
 for(const path of ['docs/SCOPE.md','docs/VERCEL.md','docs/research/BROWSER-PREPROD.es.md']){
  assert.match(read(path),/Preprod/);
 }
});
