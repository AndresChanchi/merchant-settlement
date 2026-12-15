import {test} from 'node:test';
import assert from 'node:assert/strict';
import {icGrants} from '../../frontend/src/features/access/grant-ic.mjs';
const bank='addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62';
const id='ab'.repeat(32);
const row=(tx_index,value)=>({tx_hash:id,tx_index,value,address:bank,asset_list:[],is_spent:false,datum_hash:null,inline_datum:null,reference_script:null});
const stub=rows=>icGrants(async()=>({snapshot:async()=>({Ok:new TextEncoder().encode(JSON.stringify(rows))})}));
test('ICP reads distinguish outages, foreign rows, stale spent rows and zero',async()=>{
 const a=row(0,'100300000');
 assert.equal((await stub([a]).inventory(bank)).length,1);
 assert.equal(await stub([]).balance(bank),0n);
 for(const rows of [null,[a,a],[{...a,address:'other'}],[{...a,is_spent:true}],[{...a,value:100300000}],[{...a,asset_list:null}]])
  await assert.rejects(stub(rows).balance(bank));
 await assert.rejects(icGrants(async()=>({snapshot:async()=>({Err:'quota'})})).inventory(bank));
});
test('ICP exact receipt and mixed-asset filtering',async()=>{
 const a=row(0,'95000000'),b=row(1,'5000000');
 assert.ok(await stub([b,a]).received(bank,id));
 assert.equal(await stub([b,{...a,datum_hash:id}]).received(bank,id),false);
 assert.equal((await stub([{...row(0,'100300000'),asset_list:[{}]}]).inventory(bank)).length,0);
});
test('ICP single submission with exact hash, no retry on ambiguous result',async()=>{
 for(const reply of [{Ok:id},{Ok:'00'.repeat(32)},{Err:'timeout'},null]){
  let n=0;
  const net=icGrants(async()=>({broadcast:async bytes=>{n++;assert.equal(bytes.length,228);return reply}}));
  const p=net.submit('aa'.repeat(228),id);
  if(reply?.Ok===id)assert.equal(await p,id);else await assert.rejects(p);
  assert.equal(n,1);
 }
});
