import {grantNetwork} from '../access/grant-network.mjs';
const grantEndpoint=import.meta.env.VITE_GRANT_OGMIOS?.trim();
import {icTransport} from '../access/grant-ic.mjs';
const canister=import.meta.env.VITE_GRANT_CANISTER?.trim();
if(canister&&grantEndpoint)throw Error('Select only one grant transport');
const grantNode=canister?icTransport(canister):grantEndpoint?grantNetwork(grantEndpoint):undefined;
function grantKey(address:string){return 'ms:ogmios-grant:'+address}
export async function verifyGrant(address:string,hash:string){
 if(!grantNode)return included(hash);
 const key=grantKey(address);
 if(localStorage.getItem(key)!==hash||!await grantNode.received(address,hash))return false;
 if(localStorage.getItem(key)===hash)localStorage.removeItem(key);
 return true;
}
import {pollDelay} from './receipt.mjs';
import {termsData} from '../../../../src/merchant/abi.js';
import {serializeData} from '@meshsdk/core';
import {cst} from '@meshsdk/core';
import {summary} from '../deployment/panel.mjs';
import {activeSlot,bindOwner,newSlot,selectSlot,slots,syncSlot,unchanged} from '../deployment/journal';
import {currentUser,currentBalance} from '../access/access';
import {decodeAccount,decodeIntent} from '../deployment/recovery';
import {requestId} from '../../../../src/merchant/request.js';
import {selected,customerKey} from '../welcome/customers';
import {permitted,split} from '../welcome/avatar.mjs';
import {phrase as tr} from '../../shared/i18n/phrases';
import {social} from '../access/access';
import {payer} from '../access/payer.mjs';
import {openTestWallet} from '../../shared/network.mjs';
import {readWallet,accountChanged,type WalletSession} from '../../shared/wallet-session';
import {recoverWorkspace,verifySettings} from '../deployment/recovery';
import {journal,current,save,type Entry,type Manifest} from '../deployment/journal';
import {renderView,element,field,showView,reviewTransaction,status as uiStatus} from '../../app/view';
import {note,safeError} from '../../shared/diagnostics';
import {t} from '../../shared/i18n';
import { BlockfrostProvider, BrowserWallet, TxBuilder, deserializeAddress, mint, output, guard, resolveNativeScriptHash, type BuiltTx, type UTxO } from '@meshsdk/core';
import { MerchantProtocol, launchPaymentSettings, deriveScripts, type State, type Window } from '../../../../src/merchant/protocol.js';
import { type Account, type Asset, type Intent, type Lot, assetUnit, invariant } from '../../../../src/merchant/abi.js';
import { type SettingsRef } from '../../../../src/contract.js';
import { chainTime, type SettingsDeployment } from '../../../../src/settings.js';

import {readGrants,currentToken} from '../access/grant-read.mjs';
import {PreprodKoios} from '../../../../src/merchant/preprod.js';
let provider:BlockfrostProvider|PreprodKoios;
let providerIdentity='',lastToken='';
window.addEventListener('merchant-logout',()=>{lastToken='';providerIdentity='';});
let session:WalletSession|undefined;
function initProvider(){
  const mode=(element('provider-mode') as HTMLSelectElement).value;
  const key=field('provider-key');
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  if(mode==='koios'){
    const proxy=local&&import.meta.env.VITE_LOCAL_KOIOS==='1';
    const token=proxy?'':currentToken();
    if(providerIdentity!=='koios'||lastToken!==token){
      provider=new PreprodKoios(proxy?location.origin:undefined,token);
      lastToken=token;providerIdentity='koios';
    }
    return;
  }
  let endpoint:string;
  if(mode==='local'){invariant(local,'Local proxy is not available on static hosting');endpoint=new URL('/api/blockfrost/api/v0',location.origin).href;}
  else if(mode==='public'){const configured=import.meta.env.VITE_PUBLIC_PREPROD_ENDPOINT?.trim();invariant(configured,'Public provider not configured');const u=configured==="/api/blockfrost/api/v0"?new URL(configured,location.origin):new URL(configured);invariant(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash,'Invalid public endpoint');endpoint=u.href;}
  else if(mode==='demeter'){invariant(/^[A-Za-z0-9_-]+$/.test(key),'Enter a Demeter Preprod port key');endpoint=`https://${key}.cardano-preprod.blockfrost-m1.dmtr.host/api/v0`;}
  else {invariant(/^preprod[A-Za-z0-9]+$/.test(key),'Enter a Blockfrost Preprod project ID');endpoint=key;}
  if(providerIdentity!==endpoint){provider=new BlockfrostProvider(endpoint);providerIdentity=endpoint;}
}
const network='preprod' as const;
let wallet:WalletSession['wallet']|undefined;
type Social=NonNullable<ReturnType<typeof social>>;
let principal:Social|undefined;
async function readSocial(k:Social):Promise<WalletSession>{
  const utxos=await provider.fetchAddressUTxOs(k.address);
  invariant(utxos.every(u=>u.output.address===k.address),'Fund the Google account on Preprod first');
  const collateral=utxos.filter(u=>u.output.amount.length===1&&qty(u,'lovelace')===5000000n).slice(0,1);
  const wallet=payer(k,utxos.filter(u=>!collateral.includes(u)),collateral,()=>social()===k&&principal===k);
  return {wallet,key:k.hash,keys:new Set([k.hash]),address:k.address,utxos,collateral,reward:''};
}
window.addEventListener('merchant-logout',()=>{clearWallet();render()});

