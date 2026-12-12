// Dedicated, local-only Preprod demonstration actors. Never import this into the browser.
import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync, renameSync, statSync, openSync, closeSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BlockfrostProvider, MeshWallet, TxBuilder, mint, output, guard, deserializeAddress, resolveNativeScriptHash, serializeAddressObj, pubKeyAddress } from '@meshsdk/core';
import { MerchantProtocol, launchPaymentSettings } from '../../dist/merchant/protocol.js';
import { assetUnit, invariant } from '../../dist/merchant/abi.js';
import { chainTime } from '../../dist/settings.js';
import { nextAction, choose, advance, roles } from './flow.mjs';
import {plan,allowFee} from './policy.mjs';
import {seal,unseal} from './vault.mjs';
const keyFile=fileURLToPath(new URL('../../.role-demo.local',import.meta.url));
const stateFile=fileURLToPath(new URL('../../.role-demo-state.local',import.meta.url));
const lockFile=stateFile+'.lock';
const encode=v=>JSON.stringify(v,(_,x)=>typeof x==='bigint'?{$int:String(x)}:x,2);
const decode=s=>JSON.parse(s,(_,x)=>x&&typeof x==='object'&&Object.keys(x).length===1&&typeof x.$int==='string'?BigInt(x.$int):x);
const write=(p,v)=>{const tmp=p+'.tmp';writeFileSync(tmp,encode(v)+'\n',{mode:0o600,flag:'w'});renameSync(tmp,p);};
const publicJson=v=>JSON.stringify(v,(_,x)=>typeof x==='bigint'?String(x):x);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const network='preprod';
const qty=(u,id)=>BigInt(u.output.amount.find(x=>x.unit===id)?.quantity??'0');
const key=(process.env.DEMETER_API_KEY??'').trim();
import {PreprodKoios} from '../../dist/merchant/preprod.js';
invariant(!key||/^[A-Za-z0-9_-]+$/.test(key),'Configure DEMETER_API_KEY in frontend/.env.local');
process.on('uncaughtException',()=>{console.error('Demo startup stopped; verify Preprod provider, configuration and local lock.');process.exit(1);});
const provider=key?new BlockfrostProvider(`https://${key}.cardano-preprod.blockfrost-m1.dmtr.host/api/v0`):new PreprodKoios();
const command=process.argv[2];invariant(['init','serve','prepare','reconcile','inspect','sweep'].includes(command),'Use init, prepare, serve, inspect, sweep or reconcile');
// An exclusive lock protects the local shared state and prevents parallel writers.
let fd;try{fd=openSync(lockFile,'wx',0o600);writeFileSync(fd,String(process.pid));}catch{throw new Error('Demo locked: another runner may be active; inspect the lock PID before removing it');}
const unlock=()=>{try{closeSync(fd);unlinkSync(lockFile);}catch{}};
process.on('exit',unlock);process.on('SIGINT',()=>process.exit(130));process.on('SIGTERM',()=>process.exit(143));
const password=process.env.DEMO_WALLET_PASSWORD??'';delete process.env.DEMO_WALLET_PASSWORD;invariant(password.length>=12,'Provide a demo vault passphrase of at least 12 characters');
if(!existsSync(keyFile)){
 invariant(command==='init','Run init first');invariant(!existsSync(stateFile),'Existing journal without keys; stop');
 const keys=Object.fromEntries(roles.map(role=>{const raw=MeshWallet.brew();return [role,Array.isArray(raw)?raw:String(raw).split(' ')];}));
 writeFileSync(keyFile,encode(seal(keys,password))+'\n',{mode:0o600,flag:'wx'});
}
invariant((statSync(keyFile).mode&0o077)===0,'Demo key file must be private (chmod 600)');
const words=unseal(decode(readFileSync(keyFile,'utf8')),password);const actors={};
for(const role of roles){const wallet=new MeshWallet({networkId:0,fetcher:provider,submitter:provider,key:{type:'mnemonic',words:words[role]}});await wallet.init();const address=await wallet.getChangeAddress();const keyHash=deserializeAddress(address).pubKeyHash;invariant(keyHash?.length===56,'Invalid actor key');actors[role]={wallet,address,key:keyHash};}
invariant(new Set(roles.map(r=>actors[r].key)).size===3,'Actors must be distinct');
const addresses=Object.fromEntries(roles.map(r=>[r,actors[r].address]));
const funding=roles.flatMap(r=>(r==='merchant'?[30,15,5]:[10,5,5]).map(ada=>({role:r,address:actors[r].address,ada})));
if(command==='init'){console.log(JSON.stringify({network,addresses,funding},null,2));process.exit(0);}
const genesis=await provider.get('genesis');invariant(Number(genesis.network_magic)===1,'Preprod only');
let state=existsSync(stateFile)?decode(readFileSync(stateFile,'utf8')):{network,addresses,step:0,runs:0,history:[]};
invariant(state.network===network&&roles.every(r=>state.addresses[r]===addresses[r]),'Actor journal mismatch');
function save(next){write(stateFile,next);state=next;}
let working=false;let message='';let fault='';
const err=e=>{const raw=typeof e?.message==='string'?e.message:typeof e==='string'?e:'Provider or wallet error';return (key?raw.replaceAll(key,'[redacted]'):raw).replace(/https?:\/\/[^\s"']+/g,'[endpoint]').slice(0,250);};
function snapshot(){return {network,addresses,funding,ready:!!state.settings&&!!state.asset&&!!state.account,role:state.role??null,step:state.step,runs:state.runs,history:state.history,pending:state.pending?.txId??null,working,message,fault,next:nextAction(state),phase:state.phase??null,gross:state.intent?.terms.gross??10000n,fee:state.intent?state.intent.terms.gross*state.intent.terms.feeBps/10000n:100n,merchantId:state.account?.marker??null,paymentId:state.intent?.terms.marker??null};}
const exact=async(address,unit,n,txId)=>{const xs=(await provider.fetchAddressUTxOs(address,unit)).filter(x=>qty(x,unit)===n&&(!txId||x.input.txHash===txId));invariant(xs.length===1,'Expected one live matching output');return xs[0];};
async function seed(actor){const reserved=new Set((await actor.wallet.getCollateral()).map(u=>`${u.input.txHash}#${u.input.outputIndex}`));const u=(await actor.wallet.getUtxos()).find(x=>x.output.amount.length===1&&qty(x,'lovelace')>=10_000_000n&&!reserved.has(`${x.input.txHash}#${x.input.outputIndex}`));invariant(u,'Need funded non-collateral ADA-only seed');return u;}
async function reconcile(){const p=state.pending;if(!p)return;message=`Checking ${p.action}`;for(let i=0;i<25;i++){let detail,outputs;try{detail=await provider.get(`txs/${p.txId}`);outputs=await provider.fetchUTxOs(p.txId);}catch{await sleep(4000);continue;}if(detail?.valid_contract===false)throw new Error('Ledger reports failed script execution; pending retained');if(detail?.valid_contract===true&&detail?.hash===p.txId&&outputs.length){for(const x of p.expected){if(x.absent){invariant(outputs.every(u=>qty(u,x.unit)===0n),'Terminal marker survived');continue;}const matches=outputs.filter(u=>u.output.address===x.address&&qty(u,x.unit)===BigInt(x.quantity)&&(x.unit!=='lovelace'||u.output.amount.length===1));invariant(matches.length===1,'Confirmed transaction output postcondition failed');}save(p.next);message=`Confirmed ${p.action}`;return;}await sleep(4000);}throw new Error('Inclusion unknown; use Reconcile, never repeat the transaction');}
async function send(b,action,changes,expected=[]){invariant(!state.pending,'Reconcile pending first');const fee=BigInt(b.fee);allowFee(state.history,fee);message=`Signing ${action} with demo actor`;await b.sign({partial:false});const next={...state,...changes,history:[...state.history,{action,role:state.role??'setup',round:state.runs,txId:b.txHash,feeLovelace:String(fee),unsignedBytes:b.tx.length/2}]};delete next.pending;save({...state,pending:{action,txId:b.txHash,next,expected}});message=`Submitting ${action}`;await b.submit();await reconcile();}
const merchant=actors.merchant,customer=actors.customer,relayer=actors.relayer;
const protocol=actor=>new MerchantProtocol({network,provider,wallet:actor.wallet,settings:state.settings});
const anchor=async p=>({datum:state.account,utxo:await exact(p.scripts.merchantAddress,p.scripts.merchantPolicy+state.account.marker,1n)});
const settings=()=>exact(state.settings.address,state.settings.policyId+state.settings.tokenName,1n);
const intent=async p=>({datum:state.intent,utxo:await exact(p.scripts.paymentAddress,p.scripts.paymentPolicy+state.intent.terms.marker,1n)});
async function before(expiry){const now=await chainTime(provider),until=Math.min(now+180000,Number(expiry));invariant(until>now+60000,'Invoice too close to expiry; operator must reconcile or refund using protocol API');return {from:Math.max(0,now-2000),until};}
const pay=key=>serializeAddressObj(pubKeyAddress(key),0);
const expectation=(address,unit,quantity)=>({address,unit,quantity:String(quantity)});
async function perform(action){message=`Building ${action}`;
 if(action==='settings'){const s=await launchPaymentSettings({provider,network,wallet:merchant.wallet,fee:{paused:false,rate:100n,key:merchant.key}});await send(s.built,action,{settings:s.ref},[expectation(s.ref.address,s.ref.policyId+s.ref.tokenName,1n)]);return;}
 if(action==='test-asset'){const native={type:'sig',keyHash:merchant.key};const asset={policy:resolveNativeScriptHash(native),name:'4d532d44454d4f'};const b=await new TxBuilder({network,provider}).build([mint.native({script:native,assets:{[asset.name]:40000n}}),guard.pubKey({keyHash:merchant.key}),output({address:customer.address,value:{lovelace:5_000_000n,[assetUnit(asset)]:40000n}})],{payer:merchant.wallet});await send(b,action,{asset},[expectation(customer.address,assetUnit(asset),40000n)]);return;}
 const p=protocol(merchant);
 if(action==='merchant'){const c=await p.createAccount(await seed(merchant),state.asset,{members:[merchant.key],threshold:1},[merchant.key],5_000_000n);await send(c.built,action,{account:c.datum},[expectation(p.scripts.merchantAddress,p.scripts.merchantPolicy+c.datum.marker,1n)]);return;}
 const advanced=advance(state,action);
 if(action==='issue'){const expiry=BigInt(await chainTime(provider))+1800000n;const c=await p.issue(await seed(merchant),await anchor(p),await settings(),{gross:10000n,expiresAt:expiry,reserveKey:merchant.key,reserveAda:6_000_000n},[merchant.key],await before(expiry));await send(c.built,action,{step:advanced.step,intent:c.datum,phase:'open'},[expectation(p.scripts.paymentAddress,p.scripts.paymentPolicy+c.datum.terms.marker,1n)]);return;}
 if(action==='fund'){const c=protocol(customer),i=await intent(c);const f=await c.fund(i,await settings(),customer.key,await before(i.datum.terms.expiresAt));await send(f.built,action,{step:advanced.step,intent:f.datum,phase:'funded'},[expectation(c.scripts.paymentAddress,assetUnit(state.asset),10000n)]);return;}
 if(action==='settle'){const r=protocol(relayer),i=await intent(r);const b=await r.settle(i,await anchor(r),await before(i.datum.terms.expiresAt));const net=i.datum.terms.gross-i.datum.terms.gross*i.datum.terms.feeBps/10000n;await send(b,action,{step:advanced.step,phase:'settled',lot:{marker:state.account.marker,asset:state.asset},lotTx:b.txHash,lotAmount:net},[expectation(r.scripts.treasuryAddress,assetUnit(state.asset),net),...(i.datum.terms.feeBps>0n?[expectation(pay(i.datum.terms.feeKey),assetUnit(state.asset),i.datum.terms.gross-net)]:[]),expectation(pay(i.datum.terms.reserveKey),'lovelace',i.datum.terms.reserveAda),{absent:true,unit:r.scripts.paymentPolicy+i.datum.terms.marker}]);return;}
 if(action==='withdraw'){const u=await exact(p.scripts.treasuryAddress,assetUnit(state.asset),state.lotAmount,state.lotTx);const b=await p.withdraw(await anchor(p),[{datum:state.lot,utxo:u}],[merchant.key],merchant.key);await send(b,action,{step:advanced.step,lot:undefined,lotTx:undefined},[expectation(pay(merchant.key),assetUnit(state.asset),state.lotAmount)]);return;}
 throw new Error('Unknown action');
}
async function prepare(){invariant(!state.pending,'Reconcile pending first');if(!state.settings){for(const role of roles){const xs=await actors[role].wallet.getUtxos();const pure=xs.filter(u=>u.output.amount.length===1&&qty(u,'lovelace')>=5_000_000n);invariant(pure.length>=2&&pure.reduce((a,u)=>a+qty(u,'lovelace'),0n)>=BigInt(role==='merchant'?40:15)*1_000_000n,`Fund ${role} with separate ADA-only outputs first`);}}while(nextAction(state).kind==='prepare')await perform(nextAction(state).action);}
async function drive(){while(nextAction(state).kind==='auto')await perform(nextAction(state).action);}
async function execute(cmd,role){if(cmd==='prepare'){await prepare();return;}if(cmd==='reconcile'){await reconcile();return;}invariant(!state.pending,'Reconcile pending first');if(cmd==='start'){save(choose(state,role));await drive();return;}if(cmd==='continue'){const n=nextAction(state);invariant(n.kind==='human','No user action available');await perform(n.action);await drive();return;}if(cmd==='resume'){await drive();return;}throw new Error('Unknown command');}
async function job(cmd,role){working=true;fault='';try{await execute(cmd,role);}catch(e){fault=err(e);console.error('DEMO_STOP',fault);}finally{working=false;message='';}}
if(command==='inspect'||command==='sweep'){
  const now=await chainTime(provider);
  const action=plan(state,now);
  console.log(publicJson({network,action,now,pending:state.pending?.txId??null}));
  if(command==='sweep'&&['settle','cancel','refund'].includes(action)){
    const r=protocol(relayer),i=await intent(r),t=i.datum.terms;
    invariant(t.merchant===state.account.marker&&assetUnit(t.asset)===assetUnit(state.asset)
      &&t.reserveKey===merchant.key&&t.feeKey===merchant.key&&t.reserveAda===6000000n
      &&(i.datum.customer===null||i.datum.customer===customer.key),'Unexpected demo parties');
    if(action==='settle')await perform('settle');
    else{
      const window={from:Number(t.expiresAt),until:now+180000};
      const built=action==='cancel'?await r.cancel(i,window):await r.refund(i,window);
      const expected=[expectation(pay(t.reserveKey),'lovelace',t.reserveAda),
        {absent:true,unit:r.scripts.paymentPolicy+t.marker}];
      if(action==='refund')expected.push(expectation(pay(customer.key),assetUnit(t.asset),t.gross));
      await send(built,action,{step:4,phase:action==='refund'?'refunded':'cancelled'},expected);
    }
    console.log(publicJson({step:state.step,txId:state.history.at(-1)?.txId,phase:state.phase}));
  }
  process.exit(0);
}
if(command==='prepare'||command==='reconcile'){await job(command);console.log(publicJson(snapshot()));process.exit(fault?1:0);}
const server=createServer(async(req,res)=>{const reply=(n,value)=>{res.writeHead(n,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(publicJson(value));};try{if(req.method==='GET'&&req.url==='/status'){reply(200,snapshot());return;}if(req.method!=='POST'||req.url!=='/command'){reply(404,{error:'Not found'});return;}if(!['http://127.0.0.1:5173','http://localhost:5173'].includes(req.headers.origin)||!req.headers['content-type']?.startsWith('application/json')){reply(403,{error:'Local application only'});return;}let body='';for await(const c of req){body+=c;if(body.length>512){reply(413,{error:'Request too large'});return;}}const data=JSON.parse(body);if(working){reply(409,{error:'A demo operation is running'});return;}if(!['start','continue','reconcile','resume','prepare'].includes(data.command)){reply(400,{error:'Unsupported command'});return;}if(data.command==='start'&&(!roles.includes(data.role)||!['choose','complete'].includes(nextAction(state).kind)||state.runs>=3)){reply(409,{error:'Finish or reconcile the current journey; maximum three rounds'});return;}void job(data.command,data.role);reply(202,snapshot());}catch(e){reply(400,{error:err(e)});}});
server.listen(5174,'127.0.0.1',()=>console.log('Role demo ready on loopback :5174'));
