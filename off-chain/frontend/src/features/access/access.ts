import {openTestWallet} from '../../shared/network.mjs';
import {connection} from './connection.mjs';
import {resume} from './resume.mjs';
const sessionKey='ms:preprod:login:v1';
let expiry=0;
function expire(){
 clearTimeout(expiry);
 expiry=window.setTimeout(end,Math.max(0,(until-now())*1000));
}
import {readRequest} from '../../../../src/merchant/request.js';
import {balanceLabel,providers} from './account.mjs';
import {authorize,exchange} from './google.mjs';
import {element as el,showView} from '../../app/view';
import {t} from '../../shared/i18n';

const client=(import.meta.env.VITE_GOOGLE_CLIENT_ID??'').trim();
const now=()=>Math.floor(Date.now()/1000);
type Keys=Awaited<ReturnType<typeof import('./passkey.mjs').derive>>;
let account:Keys|undefined;
let until=0;
export function social(){return until>now()?account:undefined}
function reset(){
 account=undefined;
 until=0;
 window.dispatchEvent(new Event('merchant-logout'));
}
function end(){
 if(!sharedGateway)localStorage.removeItem(sessionKey);
 reset();
 location.reload();
}
function status(message:string){el('login-info').textContent=message}
import {phrase as copy} from '../../shared/i18n/phrases';
const secret=(import.meta.env.VITE_GOOGLE_CLIENT_SECRET??'').trim();
function start(){
 const slot=el('google-button');
 const button=document.createElement('button');
 button.type='button';
 button.textContent=copy('Continuar con Google','Continue with Google');
 const drive=document.createElement('button');drive.type='button';drive.id='drive-entry';drive.textContent='Google + Drive';
 button.className='google-entry';
 const recovery=document.createElement('details');recovery.id='legacy-recovery';recovery.hidden=!secret;
 const summary=document.createElement('summary');summary.textContent=copy('Recuperar una cuenta anterior','Recover an earlier account');
 recovery.append(summary,drive);slot.replaceChildren(button,recovery);
 drive.hidden=!secret;
 function describe(){
  button.textContent=copy('Continuar con Google','Continue with Google');
  summary.textContent=copy('Recuperar una cuenta anterior','Recover an earlier account');
  const hint=el('guest').querySelector('p');
  if(hint){
   hint.removeAttribute('data-i18n');
   hint.textContent=sharedGateway?copy('Irys · Solo pruebas. La clave de Google dura esta pestaña. Guarda el código y verifica el enlace antes de usarlo. Los avatares se reinician al recargar.','Irys · Test only. Google keys last for this tab. Save the code and verify the link. Demo buyers reset on reload.'):copy('Las cuentas nuevas tienen un código de recuperación. Para cuentas anteriores, conserva este navegador.','New accounts have a recovery code. Keep this browser for older accounts.');
  }
 }
 describe();
 document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',describe));
 button.onclick=()=>login(false);
 drive.onclick=()=>login(true);
 const tab='ms:oauth:tab';
 const hosted=import.meta.env.VITE_PUBLIC_PREPROD_ENDPOINT==='/api/blockfrost/api/v0';
 if(hosted){
  try{
   const raw=sessionStorage.getItem(tab);
   sessionStorage.removeItem(tab);
   if(raw){
    const saved=JSON.parse(raw);
    if(saved.reply && saved.flow.client===client && saved.flow.redirect===new URL('/auth/callback.html',location.origin).href &&
       saved.flow.created<=now() && now()-saved.flow.created<=300 && saved.flow.state===saved.reply.state){
     queueMicrotask(()=>{el('account-access').click();void login(false,saved)});
    }
   }
  }catch{status(copy('Intenta de nuevo.','Try again.'))}
 }
 async function login(backup:boolean,saved?:{flow:Awaited<ReturnType<typeof authorize>>['flow'],reply:unknown}){
  if(!client||(backup&&!secret)){status(copy('Configura Google y recompila.','Configure Google and rebuild.'));return}
  const popup=saved?null:window.open('about:blank','_blank','popup,width=500,height=650');
  if(!popup&&!saved&&(!hosted||backup||secret)){status(copy('Permite ventanas emergentes.','Allow popups.'));return}
  const attempt=begin(()=>popup?.close());
  try{
   const redirect=new URL('auth/callback.html',location.origin+location.pathname).href;
   const auth=saved?{flow:saved.flow,direct:true,backup:false,verifier:"",url:""}:await authorize(client,redirect,backup,!secret);
   if(attempt!==generation)return;
   if(!popup&&!saved){
    sessionStorage.setItem(tab,JSON.stringify({flow:auth.flow,hash:location.hash}));
    location.assign(auth.url);
    return;
   }
   const reply=saved?saved.reply:await new Promise((resolve,reject)=>{
    if(!popup)return reject(Error('OAuth'));
    const deadline=Date.now()+300000;
    function finish(){
     window.removeEventListener('message',receive);
     clearInterval(poll);
    }
    function receive(event:MessageEvent){
     if(event.origin!==location.origin||event.source!==popup||event.data?.state!==auth.flow.state)return;
     finish();
     if(event.data?.error==='access_denied')reject(Error('denied'));else resolve(event.data);
    }
    const poll=setInterval(()=>{
     if(attempt!==generation||popup.closed||Date.now()>deadline){finish();reject(Error('OAuth'))}
    },1000);
    window.addEventListener('message',receive);
    popup.location.replace(auth.url);
   });
   if(attempt!==generation)return;
   status(copy('Recuperando cuenta de prueba…','Opening test account…'));
   const api=await import('./passkey.mjs');
   const data=await exchange(auth,reply,secret);
   let key;
   if(attempt!==generation){if('secret' in data)data.secret.fill(0);return}
   if(backup){
    if(!('secret' in data))throw Error('Drive recovery missing');
    try{key=await api.derive(data.id,data.secret)}finally{data.secret.fill(0)}
   }else key=await (await import('./device.mjs')).deviceKey(data.id,false,()=>attempt===generation&&data.until>now(),true);
   if(attempt!==generation)return;
   const pin=(backup?'ms:drive:':'ms:device:')+data.id;
   const prior=sharedGateway?null:localStorage.getItem(pin);
   if(prior&&prior!==key.address)throw Error('Address mismatch');
   if(!sharedGateway)localStorage.setItem(pin,key.address);
   account=key;
   until=data.until;
   expire();
   if(!backup&&!sharedGateway)localStorage.setItem(sessionKey,JSON.stringify({client,id:data.id,address:key.address,until}));
   else if(!sharedGateway)localStorage.removeItem(sessionKey);
   const willRefresh=!!pending;
   signedIn('google',backup?'Google + Drive':'Google',key.address);
   if(!willRefresh)void refresh();
  }catch(e){
   if(attempt!==generation)return;
   if(e instanceof Error&&e.message==='OAuth'){status(copy('Ventana cerrada o tiempo agotado. Puedes volver a intentarlo.','Window closed or timed out. Try again.'));return}
   if(e instanceof Error&&e.message==='denied'){status(copy('Acceso denegado. Revisa tu invitación de prueba y el permiso de Drive.','Access denied. Check your test invitation and Drive permission.'));return}
   if(!backup){status(copy('Comprueba el cliente de Google, la hora y el almacenamiento del navegador.','Check Google client, clock and browser storage.'));return}
   status(copy('Revisa la URI autorizada, Drive y los permisos. ','Check redirect URI, Drive and permissions. ')+new URL('auth/callback.html',location.href).href);
  }finally{if(attempt===generation)stop();popup?.close()}
 };
}
let generation=0, ticker=0, revision=0;
let cancel=()=>{};
let active:{id:string,name:string,address:string}|undefined;
let coins:bigint|undefined;
let activeMagic:number|undefined;
const dialog=()=>el('account-box') as HTMLDialogElement;
function stop(){
 generation++;
 clearInterval(ticker);
 cancel();
 cancel=()=>{};
 el('connecting').hidden=true;
 for(const id of ['wallet-list','google-button','scan'])el(id).hidden=false;
}
function begin(abort=()=>{}){
 stop();
 status('');
 cancel=abort;
 const started=performance.now();
 for(const id of ['wallet-list','google-button','scan'])el(id).hidden=true;
 el('connecting').hidden=false;
 function tick(){
  const seconds=Math.floor((performance.now()-started)/1000);
  el('elapsed').classList.toggle('late',seconds>=15);
  if(seconds>=90){stop();status(copy('El inicio tardó demasiado. Vuelve a intentarlo.','Sign-in timed out. Please try again.'));return}
  el('elapsed').textContent=seconds<15?copy('Esperando autorización','Waiting for approval')+' · '+seconds+' s':
   copy('Está tardando. Revisa la ventana abierta.','Taking longer. Check the open window.')+' '+seconds+' s';
 }
 tick();ticker=window.setInterval(tick,1000);
 return generation;
}
function draw(){
 if(!active)return;
 el('account-network').textContent=active.id==='google'?
  copy('Cuenta local · Saldo consultado en Preprod','Local account · Balance source is Preprod','Conta local · Saldo da Preprod','Локальный аккаунт · Баланс в Preprod'):
  activeMagic===1?'Preprod · CIP-142':
  copy('Testnet · Verificaremos Preprod antes de operar','Testnet · Preprod checked before transactions','Testnet · Verificaremos a Preprod antes de operar','Testnet · Проверим Preprod перед операцией');
 const balance=balanceLabel(coins,document.documentElement.lang);
 el('balance').textContent=balance;
 window.dispatchEvent(new Event('merchant-balance-display'));
 el('account-access').textContent=active.name+' · '+balance;
 el('funding-needed').hidden=coins===undefined||coins>=12_000_000n;
 el('funding-needed').textContent=copy('¿Necesitas ADA para empezar? Solicita fondos de prueba.','Need ADA to get started? Request test funds.');
}
export function currentBalance(){return active?coins:undefined}
export function currentUser(){return active}
let restoring=false;
let pending='';
let afterGrant='';
function signedIn(id:string,name:string,address:string,magic?:number){
 activeMagic=magic;
 active={id,name,address};coins=undefined;
 if(!sharedGateway&&id!=='google'&&!restoring)localStorage.setItem(sessionKey,JSON.stringify({wallet:id,address,until:now()+900}));
 document.body.dataset.signed='yes';
 const picker=el('recipient') as HTMLSelectElement;
 picker.replaceChildren(new Option(name,id,true,true));
 el('account-access').removeAttribute('data-i18n');
 el('account-name').textContent=name;
 el('guest').hidden=true;
 el('personal').hidden=false;
 el('access-address').textContent=address;
 (el('explore-user') as HTMLAnchorElement).href='https://preprod.cardanoscan.io/address/'+address;
 draw();
 window.dispatchEvent(new Event('merchant-active'));
 void activate();
 if(pending){const intent=pending;pending='';queueMicrotask(async()=>{if(id==='google')await refresh();if(active?.address===address)el(intent).click()})}
}
async function refresh(){
 const previous=active;
 if(!previous)return;
 const version=++revision;
 const started=Date.now();
 const show=()=>{
  if(version!==revision)return;
  const sec=Math.floor((Date.now()-started)/1000);
  el('balance').classList.toggle('late',sec>=8);
  if(coins===undefined||sec>=8)el('balance').textContent=(sec>=8?copy('La red tarda más de lo normal','Network is taking longer'):copy('Consultando saldo','Checking balance'))+' · '+sec+' s';
 };
 show();const interval=window.setInterval(show,1000);
 try{
  const engine=await import('../settlement/controller');
  const value=await engine.balanceFor(previous.id,previous.address);
  if(version===revision)coins=value;
 }catch{if(version===revision)coins=undefined}
 clearInterval(interval);
 if(version===revision){el('balance').classList.remove('late');draw()}
}
async function activate(){
 const user=active;
 if(!user)return;
 try{
  const engine=await import('../settlement/controller');
  if(user!==active)return;
  connection(user.id,social()?.address===user.address);
  await engine.ensureAccount();
 }catch(e){(await import('../../app/view')).status(String(e),true)}
}
function scan(){
 const list=el('wallet-list');
 list.replaceChildren();
 for(const [id,name] of providers((window as any).cardano)){
  const button=document.createElement('button');
  button.textContent=name.replace(/^./,x=>x.toUpperCase());
  button.dataset.initial=name[0].toUpperCase();
  const icon=(window as any).cardano[id]?.icon;
  if(typeof icon==='string'&&icon.length<150000&&/^data:image\/(png|webp|jpeg|svg\+xml);base64,/i.test(icon)){
   const img=new Image();img.alt='';img.onerror=()=>img.remove();img.src=icon;button.prepend(img);
  }
  list.append(button);
  button.onclick=async()=>{
   const attempt=begin();
   try{
    const {BrowserWallet}=await import('@meshsdk/core');
    if(attempt!==generation)return;
    const {wallet,magic}:{wallet:import('@meshsdk/core').BrowserWallet,magic?:number}=await openTestWallet(id,BrowserWallet);
    if(attempt!==generation)return;
    const address=await wallet.getChangeAddress();
    if(!address.startsWith('addr_test1'))throw Error('network');
    if(attempt!==generation)return;
    signedIn(id,name,address,magic);
    stop();
    const version=++revision;
    try{
     const amounts=await wallet.getBalance();
     if(version===revision)coins=BigInt(amounts.find(asset=>asset.unit==='lovelace')?.quantity??'0');
    }catch{if(version===revision)coins=undefined}finally{if(version===revision)draw()}
   }catch(e){
    if(attempt===generation)status(e instanceof Error&&e.message==='network'?copy('Selecciona Preprod.','Select Preprod.'):copy('Acceso cancelado o no disponible.','Access cancelled or unavailable.'));
   }finally{if(attempt===generation)stop()}
  };
 }
 if(!list.children.length)list.textContent=copy('No se detectaron wallets Cardano.','No Cardano wallets detected.');
}
const sharedGateway=['gateway.irys.xyz','testnet-gateway.irys.xyz'].includes(location.hostname);
export function bindAccess(){
 if(location.origin==='http://127.0.0.1:5173')return;

 start();
 const d=dialog();
 function open(){
  status('');
  if(!active)scan();
  (el('funding') as HTMLDialogElement).close();
  if(d.open){d.close();return}
  d.show();place(d);if(active)void refresh();
 }
 el('account-access').onclick=()=>{pending='';open()};
 el('start-real').onclick=open;
 for(const [id,intent] of [['sell','personal-connect'],['buy','personal-pay'],['pool-open','pool-support']]){
  el(id).onclick=()=>{
   if(active){el(intent).click();return}
   pending=intent;
   if(!d.open)open();
  };
 }
 el('read-bill').onclick=async()=>{
  try{
   const url=new URL((el('bill-url') as HTMLInputElement).value);
   if(url.origin!==location.origin||url.pathname!==location.pathname)throw Error();
   readRequest(url.hash);
   if(location.hash===url.hash)window.dispatchEvent(new HashChangeEvent('hashchange'));
   else location.hash=url.hash;
  }catch{el('role-guide').textContent=copy('Revisa el enlace de cobro.','Check the payment link.')}
 };
 el('personal-pay').onclick=async()=>{
  if(!active)return;
  d.close();
  const saved=sessionStorage.getItem('ms:checkout-link');
  if(!(el('recover-payment') as HTMLInputElement).value){
   showView('overview');el('bill-entry').hidden=false;
   el('role-guide').textContent=copy('Pega el enlace de otro comercio o busca una factura pública.','Paste a store link or browse public invoices.');
   const bill=el('bill-url') as HTMLInputElement;
   if(saved){
    try{
     readRequest(saved);
     bill.value=new URL(saved,location.href).href;
     el('role-guide').textContent=copy('Última factura de esta pestaña. Revisa el enlace o pega otro. Verificar no mueve fondos.','Last invoice in this tab. Review the link or paste another. Verification moves no funds.','Última fatura desta aba. Confira o link ou cole outro. Verificar não move fundos.','Последний счёт в этой вкладке. Проверьте ссылку или вставьте другую. Проверка не списывает средства.');
    }catch{sessionStorage.removeItem('ms:checkout-link')}
   }
   bill.focus();bill.select();return;
  }
  try{
   const engine=await import('../settlement/controller');
   if(await engine.openBuyer())sessionStorage.removeItem('ms:checkout-link');
   (el('recover-payment') as HTMLInputElement).value='';
   if(active?.id==='google'&&coins===0n)el('top-up').click();
  }catch(e){(await import('../../app/view')).status(String(e),true)}
 };
 for(const id of ['account-box','funding']){
  const panel=el(id) as HTMLDialogElement;
  document.addEventListener('pointerdown',event=>{
   if((el('review-dialog') as HTMLDialogElement).open)return;
   if(panel.open&&event.target instanceof Node&&!panel.contains(event.target)&&!el('account-access').contains(event.target)&&el('connecting').hidden)panel.close();
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.open)panel.close()});
  window.addEventListener('resize',()=>{if(panel.open)place(panel)});
 }

 for(const button of document.querySelectorAll<HTMLElement>('[data-connect-shortcut],#connect')){
  button.addEventListener('click',event=>{event.stopImmediatePropagation();if(active)void activate();else open()},true);
 }
 el('cancel-login').onclick=()=>{stop();status('')};
 d.addEventListener('close',()=>{pending='';stop();status('')});
 el('scan').onclick=scan;
 el('logout-access').onclick=end;
 el('access-address').onclick=()=>el('copy-user').click();
 if(!sharedGateway)window.addEventListener('storage',e=>{if(e.key===sessionKey||e.key===null){reset();location.reload()}});
 window.setInterval(()=>{if(!document.hidden&&active&&dialog().open)void refresh()},35000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&active)void refresh()});
 el('provider-mode').addEventListener('change',()=>void refresh());
 if(!sharedGateway)void restore();
 window.addEventListener('merchant-funds-updated',async()=>{
  await refresh();
  if(!coins||active?.id!=='google')return;
  if((el('funding') as HTMLDialogElement).open)window.dispatchEvent(new Event('merchant-balance-ready'));
  if(afterGrant&&coins<12000000n){
   (await import('../settlement/controller')).refreshSocial();
   return;
  }
  if(afterGrant){
   const action=afterGrant;afterGrant='';
   if((el('funding') as HTMLDialogElement).open){
    (el('funding') as HTMLDialogElement).close();el(action).click();
   }
  }else{
   const engine=await import('../settlement/controller');
   await engine.refreshSocial();
  }
 });
 el('copy-user').onclick=async()=>{
  try{await navigator.clipboard.writeText(active!.address);el('copy-user').textContent='✓';setTimeout(()=>el('copy-user').textContent='⧉',1600)}
  catch{getSelection()?.selectAllChildren(el('access-address'))}
 };
 el('personal-connect').onclick=async()=>{
  if(!active)return;
  if(active.id==='google'&&coins===0n){afterGrant='personal-connect';el('top-up').click();return;}
  d.close();document.body.dataset.audience='seller';el('bill-entry').hidden=true;el('role-guide').textContent='';showView('setup');
  await activate();
  (await import('../settlement/controller')).merchantHome();
 };
 window.addEventListener('focus',()=>{if(d.open&&!active&&el('connecting').hidden)scan()});
 document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',draw));
 window.addEventListener('pagehide',()=>{stop();reset()});
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
}

