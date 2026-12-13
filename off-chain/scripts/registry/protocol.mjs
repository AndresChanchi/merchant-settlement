import {applyParamsToScript,cst,deserializeDatum,mConStr0,mint,output,resolveScriptHash,spend,TxBuilder,validity,resolveDataHash} from '@meshsdk/core';
import {bundledBlueprint,findValidator} from '../../dist/contract.js';
import {hex,invariant,seedData,markerName} from '../../dist/merchant/abi.js';
import {parseSeed} from '../../dist/merchant/community.js';
import {check} from '../../../tools/openid-oracle/local.mjs';

export const identify=(domain,ref)=>cst.blake2b.hash(hex(domain,32)+markerName(parseSeed(ref)),32);
export function registry(provider,domain,ref,oracle,network='preprod'){
 const deployment=identify(domain,ref);
 invariant(/^(02|03)[a-f0-9]{64}$/.test(oracle),'Invalid oracle key');
 const raw=findValidator(bundledBlueprint,'jwk_registry.jwk_registry.mint');
 invariant(raw===findValidator(bundledBlueprint,'jwk_registry.jwk_registry.spend'),'Registry scripts differ');
 const code=cst.normalizePlutusScript(applyParamsToScript(raw,[domain,seedData(parseSeed(ref)),oracle]),'DoubleCBOR');
 const script={version:'V3',code},policyId=resolveScriptHash(code,'V3');
 const builder=new TxBuilder({network,provider});
 return {ref,domain,oracle,deployment,script,policyId,address:builder.scriptAddress(script),unit:policyId+deployment,builder};
}
export function datum(s){
 return mConStr0([s.deployment,s.observedAt,s.expiresAt,s.keys.map(k=>mConStr0([k.kidHash,k.modulusHash]))]);
}
export function inspect(reg,u,expected){
 invariant(u?.output.address===reg.address&&u.output.plutusData&&!u.output.scriptRef,'Wrong registry');
 const coins=u.output.amount;
 invariant(coins.length===2&&coins.some(a=>a.unit===reg.unit&&a.quantity==='1')&&coins.some(a=>a.unit==='lovelace'&&a.quantity==='5000000'),'Wrong reserve');
 const d=deserializeDatum(u.output.plutusData);
 invariant(Number(d.constructor)===0&&d.fields.length===4&&d.fields[0].bytes===reg.deployment,'Wrong deployment');
 if(expected)invariant(resolveDataHash(u.output.plutusData,'CBOR')===resolveDataHash(datum(expected)),'Wrong snapshot');
 return Number(d.fields[1].int);
}
export async function publication(reg,payer,x,input,now=Date.now()){
 const {ref,oracle,script,policyId,address,unit,deployment,builder}=reg;
 invariant(check(x,oracle,deployment,now),'Invalid oracle statement');
 const s=x.snapshot;
 const from=Math.ceil(s.observedAt/1000)*1000+1000;
 const until=Math.min(now+180000,s.expiresAt-3000);
 invariant(until>Math.max(now,from)+45000,'Insufficient snapshot lifetime');
 const init=ref===input.input.txHash+'.'+input.input.outputIndex;
 const redeemer={data:tx=>mConStr0([tx.output('registry'),x.signature])};
 if(!init)invariant(inspect(reg,input)<s.observedAt,'Stale snapshot');
 const parts=init?[spend.pubKey({utxo:input}),mint.plutus({script,policyId,assets:{[deployment]:1n},redeemer})]:
  [spend.plutus({utxo:input,script,datum:'inline',redeemer})];
 return builder.build([...parts,validity({from,until}),output({address,label:'registry',value:{lovelace:5000000n,[unit]:1n},datum:{type:'inline',data:datum(s)}})],{payer});
}
