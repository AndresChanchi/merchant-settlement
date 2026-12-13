import {applyParamsToScript,cst,deserializeAddress,deserializeDatum,mConStr0,mConStr1,mint,output,resolveScriptHash,spend,TxBuilder,type UTxO,type TxWallet,type NetworkInput} from '@meshsdk/core';
import {bundledBlueprint,findValidator,type GiftCardProvider} from '../contract.js';
import {invariant,seedData} from './abi.js';

const ticket=13_000_000n;
const floor=10_000_000n;
export function parseSeed(ref:string){
 const match=/^([a-f0-9]{64})\.(0|[1-9]\d{0,4})$/.exec(ref);
 invariant(match&&Number(match[2])<=65535,'Invalid pool');
 return {txHash:match[1],outputIndex:Number(match[2])};
}
export function poolPlan(ada:bigint,history:string[],key?:string){
 invariant(ada>=floor&&(ada-floor)%ticket===0n&&history.every(k=>/^[a-f0-9]{56}$/.test(k)),'Invalid reserve');
 if(key!==undefined){
  invariant(/^[a-f0-9]{56}$/.test(key)&&history.filter(k=>k===key).length<2,'Quota · 2/2');
  invariant(ada>=floor+ticket,'Empty pool');
  return {amount:ada-ticket,entries:[key,...history]};
 }
 invariant(BigInt(history.length)+(ada-floor)/ticket<40n,'Full pool');
 return {amount:ada+ticket,entries:history};
}
export function poolIdentity(ref:string){
 invariant(bundledBlueprint,'Missing blueprint');
 const raw=findValidator(bundledBlueprint,'community.community.spend');
 const code=cst.normalizePlutusScript(applyParamsToScript(raw,[seedData(parseSeed(ref))]),'DoubleCBOR');
 const script={version:'V3' as const,code};
 const policyId=resolveScriptHash(code,'V3');
 return {script,policyId,unit:policyId+'706f6f6c'};
}
export async function poolState(provider:GiftCardProvider,ref:string,network:NetworkInput='preprod'){
 const {script,unit}=poolIdentity(ref);
 const address=new TxBuilder({network,provider}).scriptAddress(script);
 const states=(await provider.fetchAddressUTxOs(address,unit)).filter(u=>u.output.amount.some(a=>a.unit===unit&&a.quantity==='1'));
 const u=states[0];
 invariant(states.length===1&&u.output.plutusData,'Pool unavailable');
 const entries=deserializeDatum<{list:{bytes:string}[]}>(u.output.plutusData).list.map(x=>x.bytes);
 const ada=BigInt(u.output.amount.find(a=>a.unit==='lovelace')!.quantity);
 return {utxo:u,entries,ada};
}
export async function community(provider:GiftCardProvider,payer:TxWallet,ref:string,seed?:UTxO,target?:string,network:NetworkInput='preprod',expectedSlot?:number){
 const builder=new TxBuilder({network,provider});
 const {script,policyId,unit}=poolIdentity(ref);
 const address=builder.scriptAddress(script);
 const reserve=(amount:bigint,entries:string[])=>output({address,label:'pool',value:{lovelace:amount,[unit]:1n},datum:{type:'inline',data:entries}});
 if(seed){
  invariant(ref===seed.input.txHash+'.'+seed.input.outputIndex&&!target,'Seed mismatch');
  return builder.build([spend.pubKey({utxo:seed}),mint.plutus({script,policyId,assets:{'706f6f6c':1n},redeemer:{data:tx=>tx.output('pool')}}),reserve(floor+ticket,[])],{payer});
 }
 const {utxo:u,entries,ada}=await poolState(provider,ref,network);
 const key=target?deserializeAddress(target).pubKeyHash:undefined;
 invariant(!target||target.startsWith('addr_test1')&&key,'Invalid recipient');
 if(expectedSlot!==undefined)invariant(key&&[1,2].includes(expectedSlot)&&entries.filter(k=>k===key).length===expectedSlot-1,'Ledger quota changed');
 const next=poolPlan(ada,entries,key);
 return builder.build([
  spend.plutus({utxo:u,script,datum:'inline',redeemer:{data:tx=>target?mConStr1([tx.output('pool'),tx.output('grant'),tx.output('collateral')]):mConStr0([tx.output('pool')])}}),
  reserve(next.amount,next.entries),
  ...(target?[output({address:target,label:'grant',value:{lovelace:7000000n}}),output({address:target,label:'collateral',value:{lovelace:5000000n}})]:[])
 ],{payer});
}
