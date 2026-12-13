import {deserializeDatum,deserializeAddress} from '@meshsdk/core';
import {bounded,hex,invariant} from './abi.js';
import {marketQuote} from './terms.js';
// minswap/sdk · DexV2Constant.CONFIG[NetworkId.TESTNET] and PoolV2.Datum
export const auth='d6aae2059baee188f74917493cf7637e679cd219bdfbbf4dcbeb1d0b';
export const poolHash='d6ba9b7509eac866288ff5072d2a18205ac56f744bc82dcd808cb8fe';
export function decodePool(row:any){
 invariant(row.address.startsWith('addr_test1')&&deserializeAddress(row.address).scriptHash===poolHash&&row.is_spent===false,'Unexpected pool');
 const d=deserializeDatum<any>(row.inline_datum.bytes),f=d.fields;
 invariant(d.constructor===0n&&f.length===10&&f[9].constructor===0n,'Unsupported pool');
 const unit=(a:any)=>{
  invariant(a.constructor===0n&&a.fields.length===2,'Unexpected token');
  const policy=a.fields[0].bytes,name=a.fields[1].bytes;
  return policy===''&&name===''?'':hex(policy,28)+hex(name);
 };
 const asset=unit(f[2]);
 invariant(!unit(f[1])&&asset&&asset!==auth+'4d5350','Expected ADA pair');
 const qty=(u:string)=>BigInt(row.asset_list.find((a:any)=>a.policy_id+a.asset_name===u)?.quantity);
 const x=bounded(f[4].int),y=bounded(f[5].int),fee=f[6].int;
 invariant(qty(auth+'4d5350')===1n&&qty(asset)>=y&&BigInt(row.value)>=x+4500000n&&fee>=0n&&fee<10000n,'Invalid backing');
 return {asset,x,y,fee,ref:hex(row.tx_hash,32)+'#'+row.tx_index,quote:(n:bigint)=>marketQuote(x,y,n,fee)};
}
export async function externalPools(){
 const res=await fetch('https://preprod.koios.rest/api/v1/asset_utxos',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({_asset_list:[[auth,'4d5350']],_extended:true}),signal:AbortSignal.timeout(12000)});
 invariant(res.ok,'Market unavailable');
 const rows=await res.json();
 invariant(Array.isArray(rows),'Invalid response');
 return rows.slice(0,1000).flatMap(row=>{try{return [decodePool(row)]}catch{return []}});
}
