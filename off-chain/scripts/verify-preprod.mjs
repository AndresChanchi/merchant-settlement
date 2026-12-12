import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TxBuilder } from '@meshsdk/core';
import { deriveScripts } from '../dist/merchant/protocol.js';
import { PreprodKoios } from '../dist/merchant/preprod.js';

const r=JSON.parse(readFileSync(new URL('../src/merchant/receipt.json',import.meta.url)));
const provider=new PreprodKoios();
const scripts=deriveScripts(new TxBuilder({network:'preprod',provider}),r.settings);
for(const [name,value] of Object.entries(r.scripts))assert.equal(scripts[name],value,name);
// Only these public reads are replayable. No submit operation enters this path.
async function read(label,query){
  for(let attempt=0;attempt<3;attempt++){
    let timer;
    try{
      return await Promise.race([query(),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(new Error('Read timeout')),25000);
      })]);
    }catch{
      if(attempt===2){
        console.error('Preprod read unavailable: '+label+'. Verification incomplete.');
        process.exit(1);
      }
      await new Promise(resolve=>setTimeout(resolve,1500*(attempt+1)));
    }finally{clearTimeout(timer);}
  }
}
await read('genesis',()=>provider.get('genesis'));
await read('tip',()=>provider.get('blocks/latest'));
const rows=await read('tx_info',()=>provider.post('tx_info',{_tx_hashes:Object.values(r.tx).map(t=>t.id),_inputs:true,_assets:true,_scripts:true,_bytecode:true}));
const records={};
for(const [step,t] of Object.entries(r.tx)){
  const matches=rows.filter(x=>x.tx_hash===t.id);
  assert.equal(matches.length,1,step);
  const [x]=matches;
  assert.equal(x.block_height,t.height);
  assert.equal(x.tx_timestamp,t.time);
  assert.equal(x.fee,t.fee);
  assert.ok(x.plutus_contracts.length && x.plutus_contracts.every(c=>c.valid_contract===true));
  records[step]=x;
}
const out=(step,i=0)=>{
  const a=records[step].outputs.filter(x=>x.tx_index===i);
  assert.equal(a.length,1,step);return a[0];
};
function link(a,b,field='inputs'){
  assert.ok(records[b][field].some(i=>i.tx_hash===r.tx[a].id && i.tx_index===0),a+' -> '+b);
}
function amount(x,unit,n){
  const items=x.asset_list.filter(a=>a.policy_id+a.asset_name===unit);
  assert.equal(items.length,1,unit);assert.equal(items[0].quantity,String(n));
}
for(const [a,b] of [['issue','fund'],['fund','settle'],['settle','withdraw']])link(a,b);
for(const [a,b] of [['settings','issue'],['settings','fund'],['merchant','issue'],['merchant','settle'],['merchant','withdraw']])link(a,b,'reference_inputs');
for(const [k,address] of Object.entries({settings:r.settings.address,merchant:scripts.merchantAddress,
  issue:scripts.paymentAddress,fund:scripts.paymentAddress,settle:scripts.treasuryAddress})){
  assert.equal(out(k).payment_addr.bech32,address);assert.ok(out(k).inline_datum?.bytes,k);
}
amount(out('settings'),r.settings.policyId+r.settings.tokenName,1);
amount(out('merchant'),scripts.merchantPolicy+r.merchant,1);
for(const k of ['issue','fund']){
  amount(out(k),scripts.paymentPolicy+r.payment,1);
  assert.equal(out(k).value,'6000000');
}
amount({asset_list:records.settle.assets_minted},scripts.paymentPolicy+r.payment,-1);
amount(out('fund'),r.asset,10000);
amount(out('settle'),r.asset,9900);
amount(out('settle',1),r.asset,100);
amount(out('withdraw'),r.asset,9900);
for(const x of [out('withdraw'),out('settle',1),out('settle',2)])assert.equal(x.payment_addr.cred,r.recipient);
assert.equal(out('settle',2).value,'6000000');
assert.equal(out('settle',2).asset_list.length,0);
console.log('PASS: six Preprod receipts, derived scripts, links, burn, outputs and fees');