async function restore(){
 const raw=localStorage.getItem(sessionKey);
 if(!raw)return;
 const stamp=generation;
 try{
  const v=JSON.parse(raw);
  if(!Number.isSafeInteger(v.until)||v.until<=now()||v.until>now()+900)return;
  if(v.wallet){
   const w=(window as any).cardano?.[v.wallet];
   if(!w||!await w.isEnabled?.())return;
   const {BrowserWallet}=await import('@meshsdk/core');
   const {wallet:api,magic}=await openTestWallet(v.wallet,BrowserWallet);
   if(!v.address?.startsWith('addr_test1')||await api.getChangeAddress()!==v.address||generation!==stamp||active||localStorage.getItem(sessionKey)!==raw)return;
   restoring=true;
   try{signedIn(v.wallet,String(w.name||v.wallet),v.address,magic)}finally{restoring=false}
  }else{
   if(!resume(raw,client,now(),(id:string)=>localStorage.getItem('ms:device:'+id)))return;
   const key=await (await import('./device.mjs')).deviceKey(v.id,true);
   if(key.address!==v.address||generation!==stamp||active||localStorage.getItem(sessionKey)!==raw||v.until<=now())return;
   account=key;until=v.until;expire();
   signedIn('google','Google',key.address);
  }
  void refresh();
 }catch{status('')}
}

export function place(d:HTMLDialogElement){
 const box=el('account-access').getBoundingClientRect();
 d.style.top=Math.min(Math.max(10,box.bottom+9),innerHeight*.24)+'px';
 d.style.right=Math.max(10,innerWidth-box.right)+'px';
}
