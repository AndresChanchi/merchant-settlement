import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validatePool,confirmed} from '../registry/evidence.mjs';
const hash='af'.repeat(32),address='fixture',unit='01'.repeat(28)+'706f6f6c';
function sample(){
 return {ada:23000000n,entries:[],utxo:{input:{txHash:hash,outputIndex:0},output:{address,amount:[{unit,quantity:'1'},{unit:'lovelace',quantity:'23000000'}]}}};
}
test('rejects a foreign pool, over-capacity history and fragmented reserve',()=>{
 assert.equal(validatePool(sample(),address,unit).remaining,1);
 assert.throws(()=>validatePool(sample(),'other',unit));
 assert.throws(()=>validatePool({...sample(),entries:Array(40).fill('00'.repeat(28))},address,unit));
 assert.throws(()=>validatePool({...sample(),entries:Array(3).fill('00'.repeat(28))},address,unit));
 assert.throws(()=>validatePool({...sample(),ada:22999999n},address,unit));
});
test('evidence needs matching valid transaction on Preprod',async()=>{
 const api=(magic,valid_contract,id=hash)=>({get:async path=>path==='genesis'?{network_magic:magic}:{hash:id,valid_contract}});
 await confirmed(api(1,true),hash);
 for(const provider of [api(2,true),api(1,false),api(1,undefined),api(1,true,'ab'.repeat(32))])await assert.rejects(confirmed(provider,hash));
});
