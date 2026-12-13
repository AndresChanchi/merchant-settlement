// Derive addresses from the compiled blueprint. No signing or transaction submission.
import {TxBuilder, cst, resolveScriptHash} from '@meshsdk/core';
import {bundledBlueprint,findValidator} from '../dist/contract.js';
import {poolIdentity,poolState} from '../dist/merchant/community.js';
import {PreprodKoios} from '../dist/merchant/preprod.js';
const provider=new PreprodKoios();
const b=new TxBuilder({network:'preprod',provider});
const seed='v2-0b425857adce2db49d4a8e7e4e4de16458420fc962526a0c0bdd39e2c6bed41e.1';
const pool=poolIdentity(seed);
const rows=[{name:'Community V2',hash:pool.policyId,address:b.scriptAddress(pool.script),seed,marker:pool.unit}];
for(const [name,title] of [['Finance','finance.finance.spend'],['Advance (legacy)','advance.advance.spend'],['Advance (base address)','advance_base.advance_base.spend']]){
 const code=cst.normalizePlutusScript(findValidator(bundledBlueprint,title),'DoubleCBOR');
 rows.push({name,hash:resolveScriptHash(code,'V3'),address:b.scriptAddress({code,version:'V3'})});
}
if(process.argv.includes('--live')){
 const g=await provider.get('genesis');if(g.network_magic!==1)throw Error('Not Preprod');
 for(const row of rows){
  try{
   if(row.seed){const s=await poolState(provider,row.seed);row.live={ref:s.utxo.input,lovelace:s.ada.toString(),claims:s.entries.length};}
   else{const xs=await provider.fetchAddressUTxOs(row.address);row.live={currentOutputs:xs.map(x=>x.input)};}
  }catch{row.live={status:'unavailable'};}
 }
}
console.log(JSON.stringify(rows,null,2));
