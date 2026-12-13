import {BlockfrostProvider,MeshWallet} from '@meshsdk/core';
import {readFileSync,existsSync,writeFileSync,renameSync,openSync,fsyncSync,closeSync} from 'node:fs';
import {join} from 'node:path';
import {createPrivateKey} from 'node:crypto';
import {createInterface} from 'node:readline/promises';
import {PreprodKoios} from '../../dist/merchant/preprod.js';
import {invariant} from '../../dist/merchant/abi.js';
import {attest,observeGoogle} from '../../../tools/openid-oracle/local.mjs';
import {domain,registryEvidence,poolEvidence} from './evidence.mjs';
import {identify,registry,publication} from './protocol.mjs';

const op=process.argv[2],dir=process.env.MS_REGISTRY_DIR;
const file=join(dir,'registry.json');
const load=()=>JSON.parse(readFileSync(file,'utf8'));
function save(data){
 const tmp=file+'.tmp',fd=openSync(tmp,'wx',0o600);
 try{writeFileSync(fd,JSON.stringify(data)+'\n');fsyncSync(fd)}finally{closeSync(fd)}
 renameSync(tmp,file);
 const d=openSync(dir,'r');try{fsyncSync(d)}finally{closeSync(d)}
}
const record=existsSync(file)?load():null;
const demeter=(process.env.DEMETER_API_KEY||'').trim();
const provider=demeter?new BlockfrostProvider('https://'+demeter+'.cardano-preprod.blockfrost-m1.dmtr.host/api/v0'):new PreprodKoios();
async function main(){
 if(op==='status'){console.log(record?{seed:record.ref,hash:record.hash,confirmed:record.confirmed}:'No registry journal');return}
 if(op==='address'||op==='init'||op==='refresh'){
  const {words,password}=JSON.parse(readFileSync(Number(process.env.MS_PIPE),'utf8'));
  const wallet=new MeshWallet({networkId:0,fetcher:provider,submitter:provider,key:{type:'mnemonic',words}});
  await wallet.init();
  const owner=await wallet.getChangeAddress();
  invariant(owner.startsWith('addr_test1'),'Testnet only');
  console.log('Preprod payer',owner);
  if(op==='address')return;
  invariant(op==='init'?!record:record?.confirmed,'Check existing registry journal');
  invariant(Number((await provider.get('genesis')).network_magic)===1,'Not Preprod');
  const key=createPrivateKey({key:readFileSync(join(dir,'oracle.pem')),passphrase:password});
  const xs=(await wallet.getUtxos()).filter(u=>u.output.address===owner&&u.output.amount.length===1&&u.output.amount[0].unit==='lovelace'&&!u.output.plutusData&&!u.output.scriptRef);
  const amount=u=>BigInt(u.output.amount[0].quantity);
  const collateral=xs.find(u=>amount(u)===5000000n);
  const seed=xs.find(u=>amount(u)>=10000000n);
  invariant(seed&&collateral,'Provide separate ADA-only outputs: 20 and 5 tADA at the payer address');
  const payer=new Proxy(wallet,{get(w,p){
   if(p==='getCollateral')return async()=>[collateral];
   if(p==='getUtxos')return async()=>[seed];
   const value=Reflect.get(w,p,w);return typeof value==='function'?value.bind(w):value;
  }});
  const ref=record?.ref??seed.input.txHash+'.'+seed.input.outputIndex;
  const {jwks,observed,expires}=await observeGoogle();
  const statement=attest(jwks,identify(domain,ref),observed,expires,key);
  const reg=registry(provider,domain,ref,statement.publicKey);
  let input=seed;
  if(record){
   invariant(statement.publicKey===record.statement.publicKey,'Oracle changed');
   await registryEvidence(provider,record);
   const matches=(await provider.fetchAddressUTxOs(reg.address,reg.unit)).filter(u=>u.input.txHash===record.hash);
   invariant(matches.length===1,'State changed');input=matches[0];
  }
  const tx=await publication(reg,payer,statement,input);
  invariant(BigInt(tx.fee)>0n&&BigInt(tx.fee)<=2000000n,'Fee cap');
  console.log(JSON.stringify({op,ref,address:reg.address,policy:reg.policyId,oracle:reg.oracle,hash:tx.txHash,fee:tx.fee,expires,outputs:tx.outputs},(_,v)=>typeof v==='bigint'?String(v):v,2));
  console.log('Preprod only. Registry locks 5 tADA permanently. Review every output.');
  const ui=createInterface({input:process.stdin,output:process.stdout});
  const phrase='SUBMIT '+tx.txHash.slice(0,10);
  let reply;try{reply=await ui.question('Type '+phrase+' to sign and submit: ')}finally{ui.close()}
  if(reply!==phrase){console.log('Cancelled');return}
  invariant(Date.now()<Math.min(expires-20000,observed+135000),'Rebuild stale transaction');
  await tx.sign({partial:false});
  if(record)writeFileSync(join(dir,record.hash+'.json'),JSON.stringify(record),{mode:0o600,flag:'wx'});
  save({ref,hash:tx.txHash,statement,confirmed:false});
  console.log('Pending',tx.txHash);
  await tx.submit();
  console.log('Run verify-registry after inclusion. Never retry an ambiguous submission.');
  return;
 }
 invariant(Number((await provider.get('genesis')).network_magic)===1,'Not Preprod');
 const report=[];
 if(op==='verify-pool'||op==='evidence')report.push(await poolEvidence(provider,process.env.SPONSOR_POOL||process.env.VITE_COMMUNITY_POOL));
 if(op==='verify-registry'||op==='evidence'){
  invariant(record,'No local registry journal');
  const r=await registryEvidence(provider,record);
  if(!record.confirmed)save({...record,confirmed:true});
  report.push(r);
 }
 invariant(report.length,'Unknown action');
 for(const {statement,...data} of report)console.log({...data,...(statement?{fresh:Date.now()<data.expiresAt}:{})});
 if(op==='evidence')writeFileSync(join(dir,'observed.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});
}
main().catch(e=>{
 const reason=String(e?.message||'').split('\n')[0];
 console.error(/^(Check existing|Provide separate|No local|Not Preprod|Invalid pool|Pool unavailable|Latest snapshot|Pending or invalid|Oracle changed|State changed|Fee cap|Insufficient snapshot|Rebuild stale|Wrong|Stale snapshot)/.test(reason)?reason:'Could not complete operation. Check provider, Google, local credentials and status before retrying.');
 process.exitCode=1;
});
