import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const bank='addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62'
const row={address:bank,tx_hash:'e'.repeat(64),output_index:0,amount:[{unit:'lovelace',quantity:'100300000'}]}
const get=()=>readFileSync(new URL('./availability.js',import.meta.url),'utf8')
test('filter returns only page-one count, excludes other assets, address and datum',()=>{
 const select=vm.runInNewContext(get()+'\nselect')
 assert.equal(select([row,{...row,output_index:1,address:'other'},{...row,output_index:2,inline_datum:'01'},{...row,output_index:3,amount:[...row.amount,...row.amount]}]),1)
 assert.throws(()=>select([row,row]))
 assert.throws(()=>select({}))
})
test('Lit Action pins host, path, PKP and ciphertext and does not echo upstream', async()=>{
 let requests=0
 const code=get().replace('"__PKP__"','"vault"').replace('"__SEALED__"','"cipher"')
 // Transport contract only. No crypto or network assurance from this test.
 const main=vm.runInNewContext(code+'\nmain',{Lit:{Actions:{Decrypt:async({pkpId,ciphertext})=>{
 assert.equal(pkpId,'vault');assert.equal(ciphertext,'cipher');return 'CANARY_TEST_ONLY'}}},
 fetch:async(url,opts)=>{
 assert.equal(url,'https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0/'+(++requests===1?'genesis':'addresses/'+bank+'/utxos?page=1'))
 assert.equal(opts.headers.project_id,'CANARY_TEST_ONLY');assert.equal(opts.redirect,'error')
 return {status:200,json:async()=>requests===1?{network_magic:1}:[{...row,debug:opts.headers.project_id}]}
 }})
 assert.deepEqual(JSON.parse(JSON.stringify(await main({url:'untrusted',pkpId:'other'}))),{networkMagic:1,eligiblePage1:1})
 assert.equal(requests,2)
})
test('fail closed on wrong network, redirects, config or upstream errors',async()=>{
 for(const response of [{status:302},{status:401},{status:200,json:async()=>({network_magic:2})},null]){
 const main=vm.runInNewContext(get().replace('"__PKP__"','"vault"').replace('"__SEALED__"','"cipher"')+'\nmain',{Lit:{Actions:{Decrypt:async()=> 'CANARY_TEST_ONLY'}},fetch:async()=>{if(!response)throw Error('CANARY_TEST_ONLY');return response}})
 await assert.rejects(main(),/^Error: unavailable$/)
 }
 await assert.rejects(vm.runInNewContext(get()+'\nmain')(),/^Error: unavailable$/)
})