let connectedKey='';
let connectedAddress='';
let busy=false;
const status=(s:string)=>{uiStatus(s.replace(/\b[0-9a-f]{64}\b/g,h=>h.slice(0,12)+'…'+h.slice(-6)));note('info',s);};
const display=(v:unknown)=>JSON.stringify(v,(_,x)=>typeof x==='bigint'?x.toString():x,2);
const sleep=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
let observedTime:number|undefined;
function hasAccount(){return !!connectedKey&&connectedAddress===currentUser()?.address&&(!principal||social()===principal)}
function render(){drawBooks();const c=current().customerAddress;renderView({connected:hasAccount(),key:connectedKey,busy,chainTime:observedTime,address:connectedAddress,balance:hasAccount()?currentBalance():undefined,customerKey:c?deserializeAddress(c).pubKeyHash:undefined});}
window.addEventListener('merchant-balance-display',()=>{
  if(hasAccount()&&!busy)render();
});
function clearWallet(){observedTime=undefined;principal=undefined;session=undefined;wallet=undefined;connectedAddress='';connectedKey='';element('wallet').textContent='';}
function adopt(s:WalletSession){session=s;wallet=s.wallet;connectedKey=s.key;connectedAddress=s.address;element('wallet').textContent=display({address:s.address,paymentKeyHash:s.key,tAdaLovelace:s.utxos.reduce((n,u)=>n+qty(u,'lovelace'),0n),utxos:s.utxos.length,collateral:s.collateral.length});}
function preferredKeys(){const m=current();return [m.merchantKey,m.customerAddress?deserializeAddress(m.customerAddress).pubKeyHash:undefined].filter((k):k is string=>!!k);}
async function preprod(){
  const genesis=await provider.get('genesis');
  invariant(Number(genesis?.network_magic)===1,'Provider must expose Preprod genesis (network magic 1)');
}
async function verifyWalletNetwork(fresh:WalletSession){const sample=fresh.utxos[0];invariant(sample,'Wallet has no UTxOs');const xs=await provider.fetchAddressUTxOs(sample.output.address);invariant(xs.some(x=>x.input.txHash===sample.input.txHash&&x.input.outputIndex===sample.input.outputIndex),'No matching wallet UTxO on Preprod');}
async function connected(){
  invariant(hasAccount(),'Connect your Preprod account first');
  const owner=currentUser()!;
  initProvider();await preprod();
  note('info','Refreshing authorized wallet session');
  unchanged();
  invariant(currentUser()===owner&&hasAccount(),'Account changed');
  const fresh=principal?await readSocial(principal):await readWallet([connectedKey,...preferredKeys()],session,owner.id);
  invariant(fresh.key===connectedKey&&fresh.address===owner.address,'Wallet account changed; reconnect');
  await verifyWalletNetwork(fresh);
  if(principal)invariant(social()===principal&&fresh.address===connectedAddress,'Session expired');
  const time=await chainTime(provider);
  invariant(currentUser()===owner&&hasAccount(),'Account changed');
  adopt(fresh);observedTime=time;
  note('info',`Wallet session verified: ${connectedKey}`);
  return fresh.wallet;
}
function onlyMerchant(){invariant(connectedKey===current().merchantKey,'Connect the merchant wallet');}
function protocol(w:WalletSession['wallet']){const settings=current().settings;invariant(settings,'Launch Settings first');return new MerchantProtocol({provider,network,wallet:w,settings});}
const qty=(u:UTxO,unit:string)=>BigInt(u.output.amount.find(x=>x.unit===unit)?.quantity??'0');
async function seed(w:WalletSession['wallet'],minimum=1_000_000n){
  const collateral=await w.getCollateral();
  const reserved=new Set(collateral.map(x=>`${x.input.txHash}#${x.input.outputIndex}`));
  const utxos=await w.getUtxos();
  const u=utxos.find(x=>x.output.amount.length===1&&qty(x,'lovelace')>=minimum&&!reserved.has(`${x.input.txHash}#${x.input.outputIndex}`));
  invariant(u,'Need a non-collateral ADA-only seed UTxO; the builder checks total funds');return u;
}
async function exact(address:string,unit:string,quantity:bigint,txId?:string){
  const xs=(await provider.fetchAddressUTxOs(address,unit)).filter(x=>qty(x,unit)===quantity&&(!txId||x.input.txHash===txId));
  invariant(xs.length===1,'Expected one live matching UTxO; refresh after indexer catches up');return xs[0]!;
}
async function anchor(p:MerchantProtocol):Promise<State<Account>>{const datum=current().account;invariant(datum,'No merchant account');return {datum,utxo:await exact(p.scripts.merchantAddress,p.scripts.merchantPolicy+datum.marker,1n)};}
async function settingsUtxo(){const s=current().settings;invariant(s,'No settings');return exact(s.address,s.policyId+s.tokenName,1n);}
async function intent(p:MerchantProtocol):Promise<State<Intent>>{const datum=current().intent;invariant(datum,'No payment intent');return {datum,utxo:await exact(p.scripts.paymentAddress,p.scripts.paymentPolicy+datum.terms.marker,1n)};}
async function before(expiry:bigint):Promise<Window>{const now=await chainTime(provider);const until=Math.min(now+180000,Number(expiry));invariant(until>now+60000,'Too close to expiry for public testnet');return {from:Math.max(0,now-2000),until};}
async function after(expiry:bigint):Promise<Window>{const now=await chainTime(provider);invariant(BigInt(now)>=expiry,'Expiry not reached on chain');return {from:Number(expiry),until:now+180000};}
async function reconcile(attempts=30){
  initProvider();await preprod();
  const pending=journal.pending;invariant(pending,'No pending transaction');
  status(`${t('reconciling')} ${pending.txId}`);
  for(let i=0;i<attempts;i++){
    try{
      const details=await provider.get('txs/'+pending.txId);
      if(details?.valid_contract===false){note('error','Ledger reports invalid contract execution; pending retained.');throw new Error('Ledger reports invalid contract execution');}
      const utxos=await provider.fetchUTxOs(pending.txId);
      if(journal.pending!==pending||syncSlot()){render();return}
      if(details?.valid_contract===true && details?.hash===pending.txId && utxos.length>0){save({confirmed:pending.next});
        window.dispatchEvent(new Event('merchant-funds-updated'));
        if(principal&&social()===principal){
          const k=principal;
          try{const updated=await readSocial(k);if(social()===k&&principal===k)adopt(updated)}catch{note('warning','Balance pending')}
        }
        status(`${t('included')}: ${pending.txId}`);render();return;}
    }catch(e){note('warning',`Indexer attempt ${i+1}: ${safeError(e)}`);if(safeError(e).includes('invalid contract execution'))throw e;}
    if(i+1<attempts)await sleep(4000);
  }
  if(attempts>1)status(t('unknown'));
}
function purpose(action:string,changes:Partial<Manifest>){
 const m=current(),amount=(changes.intent??m.intent)?.terms.gross;
 const auto=m.avatar!==undefined;
 const labels:Record<string,string>={
  'test-asset':'40 000 MS-TEST + 5 tADA → '+changes.customerAddress,
  merchant:tr('Crear tu comercio · 5 tADA en la cuenta','Create your store · 5 tADA in the account'),
  issue:tr('Cobrar ','Request ')+amount+' MS-TEST · 6 tADA '+tr('de reserva','reserve')+
    (auto?tr(' · Tu cliente de prueba pagará automáticamente esta factura desde su cuenta local.',' · Your test buyer will automatically pay this invoice from its local account.'):''),
  fund:tr('Pagar ','Pay ')+amount+' MS-TEST · '+m.intent?.terms.merchant,
  'demo-fund':tr('Pagar desde el cliente de prueba · ','Pay from the test buyer · ')+amount+' MS-TEST',
  settle:tr('Liquidar ','Settle ')+changes.lotAmount+' MS-TEST',
  withdraw:tr('Retirar ','Withdraw ')+m.lotAmount+' MS-TEST → '+connectedAddress
 };
 return labels[action]??action;
}
async function send(b:BuiltTx,action:string,changes:Partial<Manifest>,demo?:{signer:WalletSession['wallet'],automatic:boolean},reviewLabel?:string){
  const signing=demo?.signer??wallet;
  const initial=current();
  invariant(signing,'Session expired');
  invariant(!journal.pending,'Reconcile pending transaction first');
  invariant(BigInt(b.fee)>0n&&BigInt(b.fee)<=2000000n,'Preprod wallet fee limit exceeded');
  const entry:Entry={action,txId:b.txHash,feeLovelace:String(b.fee),unsignedBytes:b.tx.length/2};
  const summary=display({action,txId:b.txHash,feeLovelace:entry.feeLovelace,outputs:b.outputs,collateral:b.collateral});
  note('info',`Built ${action}: ${b.txHash}; fee ${b.fee} lovelace; unsigned bytes ${entry.unsignedBytes}`);
  if(!demo?.automatic){
   const info=element('review-purpose');
   info.hidden=false;info.textContent=reviewLabel??purpose(action,changes);
   try{if(!await reviewTransaction(summary)){status(t('reviewCancelled'));return false}}
   finally{info.hidden=true}
  }
  unchanged();invariant(current()===initial&&!journal.pending,'Workspace changed');
  status(signing.approve?t('signing'):tr('Revisa la ventana de tu wallet y aprueba la firma.','Check your wallet window to approve.'));
  const signingKey=activeSlot()+'.signing';
  sessionStorage.setItem(signingKey,b.txHash);
  try{signing.approve?.(b.txHash);await b.sign({partial:false})}
  finally{sessionStorage.removeItem(signingKey)}
  unchanged();
  const next:Manifest={...current(),...changes,history:[...current().history,entry]};
  save({confirmed:current(),pending:{next,txId:b.txHash}});render();
  status(`${t('submitting')} ${b.txHash}`);
  await b.submit();await reconcile(6);if(!journal.pending){if(action==='merchant'&&document.body.dataset.view==='setup')showView('checkout');if(action==='settle'&&document.body.dataset.view==='checkout')showView('treasury');try{observedTime=await chainTime(provider);}catch(e){note('warning',safeError(e));}}
  return !journal.pending;
}
const actions:Record<string,()=>Promise<void>|void>={};
function run(id:string,f:()=>Promise<void>|void){actions[id]=f;}
export async function dispatch(id:string){
  if(busy||!actions[id])return;if(journal.pending&&!['connect','social','disconnect','reconcile','export','check-chain'].includes(id)){note('warning',t('pendingNext'));return;}busy=true;render();uiStatus(t('busy'));note('info',`Action: ${id}`);
  try{await actions[id]();}catch(e){let message=safeError(e);note('error',message);
  if(journal.pending&&/ledger refused/i.test(message)){
   sessionStorage.setItem('ms:pause:'+journal.pending.txId,'1');
   message=paused(journal.pending.txId);
  }else if(/declined|user cancel/i.test(message))message=tr('La wallet rechazó la firma. Abre la extensión, revisa la cuenta y las ventanas pendientes. No se reintentará.','Wallet declined. Open the extension and check the selected account and pending windows. No automatic retry.');
  if(/collateral/i.test(message))message=tr('Necesitas una salida separada de ADA. Usa Preparar 5 tADA y espera la confirmación.','Set aside an ADA output with Prepare 5 tADA and wait for confirmation.');if(accountChanged(e)){clearWallet();uiStatus(t('accountChanged'),true);}else uiStatus(`${t('rejected')} ${message}`,true);}finally{busy=false;render();}
}
// Opening a local book neither authorizes a payment nor certifies chain state.
function openBook(google:boolean){
  const user=currentUser();
  invariant(user&&google===(user.id==='google'),'Select your account first');
  const k=google?social():undefined;
  invariant(!google||(k&&k.address===user.address),'Sign in with Google first');
  const key=deserializeAddress(user.address).pubKeyHash;
  invariant(user.address.startsWith('addr_test1')&&key&&(!k||key===k.hash),'Invalid account');
  clearWallet();
  bindOwner(key);
  principal=k;connectedKey=key;connectedAddress=user.address;
  element('wallet').textContent=display({address:user.address,paymentKeyHash:key});
  note('info',google?'Google · local account':'CIP-30 · local account');
  if(!journal.pending)element('statusbar').hidden=true;
}
run('social',()=>openBook(true));
run('connect',()=>openBook(false));
run('disconnect',()=>{clearWallet();element('statusbar').hidden=!journal.pending;note('info','Wallet session disconnected locally');});
const recoveryRef=():SettingsRef=>({policyId:field('recover-policy'),address:field('recover-address'),tokenName:'73657474696e6773'});
run('use-deployment',async()=>{await connected();invariant(!current().settings,'Existing workspace');const settings=recoveryRef();await verifySettings(provider,settings);save({confirmed:{...current(),settings,merchantKey:connectedKey}});element('statusbar').hidden=true;});
run('refresh-payment',async()=>{
  const m=current(),prior=m.intent;
  invariant(m.account&&m.settings&&prior&&!journal.pending,'No live invoice');
  initProvider();await preprod();
  const fresh=await recoverWorkspace(provider,m.settings,m.account.marker,prior.terms.marker,false);
  invariant(fresh.intent&&serializeData(termsData(fresh.intent.terms))===serializeData(termsData(prior.terms)),'Terms mismatch');
  invariant(!prior.customer||prior.customer===fresh.intent.customer,'Stale or conflicting payment state');
  invariant(fresh.merchantKey===m.merchantKey,'Merchant key changed');
  observedTime=await chainTime(provider);
  save({confirmed:{...m,account:fresh.account,intent:fresh.intent,phase:fresh.phase}});
  if(!watching)status(tr('Estado actualizado','Status updated'));
});
run('recover',async()=>{initProvider();await preprod();invariant(!journal.pending,'Reconcile pending transaction first');invariant(!current().settings&&!current().history.length&&!current().account&&!current().lot&&!current().intent,'Existing workspace: refusing to replace an active account; use a new browser profile for a different account');const recovered=await recoverWorkspace(provider,recoveryRef(),field('recover-merchant'),field('recover-payment'),!field('recover-payment'));observedTime=await chainTime(provider);save({confirmed:recovered});status(tr('Factura verificada','Invoice verified'));showView(recovered.lot?'treasury':recovered.intent?'checkout':'setup');});
run('settings',async()=>{const w=await connected();invariant(!current().settings,'Settings already recorded');const s=await launchPaymentSettings({provider,network,wallet:w,fee:{paused:false,rate:100n,key:connectedKey}});invariant(s.deployment.authKeyHash===connectedKey,'Settings requires the active change credential; reconnect with the merchant single-address account');await send(s.built,'settings',{settings:s.ref,settingsDeployment:s.deployment,merchantKey:connectedKey});});
run('mint',async()=>{const w=await connected();onlyMerchant();invariant(!current().asset,'Asset already recorded');const address=field('customer');invariant(deserializeAddress(address).pubKeyHash!==connectedKey,'Select a different payment key');invariant(address.startsWith('addr_test1')&&deserializeAddress(address).pubKeyHash,'Customer testnet payment address required');const avatar=selected(address);const native={type:'sig' as const,keyHash:connectedKey};const asset={policy:resolveNativeScriptHash(native),name:'4d532d54455354'};note('info','Building native asset mint');const b=await new TxBuilder({network,provider}).build([mint.native({script:native,assets:{[asset.name]:40000n}}),guard.pubKey({keyHash:connectedKey}),output({address,value:{lovelace:avatar===undefined?5_000_000n:split[0],[assetUnit(asset)]:40000n}}),...(avatar===undefined?[]:[output({address,value:{lovelace:split[1]}})])],{payer:w});await send(b,'test-asset',{asset,customerAddress:address,avatar});});
run('merchant',async()=>{const w=await connected();
 if(principal&&session&&session.utxos.reduce((sum,u)=>sum+qty(u,'lovelace'),0n)<12000000n){
  status(tr('Para continuar, abre tu cuenta y solicita otra ayuda del fondo.','Open your account and request another community grant to continue.'));
  element('top-up').click();return;
 }
 onlyMerchant();const p=protocol(w);const asset=current().asset;invariant(asset&&!current().account,'Need demo asset and no existing merchant');const c=await p.createAccount(await seed(w),asset,{members:[connectedKey],threshold:1},[connectedKey],5_000_000n);await send(c.built,'merchant',{account:c.datum});});
