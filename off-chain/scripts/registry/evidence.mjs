import {TxBuilder} from '@meshsdk/core';
import {invariant,hex} from '../../dist/merchant/abi.js';
import {poolIdentity,poolState} from '../../dist/merchant/community.js';
import {registry,inspect} from './protocol.mjs';
import {check} from '../../../tools/openid-oracle/local.mjs';
import {createHash} from 'node:crypto';
export const domain=createHash('sha256').update('merchant-settlement:preprod:network-magic:1:jwk:v1').digest('hex');
export async function confirmed(provider,hash){
 hex(hash,32);
 invariant(Number((await provider.get('genesis')).network_magic)===1,'Wrong network');
 const info=await provider.get('txs/'+hash);
 invariant(info.hash===hash&&info.valid_contract===true,'Pending or invalid transaction');
}
export function validatePool({utxo,entries,ada},address,unit,v2=false){
 const ticket=v2?25000000n:13000000n;
 const o=utxo.output;
 invariant(o.address===address&&!o.scriptRef&&o.amount.length===2&&o.amount.some(a=>a.unit===unit&&a.quantity==='1')&&o.amount.some(a=>a.unit==='lovelace'&&a.quantity===String(ada)),'Invalid reserve output');
 invariant(ada>=10000000n&&(ada-10000000n)%ticket===0n,'Invalid ticket amount');
 const remaining=Number((ada-10000000n)/ticket);
 invariant(entries.length+remaining<=40&&entries.every(k=>hex(k,28)&&entries.filter(x=>x===k).length<=(v2?4:2)),'Malformed history');
 return {remaining,paid:entries.length,lovelace:String(ada)};
}
export async function poolEvidence(provider,ref){
 const {script,unit,policyId}=poolIdentity(ref);
 const address=new TxBuilder({network:'preprod',provider}).scriptAddress(script);
 const state=await poolState(provider,ref);
 const stats=validatePool(state,address,unit,ref.startsWith('v2-'));
 const {txHash,outputIndex}=state.utxo.input;
 await confirmed(provider,txHash);
 return {kind:'Community',network:'preprod',ref,policyId,address,unit,txHash,outputIndex,...stats};
}
export async function registryEvidence(provider,record){
 const {ref,statement:x,hash}=record;
 const reg=registry(provider,domain,ref,x.publicKey);
 invariant(check(x,reg.oracle,reg.deployment,x.snapshot.observedAt),'Invalid signed archive');
 await confirmed(provider,hash);
 const rows=(await provider.fetchAddressUTxOs(reg.address,reg.unit)).filter(u=>u.output.amount.some(a=>a.unit===reg.unit));
 invariant(rows.length===1&&rows[0].input.txHash===hash,'Latest snapshot not yet indexed or superseded');
 inspect(reg,rows[0],x.snapshot);
 return {kind:'JWK Registry',network:'preprod',ref,policyId:reg.policyId,address:reg.address,unit:reg.unit,txHash:hash,outputIndex:rows[0].input.outputIndex,domain,oracle:reg.oracle,expiresAt:x.snapshot.expiresAt,statement:x};
}
