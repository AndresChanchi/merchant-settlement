import {existsSync} from 'node:fs';
import {config as loadDotenv} from 'dotenv';
import {MeshWallet,YaciProvider,TxBuilder,deserializeAddress,deserializeDatum,type BuiltTx,type UTxO} from '@meshsdk/core';
import {describe,it,expect} from 'vitest';
import {hasBundledBlueprint} from '../contract.js';
import {resolveNetwork,waitForTx} from '../node.js';
import {invariant} from './abi.js';
import {community,poolIdentity} from './community.js';
for(const path of ['../.env','.env.local','.env'])if(existsSync(path))loadDotenv({path,override:false});
const url=(process.env.INDEXER_URL??'').trim(),admin=(process.env.YACI_ADMIN_URL??'http://localhost:10000').trim();
const required=(process.env.CARDANO_INIT_REQUIRE_DEVNET??'').trim()!=='';
const ready=url!==''&&hasBundledBlueprint();
if(required&&!ready)describe('Community integration gate',()=>{it('requires local indexer and blueprint',()=>{throw Error('Mandatory community E2E cannot skip');});});
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
const qty=(u:UTxO,unit='lovelace')=>BigInt(u.output.amount.find(x=>x.unit===unit)?.quantity??'0');
async function poll<T>(read:()=>Promise<T>,accept:(x:T)=>boolean):Promise<T>{for(let i=0;i<90;i++){const v=await read();if(accept(v))return v;await sleep(2000);}throw Error('Community devnet indexer timeout');}
(ready?describe:describe.skip)('Community sponsorship on a real Yaci ledger',()=>{
 it('creates, contributes, grants twice to an empty account and rejects a third with a ticket remaining',async()=>{
  for(const endpoint of [url,admin])invariant(['localhost','127.0.0.1','[::1]'].includes(new URL(endpoint).hostname),'Local devnet only');
  const provider=new YaciProvider(url,admin);
  async function fresh(funded:boolean){const raw=MeshWallet.brew(),words=Array.isArray(raw)?raw:String(raw).split(' ');const wallet=new MeshWallet({networkId:0,fetcher:provider,submitter:provider,key:{type:'mnemonic',words}});await wallet.init();const address=await wallet.getChangeAddress();
   if(funded){await provider.addressTopup(address,'10');await provider.addressTopup(address,'10000');await provider.addressTopup(address,'10000');await poll(()=>provider.fetchAddressUTxOs(address),xs=>xs.length>=3);}
   return {wallet,address,words};}
  const donor=await fresh(true),executor=await fresh(true),other=await fresh(true),recipient=await fresh(false);
  const network=await resolveNetwork({network:'preview',networkId:0,provider:{kind:'yaci',url,adminUrl:admin},mnemonic:donor.words},provider);
  const seed=(await provider.fetchAddressUTxOs(donor.address)).find(u=>u.output.amount.length===1&&qty(u)>30_000_000n);invariant(seed,'No donor seed');
  const ref=seed.input.txHash+'.'+seed.input.outputIndex,{script,unit}=poolIdentity(ref);
  const address=new TxBuilder({network,provider}).scriptAddress(script);
  const send=async(b:BuiltTx,label:string)=>{await b.sign();await b.submit();await waitForTx(provider,b.txHash);console.log('COMMUNITY_E2E',label,b.txHash);return b.txHash;};
  async function reserve(hash:string,amount:bigint,history:string[]){const xs=await poll(()=>provider.fetchAddressUTxOs(address,unit),items=>items.some(u=>u.input.txHash===hash&&qty(u,unit)===1n));const matches=xs.filter(u=>u.input.txHash===hash&&qty(u,unit)===1n);expect(matches).toHaveLength(1);const u=matches[0]!;expect(qty(u)).toBe(amount);expect(deserializeDatum<{list:{bytes:string}[]}>(u.output.plutusData!).list.map(x=>x.bytes)).toEqual(history);}
  await reserve(await send(await community(provider,donor.wallet,ref,seed,undefined,network),'mint'),23_000_000n,[]);
  await reserve(await send(await community(provider,donor.wallet,ref,undefined,undefined,network),'add1'),36_000_000n,[]);
  await reserve(await send(await community(provider,other.wallet,ref,undefined,undefined,network),'add2'),49_000_000n,[]);
  const key=deserializeAddress(recipient.address).pubKeyHash;invariant(key,'No recipient key');
  for(let n=1;n<=2;n++){
   const payer=n===1?executor.wallet:other.wallet;
   if(n===2)await expect(community(provider,payer,ref,undefined,recipient.address,network,1)).rejects.toThrow('Ledger quota changed');
   const hash=await send(await community(provider,payer,ref,undefined,recipient.address,network,n),'grant'+n);
   const received=await poll(()=>provider.fetchAddressUTxOs(recipient.address),xs=>xs.filter(u=>u.input.txHash===hash).length===2);
   expect(received.filter(u=>u.input.txHash===hash).map(u=>qty(u).toString()).sort()).toEqual(['5000000','7000000']);
   await reserve(hash,49_000_000n-BigInt(n)*13_000_000n,Array(n).fill(key));
  }
  await expect(community(provider,executor.wallet,ref,undefined,recipient.address,network)).rejects.toThrow('Quota · 2/2');
  const remaining=await provider.fetchAddressUTxOs(address,unit);expect(remaining).toHaveLength(1);expect(qty(remaining[0]!)).toBe(23_000_000n);
 },900000);
});
