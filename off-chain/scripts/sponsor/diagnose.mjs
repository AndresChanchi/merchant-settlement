import {BlockfrostProvider,TxBuilder} from '@meshsdk/core';
import {PreprodKoios} from '../../dist/merchant/preprod.js';
import {poolIdentity} from '../../dist/merchant/community.js';
import {poolEvidence} from '../registry/evidence.mjs';
const key=process.env.DEMETER_API_KEY;
const remote=process.env.VITE_PUBLIC_PREPROD_ENDPOINT;
const ref=process.env.SPONSOR_POOL;
async function probe(){
 const provider=key?new BlockfrostProvider('https://'+key+'.cardano-preprod.blockfrost-m1.dmtr.host/api/v0'):
   remote?.startsWith('https://')?new BlockfrostProvider(remote):new PreprodKoios();
 if(ref){
  const {script,policyId}=poolIdentity(ref);
  console.log('Derived only',policyId,new TxBuilder({network:'preprod',provider}).scriptAddress(script));
 }
 if(Number((await provider.get('genesis')).network_magic)!==1)throw Error('Network');
 console.log('PASS Preprod genesis');
 const tip=await provider.get('blocks/latest');
 if(!Number.isSafeInteger(tip.time)||Math.abs(Date.now()-tip.time*1000)>300000)throw Error('Tip');
 console.log('PASS recent tip');
 if(ref)console.log('PASS indexed reserve',await poolEvidence(provider,ref));
}
const timeout=setTimeout(()=>{console.error('Provider timeout');process.exit(1)},40000);
probe().catch(()=>{console.error('Read failed. Check provider, network, then pool seed. No transaction sent.');process.exitCode=1}).finally(()=>clearTimeout(timeout));
