import {dedicated,origin as httpsOrigin} from './gateway.mjs';
import {createServer} from 'node:http';
import {existsSync,readFileSync,writeFileSync,openSync,closeSync,fsyncSync,renameSync,statSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {BlockfrostProvider,MeshWallet,deserializeAddress} from '@meshsdk/core';
import {PreprodKoios} from '../../dist/merchant/preprod.js';
import {community,poolIdentity,poolState} from '../../dist/merchant/community.js';
import {check,validPool,empty,createService,hasGrant,KEY,feeAllowed} from './service.mjs';
const dir=process.env.SPONSOR_STATE_DIR;
const command=process.argv[2];
check(dir&&['init','serve'].includes(command),'Use the Python launcher');
function readPrivate(path){const mode=statSync(path);check(mode.isFile()&&(mode.mode&0o077)===0,'Private state permissions');return JSON.parse(readFileSync(path,'utf8'));}
function atomic(path,data){const tmp=path+'.tmp';let fd;
 try{fd=openSync(tmp,'wx',0o600);writeFileSync(fd,JSON.stringify(data,null,2)+'\n');fsyncSync(fd);closeSync(fd);fd=undefined;renameSync(tmp,path);const d=openSync(dir,'r');try{fsyncSync(d)}finally{closeSync(d)}}
 catch(e){if(fd!==undefined)closeSync(fd);try{unlinkSync(tmp)}catch{}throw e;}}
// Public mode accepts only a passphrase on stdin. Legacy local mode uses an existing testnet signer.
const chunks=[];let size=0;
for await(const chunk of process.stdin){size+=chunk.length;check(size<=2048,'Signer input too large');chunks.push(chunk);}
const input=Buffer.concat(chunks);const remote=process.env.MS_REMOTE==='yes';
const words=remote?dedicated(dir,input.toString('utf8').replace(/\r?\n$/,''),process.env.MS_INIT==='yes'&&command==='init'):input.toString('utf8').trim().split(/\s+/);input.fill(0);for(const c of chunks)c.fill(0);
check([12,15,18,21,24].includes(words.length),'Dedicated testnet mnemonic required');
const key=(process.env.DEMETER_API_KEY??'').trim();
check(!key||/^[A-Za-z0-9_-]+$/.test(key),'Invalid Demeter key');
const provider=key?new BlockfrostProvider(`https://${key}.cardano-preprod.blockfrost-m1.dmtr.host/api/v0`):new PreprodKoios();
const wallet=new MeshWallet({networkId:0,fetcher:provider,submitter:provider,key:{type:'mnemonic',words}});
await wallet.init();const executor=await wallet.getChangeAddress();
check(executor.startsWith('addr_test1')&&KEY.test(deserializeAddress(executor).pubKeyHash),'Invalid executor wallet');
if(command==='init'){console.log(JSON.stringify({network:'Preprod',executor,funding:'Send 20 tADA and a separate 5 tADA ADA-only UTxO. Never use merchant or mainnet keys.'},null,2));process.exit(0);}
const pool=process.env.SPONSOR_POOL??'';check(validPool(pool),'Set SPONSOR_POOL to the existing pool seed, not mint hash');
const max=Number(process.env.SPONSOR_MAX_GRANTS??'10'),rate=Number(process.env.SPONSOR_RATE??'4');
const origin=process.env.SPONSOR_ORIGIN??'http://localhost:5173';const parsed=new URL(origin);
check(parsed.origin===origin&&(parsed.protocol==='https:'||['http://localhost:5173','http://127.0.0.1:5173'].includes(origin)),'Exact HTTPS or local frontend origin required');
if(remote)httpsOrigin(origin);
const journal=join(dir,remote?'journal-'+pool+'.json':'journal.json');

function recipient(address){check(typeof address==='string'&&/^addr_test1[a-z0-9]{50,115}$/.test(address),'Invalid recipient');
 const alphabet='qpzry9x8gf2tvdw0s3jn54khce6mua7l';const a=alphabet.indexOf(address[10]),b=alphabet.indexOf(address[11]);
 check(a>=0&&b>=0,'Invalid recipient');const header=(a<<3)|(b>>2);check((header&15)===0&&[0,2,4,6].includes(header>>4),'Preprod address required');
 const hash=deserializeAddress(address).pubKeyHash;check(KEY.test(hash),'Key address required');return hash;}
const qty=(u,unit)=>BigInt(u.output.amount.find(a=>a.unit===unit)?.quantity??'0');
async function preprod(){check(Number((await provider.get('genesis'))?.network_magic)===1,'Preprod provider required');}
await preprod();const identity=poolIdentity(pool);
if(process.env.SPONSOR_PREFLIGHT==='1'){
 const live=await poolState(provider,pool);
 const available=await wallet.getUtxos();
 const collateral=available.find(u=>u.output.amount.length===1&&qty(u,'lovelace')===5000000n);
 check(collateral,'Executor needs a separate 5 tADA output at '+executor);
 check(available.some(u=>u!==collateral&&qty(u,'lovelace')>=2000000n),'Fund a separate operating output at '+executor);
 const ticket=pool.startsWith('v2-')?25000000n:13000000n;
 check(live.ada>=10000000n+ticket,'No grants available');
 console.log('PASS Preprod · collateral and pool · '+String((live.ada-10000000n)/ticket)+' grants');
}
if(!existsSync(journal))atomic(journal,empty(pool,executor));
const initial=readPrivate(journal);
const service=createService({pool,executor,initial,save:s=>atomic(journal,s),recipient,max,rate,
 readCount:async key=>(await poolState(provider,pool)).entries.filter(k=>k===key).length,
 build:async (target,slot)=>{
  await preprod();const entries=await wallet.getUtxos();
  const collateral=entries.find(u=>u.output.amount.length===1&&qty(u,'lovelace')===5_000_000n);
  check(collateral,'Executor needs separate 5 tADA collateral');
  const payer=new Proxy(wallet,{get(w,p){if(p==='getCollateral')return async()=>[collateral];if(p==='getUtxos')return async()=>entries;const v=Reflect.get(w,p,w);return typeof v==='function'?v.bind(w):v;}});
  const tx=await community(provider,payer,pool,undefined,target,'preprod',slot);const fee=BigInt(tx.fee);
  check(feeAllowed(fee),'Fee exceeds 1 tADA');
  return {hash:tx.txHash,fee,sign:()=>tx.sign({partial:false}),submit:()=>tx.submit()};
 },observe:async r=>{
  await preprod();const info=await provider.get('txs/'+r.hash);
  if(info?.hash!==r.hash)return 'pending';if(info.valid_contract===false)return 'failed';
  if(info.valid_contract!==true)return 'pending';
  const outputs=await provider.fetchUTxOs(r.hash);
  return hasGrant(outputs,r.address,pool.startsWith('v2-'))&&outputs.some(u=>qty(u,identity.unit)===1n)?'confirmed':'pending';
 }});
// Only loopback. To expose it, use an HTTPS reverse proxy with request rate limits.
const server=createServer(async(req,res)=>{
 const cors=req.headers.origin===origin;const reply=(status,body)=>{if(res.destroyed||res.writableEnded)return;res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff',...(cors?{'access-control-allow-origin':origin,'vary':'Origin','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type'}:{})});res.end(JSON.stringify(body));};
 if(!cors)return reply(403,{error:'Origin not allowed'});
 if(req.url==='/operator'&&req.method==='POST')return reply(200,{pool,executor,network:'Preprod'});
 if(!['/claim','/status'].includes(req.url??''))return reply(404,{error:'Not found'});
 if(req.method==='OPTIONS')return reply(204,{});
 if(req.method!=='POST'||req.headers['content-type']?.split(';')[0]!=='application/json')return reply(415,{error:'JSON POST required'});
 try{
  const chunks=[];let n=0;for await(const chunk of req){n+=chunk.length;if(n>2048){reply(413,{error:'Request too large'});return;}chunks.push(chunk);}
  const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  check(body&&typeof body==='object'&&!Array.isArray(body),'Invalid request');
  const result=req.url==='/status'?await service.status(body):await service.claim(body,req.socket.remoteAddress??'unknown');
  reply(200,result);
 }catch(e){const known=['Wrong pool','Invalid recipient','Key address required','Preprod address required','Invalid grant slot','Wrong grant slot','Ledger quota changed','Relay busy or unresolved transaction','Relay budget exhausted','Rate limit','Executor needs separate 5 tADA collateral','Fee exceeds 1 tADA','Quota · 2/2','Empty pool','Pool unavailable'];
  const message=known.includes(e?.message)?e.message:'Relay unavailable; check pool and executor';reply(409,{error:message});}
});
server.requestTimeout=15000;server.headersTimeout=10000;server.keepAliveTimeout=3000;server.maxConnections=32;
server.listen(5175,'127.0.0.1',()=>console.log(JSON.stringify({network:'Preprod',executor,pool,policy:identity.policyId,origin,max,rate,listen:'http://localhost:5175'},null,2)));
const ticker=setInterval(()=>void service.reconcile(),8000);ticker.unref();