run('issue',async()=>{const w=await connected();onlyMerchant();const p=protocol(w);const gross=field('gross'),mins=Number(field('minutes'));invariant(/^\d+$/.test(gross)&&Number.isSafeInteger(mins)&&mins>=5&&mins<=1440,'Use positive integer units and 5–1440 minutes');const expiresAt=BigInt(await chainTime(provider))+BigInt(mins)*60000n;const c=await p.issue(await seed(w),await anchor(p),await settingsUtxo(),{gross:BigInt(gross),expiresAt,reserveKey:connectedKey,reserveAda:6_000_000n},[connectedKey],await before(expiresAt));
 const m=current();
 const approval=m.avatar===undefined?undefined:{
  address:m.customerAddress,merchant:connectedKey,marker:c.datum.terms.marker,gross:c.datum.terms.gross
 };
 if(approval)invariant(approval.gross<=40000n,'Max 40 000 MS-TEST');
 if(await send(c.built,'issue',{intent:c.datum,phase:'open',started:Date.now()})&&approval)await payDemo(approval);
});
run('fund',async()=>{const w=await connected();invariant(connectedKey!==current().merchantKey,'Connect customer account');const recipient=current().customerAddress;if(recipient)invariant(deserializeAddress(recipient).pubKeyHash===connectedKey,'Connect the recorded customer payment key');const p=protocol(w);const i=await intent(p);const c=await p.fund(i,await settingsUtxo(),connectedKey,await before(i.datum.terms.expiresAt));await send(c.built,'fund',{intent:c.datum,phase:'funded'});});
run('settle',async()=>{const w=await connected();invariant(!current().lot,'Withdraw recorded lot before another settlement in this demo console');const p=protocol(w);const i=await intent(p);const b=await p.settle(i,await anchor(p),await before(i.datum.terms.expiresAt));await send(b,'settle',{phase:'settled',lot:{marker:i.datum.terms.merchant,asset:i.datum.terms.asset},lotTx:b.txHash,lotAmount:i.datum.terms.gross-i.datum.terms.gross*i.datum.terms.feeBps/10000n});});
run('refund',async()=>{const w=await connected();const p=protocol(w);const i=await intent(p);await send(await p.refund(i,await after(i.datum.terms.expiresAt)),'refund',{phase:'refunded'});});
run('cancel',async()=>{const w=await connected();const p=protocol(w);const i=await intent(p);await send(await p.cancel(i,await after(i.datum.terms.expiresAt)),'cancel',{phase:'cancelled'});});
run('withdraw',async()=>{const w=await connected();onlyMerchant();const p=protocol(w);const a=await anchor(p);const {lot,lotTx}=current();invariant(lot&&lotTx,'No recorded treasury lot');const xs=(await provider.fetchAddressUTxOs(p.scripts.treasuryAddress,assetUnit(lot.asset))).filter(x=>x.input.txHash===lotTx);invariant(xs.length===1,'Expected one unspent settlement lot');
 const use=document.querySelector<HTMLInputElement>('#rule-use')?.checked;
 const total=current().lotAmount!;
 const address=use?field('rule-to').trim():'';
 const rule=use?{ref:lotTx,total,partner:paymentKey(address),address,pct:BigInt(field('rule-pct'))}:undefined;
 const tx=await p.withdraw(a,[{datum:lot,utxo:xs[0]!}],[connectedKey],connectedKey,rule);
 const share=rule?total*rule.pct/100n:0n;
 const label=rule?share+' MS-TEST + 2 tADA → '+address+' · '+(total-share)+' MS-TEST → '+connectedKey+' · '+lotTx:undefined;
 await send(tx,'withdraw',{lot:undefined,lotTx:undefined,lotAmount:undefined},undefined,label);
});
// One operator-approved transaction funds all three isolated demo actors.
run('fund-demo-actors',async()=>{
  invariant(['127.0.0.1','localhost'].includes(location.hostname),'Local operator only');
  const w=await connected();
  const res=await fetch('/api/role-demo/status',{cache:'no-store'});invariant(res.ok,'Start the local demo runner');
  invariant((element('provider-mode') as HTMLSelectElement).value==='local','Actor funding requires local Demeter address history checks');
  const plan=await res.json() as {network:string;ready:boolean;working:boolean;pending:string|null;addresses:Record<string,string>;funding:{role:string;address:string;ada:number}[]};
  invariant(plan.network==='preprod'&&!plan.ready&&!plan.working&&!plan.pending,'Demo already funded or in progress');
  const roles=['merchant','customer','relayer'];invariant(Object.keys(plan.addresses).length===3&&new Set(Object.values(plan.addresses)).size===3&&plan.funding.length===9,'Invalid funding plan');
  for(const role of roles){const address=plan.addresses[role];invariant(address?.startsWith('addr_test1')&&!!deserializeAddress(address).pubKeyHash&&address!==connectedAddress,'Invalid demo actor address');const outputs=plan.funding.filter(x=>x.role===role);const expected=role==='merchant'?'30,15,5':'10,5,5';invariant(outputs.map(x=>x.ada).join(',')===expected&&outputs.every(x=>x.address===address),'Unexpected demo funding amount');
    const check=await fetch('/api/blockfrost/api/v0/addresses/'+encodeURIComponent(address)+'/utxos',{cache:'no-store'});if(check.status!==404){invariant(check.ok,'Could not verify empty demo address');const existing=await check.json();invariant(Array.isArray(existing)&&existing.length===0,'Actor already has funds; do not repeat');}}
  const b=await new TxBuilder({network,provider}).build(plan.funding.map(x=>output({address:x.address,value:{lovelace:BigInt(x.ada)*1000000n}})),{payer:w});
  await send(b,'demo-actor-funding',{});
});
run('reconcile',()=>reconcile(1));
run('check-chain',async()=>{initProvider();await preprod();observedTime=await chainTime(provider);status(`Chain time: ${new Date(observedTime).toISOString()}`);});
run('export',()=>{const m=current();let scripts:unknown=null;if(m.settings){const s=deriveScripts(new TxBuilder({network}),m.settings);scripts={merchantPolicy:s.merchantPolicy,merchantAddress:s.merchantAddress,treasuryHash:s.treasuryHash,treasuryAddress:s.treasuryAddress,paymentPolicy:s.paymentPolicy,paymentAddress:s.paymentAddress};}const data=display({manifest:m,scripts,pending:journal.pending?.txId});const url=URL.createObjectURL(new Blob([data+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='merchant-preprod.json';a.click();URL.revokeObjectURL(url);});
render();

import {poolState,community} from '../../../../src/merchant/community.js';
export async function poolTransaction(ref:string,user:{id:string,address:string},target?:string,executor?:string,slot?:number,count=1,prepare=false,create=false,operator?:string,starter=false,sapphire=false){
 const v2=create||ref.startsWith('v2-');
 const size=v2?25:13;
 invariant(!busy&&!journal.pending,'Pending transaction');
 busy=true;
 try{
  initProvider();await preprod();
  const k=social();
  invariant(!executor||!!ref&&target===user.address&&!!slot,'Expected a self grant');
  invariant(executor||user.id!=='google'||k,'Session expired');
  const fresh=executor?await readWallet([],undefined,executor):user.id==='google'?await readSocial(k!):await readWallet();
  if(!executor)invariant(fresh.address===user.address,'Account changed');
  await verifyWalletNetwork(fresh);
  const balance=fresh.utxos.reduce((sum,u)=>sum+qty(u,'lovelace'),0n);
  if(operator!==undefined)invariant(operator.startsWith('addr_test1')&&deserializeAddress(operator).pubKeyHash&&operator!==user.address&&balance>(sapphire?100300000n:starter?7000000n:25000000n),tr('Revisa la dirección del ejecutor y el saldo.','Check operator address and balance.'));
  if(!prepare&&!target&&!operator)invariant(balance>BigInt(count*size+(create?10:0))*1000000n,tr('Saldo insuficiente para el aporte y la comisión.','Not enough funds for this contribution and its fee.'));
  if(!executor&&user.id==='google'){invariant(k&&social()===k,'Session expired');principal=k;adopt(fresh)}
  const initial=!create||prepare?undefined:await seed(fresh.wallet,10_000_000n);
  if(initial)ref='v2-'+initial.input.txHash+'.'+initial.input.outputIndex;
  const tx=operator?await new TxBuilder({provider,network}).build(sapphire?[output({address:operator,value:{lovelace:100300000n}})]:starter?[output({address:operator,value:{lovelace:7000000n}})]:[
   output({address:operator,value:{lovelace:20000000n}}),output({address:operator,value:{lovelace:5000000n}})
  ],{payer:fresh.wallet}):prepare?await new TxBuilder({provider,network}).build([
   output({address:fresh.address,value:{lovelace:5000000n}})
  ],{payer:fresh.wallet}):await community(provider,fresh.wallet,ref,initial,target,network,slot,count);
  invariant(BigInt(tx.fee)>0n&&BigInt(tx.fee)<=2000000n,'Fee limit');
  const label=operator?(sapphire?'100.3 tADA · Sapphire → ':starter?'7 tADA · '+tr('Invitación','Invitation')+' → ':'25 tADA (20 + 5) → ')+operator:prepare?tr('Separar 5 tADA en tu propia cuenta','Separate 5 tADA in your own account'):
   (initial?(count*size+10)+' tADA · 10 locked':target?(size-1)+' tADA → '+target:count*size+' tADA')+' · '+ref;
  const key='ms:pool:'+tx.txHash;
  invariant(!localStorage.getItem(key),'Check '+tx.txHash);
  element('review-body').parentElement!.querySelector('h2')!.textContent=label;
  try{
   if(!await reviewTransaction(display({action:label,txId:tx.txHash,feeLovelace:String(tx.fee),outputs:tx.outputs})))return;
  }finally{element('review-dialog').querySelector('h2')!.textContent=t('review')}
  if(executor)invariant(await fresh.wallet.getChangeAddress()===fresh.address&&await fresh.wallet.getNetworkId()===0,'Executor changed');
  invariant(currentUser()===user,'Account changed');
  status(fresh.wallet.approve?t('signing'):tr('Revisa tu extensión para firmar.','Approve in your wallet extension.'));
  fresh.wallet.approve?.(tx.txHash);
  await tx.sign({partial:false});
  localStorage.setItem(key,ref);
  localStorage.setItem('ms:track:'+tx.txHash,user.address);
  try{await tx.submit()}catch{throw Error('Check Preprod · '+tx.txHash+' · '+ref)}
  return {ref,hash:tx.txHash};
 }finally{busy=false;render()}
}

export async function balanceFor(id:string,address:string):Promise<bigint>{
 if(id!=='google'){
  const {wallet:api}:{wallet:BrowserWallet}=await openTestWallet(id,BrowserWallet);
  invariant(await api.getChangeAddress()===address,'Account changed');
  const assets=await api.getBalance();
  return BigInt(assets.find(a=>a.unit==='lovelace')?.quantity??'0');
 }
 if(grantNode)return grantNode.balance(address);
 initProvider();
 await preprod();
 const entries=await provider.fetchAddressUTxOs(address);
 return entries.reduce((sum,item)=>sum+qty(item,'lovelace'),0n);
}

import {credited} from '../access/credit.mjs';
export async function historicalCredit(address:string,hash:string,v2=false){
 initProvider();
 await preprod();
 const source=provider;
 const info=await source.get('txs/'+hash);
 return info.hash===hash&&info.valid_contract===true&&credited(await source.fetchUTxOs(hash),address,hash,v2);
}
export async function checkCredit(address:string,hash:string,v2=false){
 initProvider();
 await preprod();
 const source=provider;
 return credited(await source.fetchAddressUTxOs(address),address,hash,v2);
}

import {reserve} from '../access/reserve.mjs';
export async function inspectPool(ref:string,address?:string){
 initProvider();
 await preprod();
 const {utxo,entries,ada}=await poolState(provider,ref);
 const key=address?deserializeAddress(address).pubKeyHash:undefined;
 return {...reserve(ada,entries,key,ref.startsWith('v2-')),used:entries.length,address:utxo.output.address,hash:utxo.input.txHash};
}

export async function included(hash:string){
 initProvider();await preprod();
 const info=await provider.get('txs/'+hash);
 return info?.hash===hash&&info.valid_contract===true;
}

type Approval={address?:string,merchant:string,marker:string,gross:bigint};
async function payDemo(approval?:Approval){
 const m=current();
 onlyMerchant();
 invariant(m.avatar!==undefined&&m.intent&&m.phase==='open'&&!journal.pending,'No open demo invoice');
 const {marker,gross,expiresAt}=m.intent.terms;
 const k=await customerKey(connectedKey,m.avatar,true);
 const actual={address:k.address,merchant:connectedKey,marker,gross};
 invariant(k.address===m.customerAddress&&k.hash!==connectedKey&&permitted(approval??actual,actual),'Wrong demo buyer');
 const valid=()=>current()===m&&connectedKey===actual.merchant&&(!principal||social()===principal);
 status(tr('El cliente de prueba está pagando…','Test customer is paying…'));
 const coins=await provider.fetchAddressUTxOs(k.address);
 const unit=assetUnit(m.intent.terms.asset);
 invariant(coins.every(u=>u.output.address===k.address)&&coins.reduce((n,u)=>n+qty(u,unit),0n)>=gross,'MS-TEST · saldo insuficiente / insufficient balance');
 const collateral=coins.filter(u=>u.output.amount.length===1&&qty(u,'lovelace')===split[1]).slice(0,1);
 invariant(collateral.length===1,'Missing demo collateral');
 const signer=payer(k,coins,collateral,valid);
 const p=protocol(signer);
 const c=await p.fund(await intent(p),await settingsUtxo(),k.hash,await before(expiresAt));
 invariant(valid()&&BigInt(c.built.fee)<=1000000n,'Demo fee or session limit');
 await send(c.built,'demo-fund',{intent:c.datum,phase:'funded'},{signer,automatic:!!approval});
}
run('demo-pay',async()=>{await connected();await payDemo()});
let watching=false;
export async function watchInvoice(){
 if(document.body.dataset.view!=='checkout'||busy||journal.pending||current().phase!=='open'||current().avatar!==undefined||connectedKey!==current().merchantKey)return;
 busy=true;watching=true;render();
 try{
  await actions['refresh-payment']();
  if(current().phase==='funded')status(tr('Pago recibido en Cardano','Payment received on Cardano'));
 }catch(e){note('warning',safeError(e))}
 finally{watching=false;busy=false;render()}
}

export async function refreshSocial(){
 const k=principal;
 if(!busy&&k&&social()===k){
  try{
   initProvider();await preprod();
   const fresh=await readSocial(k);
   if(!busy&&principal===k&&social()===k){adopt(fresh);render()}
  }catch{note('warning','Balance pending')}
 }
}

function picker(){return element('books') as HTMLSelectElement}
function drawBooks(){
 const m=current(),list=slots(),select=picker();
 const buyer=activeSlot().includes(':buyer-');
 if(hasAccount())document.body.dataset.audience=buyer?'buyer':'seller';
 element('bookbar').hidden=!hasAccount();
 const cards=element('overview-cards');
 cards.replaceChildren();cards.hidden=!hasAccount()||buyer;
 if(hasAccount()&&!buyer){
  const names=[tr('Comercios','Stores'),tr('Borradores','Drafts'),tr('Facturas','Invoices')];
  const title=document.createElement('strong');
  title.textContent=(currentUser()?.name??'Preprod')+' · '+tr('En este navegador','On this browser');
  cards.append(title);
  summary(list).forEach((count,i)=>{
   const tile=document.createElement('div'),n=document.createElement('b');
   n.textContent=String(count);tile.append(n,names[i]);cards.append(tile);
  });
 }
 select.replaceChildren();
 for(const {key,state} of list){
  const x=state.confirmed;
  const store=x.account?.marker.slice(0,8)??tr('Borrador','Draft');
  const title=x.account?(key.includes(':buyer-')?tr('Compra','Purchase'):tr('Comercio','Store'))+' '+store:tr('Borrador ','Draft ')+(key.endsWith(':home')?tr('inicial','01'):key.slice(-4));
  const bill=x.intent?' · #'+x.intent.terms.marker.slice(0,6)+' · '+t(x.phase??'none'):'';
  select.add(new Option(title+bill+(state.pending?' · …':''),key,false,key===activeSlot()));
 }
 if(!list.some(x=>x.key===activeSlot()))select.add(new Option(tr('Nuevo comercio','New store'),activeSlot(),true,true));
 select.disabled=busy||select.length<2;
 (element('new-store') as HTMLButtonElement).disabled=busy;
 element('new-bill').hidden=buyer||!m.account||m.merchantKey!==connectedKey;
 (element('new-bill') as HTMLButtonElement).disabled=busy||!!journal.pending;
 element('bookbar').dataset.mode=buyer?'buyer':'seller';
}
function paused(hash:string){
 return tr('Consulta automática en pausa. Conservamos la referencia. Verifica en Cardano antes de continuar. No repitas el envío.','Automatic checks paused. Reference saved. Check Cardano before continuing. Do not resend.','Consulta automática pausada. Referência salva. Confira na Cardano. Não reenvie.','Автопроверка приостановлена. Номер сохранён. Проверьте Cardano. Не отправляйте повторно.')+' '+hash;
}
const retries=new Map<string,{attempt:number;next:number}>();
function resumePending(){
 if(!hasAccount()||busy)return;
 if(journal.pending){
  const hash=journal.pending.txId, key='ms:pause:'+hash;
  const r=retries.get(hash)??{attempt:0,next:0};
  if(Date.now()<r.next)return;
  const wait=pollDelay(r.attempt);
  if(wait===null||sessionStorage.getItem(key)){
   sessionStorage.setItem(key,'1');retries.set(hash,{attempt:5,next:Infinity});
   status(paused(hash));return;
  }
  retries.set(hash,{attempt:r.attempt+1,next:Date.now()+wait});
  void dispatch('reconcile');return;
 }
 const interrupted=sessionStorage.getItem(activeSlot()+'.signing');
 if(interrupted){
  sessionStorage.removeItem(activeSlot()+'.signing');
  status(tr('Se interrumpió la firma antes del envío. No se volvió a firmar.','Signing interrupted before submission. Nothing was signed again.'));
 }
}
function switchBook(change:()=>void){
 if(!hasAccount()||busy)return;
 change();
 const input=element('customer') as HTMLInputElement;
 input.value='';input.dispatchEvent(new Event('input'));
 render();showView(current().lot?'treasury':current().account?'checkout':'setup');
 element('statusbar').hidden=!journal.pending;
 resumePending();
}
picker().onchange=()=>switchBook(()=>selectSlot(picker().value));
element('new-store').onclick=()=>switchBook(()=>newSlot('store'));
element('new-bill').onclick=()=>switchBook(()=>newSlot('invoice'));
window.addEventListener('storage',e=>{
 if(!busy&&hasAccount()&&e.key===activeSlot()&&syncSlot()){render();resumePending()}
});
window.setInterval(()=>{
 if(hasAccount()&&journal.pending&&!busy&&!document.hidden)resumePending();
},15000);
let opening:Promise<void>|undefined;
export async function ensureAccount(){
 if(opening)return opening;
 const user=currentUser();
 if(!user)return;
 if(hasAccount()&&connectedAddress===user.address)return;
 opening=dispatch(user.id==='google'?'social':'connect');
 try{await opening}finally{opening=undefined}
 if(hasAccount())resumePending();
}
export async function openBuyer(){
 await ensureAccount();
 if(!hasAccount()||busy){status(tr('Espera la consulta y abre el enlace de nuevo.','Wait for the check and reopen the link.'));return}
 const payment=field('recover-payment');
 invariant(/^[a-f0-9]{64}$/.test(payment),'Invalid invoice');
 const own=slots().find(x=>x.state.confirmed.intent?.terms.marker===payment&&x.state.confirmed.merchantKey===connectedKey);
 if(own){sessionStorage.setItem('ms:checkout-link',requestId({policy:field('recover-policy'),address:field('recover-address'),merchant:field('recover-merchant'),payment}));selectSlot(own.key);render();showView('checkout');status(tr('Esta factura es tuya. Comparte el enlace con el cliente.','This is your invoice. Share the link with the buyer.'));return false}
 newSlot('buyer',payment);
 if(!current().intent)await dispatch('recover');
 else if(current().phase==='open'&&!journal.pending)await dispatch('refresh-payment');
 if(!current().intent){showView('overview');element('bill-entry').hidden=false;return false}
 render();showView('checkout');resumePending();return true;
}
export function merchantHome(){
 if(busy||!hasAccount())return;
 if(activeSlot().includes(':buyer-')){
  const seller=slots().find(x=>!x.key.includes(':buyer-'));
  if(seller)selectSlot(seller.key);else newSlot('store');
  render();resumePending();
 }
 showView(current().lot?'treasury':current().account?'checkout':'setup');
}

export async function market(){
 const list=element('directory-list');
 list.replaceChildren(tr('Consultando Cardano…','Checking Cardano…'));
 try{
  initProvider();await preprod();
  const source=provider;
  const settings={policyId:(element('recover-policy') as HTMLInputElement).defaultValue,address:(element('recover-address') as HTMLInputElement).defaultValue,tokenName:'73657474696e6773'};
  await verifySettings(source,settings);
  const scripts=deriveScripts(new TxBuilder({provider:source,network}),settings);
  const stores=await source.fetchAddressUTxOs(scripts.merchantAddress);
  const rows=new Set<string>();
  for(const u of stores){
   try{
    const a=decodeAccount(u);
    if(u.output.address!==scripts.merchantAddress||u.output.amount.length!==2||qty(u,scripts.merchantPolicy+a.marker)!==1n||a.root.threshold!==1||a.root.members.length!==1)continue;
    rows.add(a.marker);
   }catch{/* invalid outputs are excluded */}
  }
  list.textContent=String(rows.size);
 }catch{list.textContent=tr('Consulta no disponible','Count unavailable')}
}

document.querySelectorAll('nav [data-view=setup],nav [data-view=treasury]').forEach(link=>link.addEventListener('click',()=>{
 if(!hasAccount()||busy)return;
 if(activeSlot().includes(':buyer-'))merchantHome();
 document.body.dataset.audience='seller';
 showView((link as HTMLElement).dataset.view!);
}));

export async function redeemStarter(code:string,user:{address:string}){
 invariant(!busy&&!journal.pending&&currentUser()===user,'Pending or disconnected');
 busy=true;
 try{
  initProvider();await preprod();
  const {voucher,claim}=await import('../access/voucher.mjs');
  const bank=await voucher(code);
  const inputs=await provider.fetchAddressUTxOs(bank.address);
  const {tx,wallet}=await claim(bank,inputs,user.address,new TxBuilder({provider,network}),7000000n);
  const key='ms:track:'+tx.txHash;
  invariant(!localStorage.getItem(key),'Check '+tx.txHash);
  if(!await reviewTransaction(display({action:tr('Recibir invitación','Redeem invitation'),txId:tx.txHash,feeLovelace:String(tx.fee),outputs:tx.outputs})))return;
  invariant(currentUser()===user,'Account changed');
  wallet.approve(tx.txHash);
  await tx.sign({partial:false});
  invariant(currentUser()===user,'Account changed');
  localStorage.setItem(key,user.address);
  try{await tx.submit()}catch{throw Error('Check Preprod · '+tx.txHash)}
  return {hash:tx.txHash};
 }finally{busy=false;render()}
}

export async function readHundred(pub:string){
 const api=await import('../access/sapphire.mjs');
 const address=await api.sourceAddress(pub);
 if(grantNode)return {ledger:undefined,api,inputs:await grantNode.inventory(address)};
 initProvider();
 const ledger=provider;
 if(ledger instanceof PreprodKoios&&!(import.meta.env.VITE_LOCAL_KOIOS==='1'&&['localhost','127.0.0.1','[::1]'].includes(location.hostname))){
  const inputs=await readGrants(address);
  invariant(provider===ledger,'Provider changed');
  return {ledger,api,inputs};
 }
 const genesis=await ledger.get('genesis');
 invariant(Number(genesis?.network_magic)===1,'Expected Preprod');
 const outputs=await ledger.fetchAddressUTxOs(address);
 invariant(provider===ledger,'Provider changed');
 return {ledger,api,inputs:outputs.filter(u=>api.eligible(u,address))};
}
export async function requestHundred(user:{address:string},contract:string,pub:string){
 invariant(!busy&&!journal.pending&&user===currentUser(),'Pending transaction');
 const k=social();
 invariant(k&&k.address===user.address,'Sign in again');
 busy=true;
 try{
  const pending=grantNode&&localStorage.getItem(grantKey(k.address));
  if(pending)throw Error('Check Preprod · '+pending);
  const {ledger,api,inputs}=await readHundred(pub);
  invariant(inputs.length>0,tr('Se agotaron las ayudas de 100 tADA. No se envió nada.','No 100 tADA grants remain. Nothing was sent.'));
  invariant(currentUser()===user&&social()===k,'Account changed');
  const u=inputs[crypto.getRandomValues(new Uint32Array(1))[0]%inputs.length];
  const hash=cst.blake2b.hash(api.body(u.input,k.hash),32);
  const key='ms:track:'+hash;
  invariant(!localStorage.getItem(key),'Check Preprod · '+hash);
  const title=element('review-dialog').querySelector('h2')!;
  const before=title.textContent;
  title.textContent=tr('Recibir 100 tADA · Comisión patrocinada','Receive 100 tADA · Sponsored fee');
  try{
   if(!await reviewTransaction(display({action:'Sapphire Preprod',txId:hash,feeLovelace:'300000',outputs:[95000000,5000000].map(lovelace=>({address:k.address,lovelace}))})))return;
  }finally{title.textContent=before}
  invariant(currentUser()===user&&social()===k,'Account changed');
  if(grantNode){
   const now=await grantNode.inventory(await api.sourceAddress(pub));
   invariant(now.some(({input}:{input:{txHash:string,outputIndex:number}})=>input.txHash===u.input.txHash&&input.outputIndex===u.input.outputIndex),'Grant no longer available');
   invariant(currentUser()===user&&social()===k,'Account changed');
  }
  const tx=await api.witness(contract,pub,u.input,k.hash);
  if(grantNode){
   const pendingKey=grantKey(k.address);
   const sendOnce=async()=>{
    invariant(tx.id===hash&&currentUser()===user&&social()===k&&!localStorage.getItem(pendingKey),'Check pending grant');
    localStorage.setItem(pendingKey,hash);
    try{await grantNode.submit(tx.raw,hash)}catch{throw Error('Check Preprod · '+hash)}
    return {hash};
   };
   invariant(navigator.locks,'Web Locks required');
   return await navigator.locks.request(pendingKey,sendOnce);
  }
  invariant(ledger,'Missing ledger');
  invariant(tx.id===hash&&currentUser()===user&&social()===k&&provider===ledger&&!localStorage.getItem(key),'Account changed');
  localStorage.setItem(key,k.address);
  try{invariant(await ledger.submitTx(tx.raw)===hash,'Hash mismatch')}catch{throw Error('Check Preprod · '+hash)}
  return {hash};
 }finally{busy=false;render()}
}

import {positions,buildFinance,tokenName,paymentKey,quote,splitIncome,units,type Plan,type Position} from '../../../../src/merchant/finance.js';

async function financeAccount(){
 const user=currentUser();
 invariant(user,'Sign in');
 initProvider();await preprod();
 const k=user.id==='google'?social():undefined;
 invariant(user.id!=='google'||k,'Session expired');
 const fresh=k?await readSocial(k):await readWallet([],undefined,user.id);
 invariant(fresh.address===user.address&&currentUser()===user,'Account changed');
 return {fresh,k,user};
}
export {externalPools} from '../../../../src/merchant/minswap.js';
import {loans} from '../../../../src/merchant/advance.js';
export async function financeSnapshot(withLoans=false){
 const {user,fresh}=await financeAccount();
 const assets=new Map<string,bigint>();
 for(const u of fresh.utxos)for(const a of u.output.amount){
  if(a.unit.length===56+tokenName.length&&a.unit.endsWith(tokenName)){
   const id=a.unit.slice(0,56);
   assets.set(id,(assets.get(id)??0n)+BigInt(a.quantity));
  }
 }
 const key='ms:finance:'+user.address;
 let pending=localStorage.getItem(key);
 if(pending&&/^[0-9a-f]{64}$/.test(pending)){
  try{
   const info=await provider.get('txs/'+pending);
   if(info?.hash===pending&&typeof info.valid_contract==='boolean'&&localStorage.getItem(key)===pending){
    localStorage.removeItem(key);localStorage.removeItem('ms:track:'+pending);
    status(info.valid_contract?t('included')+' · '+pending:'Failed · '+pending);
    pending=null;window.dispatchEvent(new Event('merchant-funds-updated'));
   }
  }catch{ /* Keep uncertain receipts for the next read. */ }
 }
 let available=true,rows:Position[]=[];
 try{rows=await positions(provider)}catch{available=false}
 invariant(currentUser()===user,'Account changed');
 const debts=withLoans?await loans(provider,paymentKey(user.address)).catch(()=>null):[];
 const now=withLoans?await chainTime(provider):0;
 invariant(currentUser()===user,'Account changed');
 return {user,owner:paymentKey(user.address),debts,now,assets,rows,available,pending,quote,splitIncome,units,paymentKey,
  ada:fresh.utxos.reduce((n,u)=>n+qty(u,'lovelace'),0n)};
}
export async function executeFinance(plan:Plan,summary:string,expected:ReturnType<typeof currentUser>){
 invariant(expected&&expected===currentUser()&&!busy&&!journal.pending,'Check account or pending transaction');
 busy=true;
 try{
  const {user,fresh,k}=await financeAccount();
  const key='ms:finance:'+user.address;
  const active=()=>expected===user&&currentUser()===user&&(!k||social()===k)&&!localStorage.getItem(key);
  invariant(active(),'Check pending transaction');
  await verifyWalletNetwork(fresh);
  const start=Date.now(),now=await chainTime(provider);
  const signer=k?payer(k,fresh.utxos.filter(u=>!fresh.collateral.includes(u)),fresh.collateral,active):fresh.wallet;
  const tx=await buildFinance(provider,signer,plan,now);
  invariant(active(),'Account changed');
  const info=element('review-purpose');
  info.textContent=summary;info.hidden=false;
  try{
   if(!await reviewTransaction(display({action:summary,txId:tx.txHash,feeLovelace:String(tx.fee),outputs:tx.outputs})))return;
  }finally{info.hidden=true;info.textContent=''}
  invariant(await signer.getChangeAddress()===user.address&&active()&&Date.now()-start<120000,'Refresh quote');
  signer.approve?.(tx.txHash);
  await tx.sign({partial:false});
  invariant(active()&&Date.now()-start<150000,'Refresh quote');
  localStorage.setItem(key,tx.txHash);
  localStorage.setItem('ms:track:'+tx.txHash,user.address);
  try{await tx.submit()}catch{throw Error('Check Preprod · '+tx.txHash)}
  window.dispatchEvent(new Event('merchant-active'));
  return tx.txHash;
 }finally{busy=false;render()}
}
