import test from 'node:test';
import assert from 'node:assert/strict';
import {readGrants} from '../../frontend/src/features/access/grant-read.mjs';
const bank='addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62';
const g=[{networkid:'Testnet',networkmagic:'1'}];
const row={tx_hash:'ab'.repeat(32),tx_index:0,address:bank,asset_list:[],value:'100300000',
 datum_hash:null,inline_datum:null,reference_script:null};
function probe(...steps){
 const calls=[];
 const fetch=async(url,options)=>{
  calls.push(url.split('/').pop());
  assert.equal(options.credentials,'omit');
  const x=steps.shift();
  if(x instanceof Error)throw x;
  return typeof x==='number'?new Response('',{status:x}):Response.json(x);
 };
 return {calls,go:()=>readGrants(bank,fetch)};
}
test('faucet read recovers an unavailable address_info, excludes non-grants',async()=>{
 for(const issue of [new TypeError(),503,[]]){
  const p=probe(g,issue,[row,{...row,tx_index:1,asset_list:[{}]},{...row,tx_index:2,datum_hash:'aa'}]);
  assert.deepEqual(await p.go(),[{input:{txHash:row.tx_hash,outputIndex:0}}]);
  assert.deepEqual(p.calls,['genesis','address_info','address_utxos']);
 }
});
test('do not misreport wrong network, rate limits or malformed data as no stock',async()=>{
 for(const [steps,code] of [[[[],[]],'genesis'],[[g,429],'429'],[[g,403],'403'],[[g,503,new Error()],'network'],
 [[g,[{address:'other',utxo_set:[]}]],'invalid'],[[g,[],[row,row]],'invalid'],[[g,[],[{...row,address:'x'}]],'invalid'],
 [[g,[],[{...row,asset_list:null}]],'invalid'],[[g,[],[{...row,inline_datum:undefined}]],'invalid']]){
  const p=probe(...steps);await assert.rejects(p.go(),new RegExp(code));assert.equal(p.calls.length,steps.length-(steps[0].length===0?1:0));
 }
});
test('empty inventory requires a valid response',async()=>{
 assert.deepEqual(await probe(g,[{address:bank,utxo_set:[]}]).go(),[]);
 assert.deepEqual(await probe(g,503,[]).go(),[]);
});
test('personal Koios token stays on the pinned host and MS1 is rejected before transport',async()=>{
 let calls=0;
 const request=async(url,o)=>{
  assert.equal(new URL(url).origin,'https://preprod.koios.rest');
  assert.equal(o.redirect,'error');
  assert.equal(o.headers.Authorization,'Bearer token_for_testing_123456');
  return Response.json(++calls===1?g:[{address:bank,utxo_set:[]}]);
 };
 await assert.rejects(readGrants(bank,request,'MS1.'+'a'.repeat(43)+'.'+'b'.repeat(22)));
 assert.equal(calls,0);
 assert.deepEqual(await readGrants(bank,request,'token_for_testing_123456'),[]);
 assert.equal(calls,2);
});
