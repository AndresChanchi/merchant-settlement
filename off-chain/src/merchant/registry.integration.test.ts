import {generateKeyPairSync} from 'node:crypto';
import {attest} from '../../../tools/openid-oracle/local.mjs';
import {identify,registry,publication,inspect} from '../../scripts/registry/protocol.mjs';
import {existsSync} from 'node:fs';
import {config as loadDotenv} from 'dotenv';
import {MeshWallet,YaciProvider,type UTxO} from '@meshsdk/core';
import {describe,it,expect} from 'vitest';
import {hasBundledBlueprint} from '../contract.js';
import {resolveNetwork,waitForTx} from '../node.js';
import {invariant} from './abi.js';
for(const path of ['../.env','.env.local','.env'])if(existsSync(path))loadDotenv({path,override:false});
const url=(process.env.INDEXER_URL??'').trim(),admin=(process.env.YACI_ADMIN_URL??'http://localhost:10000').trim();
const required=(process.env.CARDANO_INIT_REQUIRE_DEVNET??'').trim()!=='';
const ready=url!==''&&hasBundledBlueprint();
if(required&&!ready)describe('Registry integration gate',()=>{it('requires local indexer and blueprint',()=>{throw Error('Mandatory registry E2E cannot skip');});});
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
const qty=(u:UTxO,unit='lovelace')=>BigInt(u.output.amount.find(x=>x.unit===unit)?.quantity??'0');
async function poll<T>(read:()=>Promise<T>,accept:(x:T)=>boolean):Promise<T>{for(let i=0;i<90;i++){const v=await read();if(accept(v))return v;await sleep(2000);}throw Error('Registry devnet indexer timeout');}
(ready?describe:describe.skip)('JWK publication on a real Yaci ledger',()=>{
 it('publishes and refreshes the same JWK singleton on chain',async()=>{
  for(const endpoint of [url,admin])invariant(['localhost','127.0.0.1','[::1]'].includes(new URL(endpoint).hostname),'Local devnet only');
  const provider=new YaciProvider(url,admin);
  async function fresh(funded:boolean){const raw=MeshWallet.brew(),words=Array.isArray(raw)?raw:String(raw).split(' ');const wallet=new MeshWallet({networkId:0,fetcher:provider,submitter:provider,key:{type:'mnemonic',words}});await wallet.init();const address=await wallet.getChangeAddress();
   if(funded){await provider.addressTopup(address,'10');await provider.addressTopup(address,'10000');await provider.addressTopup(address,'10000');await poll(()=>provider.fetchAddressUTxOs(address),xs=>xs.length>=3);}
   return {wallet,address,words};}
  const donor=await fresh(true);
  const network=await resolveNetwork({network:'preview',networkId:0,provider:{kind:'yaci',url,adminUrl:admin},mnemonic:donor.words},provider);
  const seed=(await provider.fetchAddressUTxOs(donor.address)).find(u=>u.output.amount.length===1&&qty(u)>30_000_000n);invariant(seed,'No donor seed');
  const ref=seed.input.txHash+'.'+seed.input.outputIndex;
  const domain='cd'.repeat(32);
  const {privateKey}=generateKeyPairSync('ec',{namedCurve:'secp256k1'});
  const sample=(kid:string)=>{
   const t=Date.now()-6000;
   return attest({keys:[{kid,alg:'RS256',use:'sig',kty:'RSA',e:'AQAB',n:Buffer.alloc(256,129).toString('base64url')}]},identify(domain,ref),t,t+240000,privateKey);
  };
  const first=sample('fixture-a');
  const reg=registry(provider,domain,ref,first.publicKey,network);
  async function publish(statement:typeof first,input:UTxO){
   const tx=await publication(reg,donor.wallet,statement,input);
   await tx.sign();await tx.submit();await waitForTx(provider,tx.txHash);
   const xs=await poll(()=>provider.fetchAddressUTxOs(reg.address,reg.unit),us=>us.some(u=>u.input.txHash===tx.txHash));
   expect(xs).toHaveLength(1);
   expect(inspect(reg,xs[0],statement.snapshot)).toBe(statement.snapshot.observedAt);
   console.log('REGISTRY_E2E',tx.txHash);
   return xs[0]!;
  }
  const initial=await publish(first,seed);
  await expect(publication(reg,donor.wallet,first,initial)).rejects.toThrow('Stale snapshot');
  await sleep(1500);
  await publish(sample('fixture-b'),initial);
 },240000);
});
