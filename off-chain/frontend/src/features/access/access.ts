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
 reset();
 location.reload();
}
function status(message:string){el('login-info').textContent=message}
const copy=(es:string,en:string)=>document.documentElement.lang==='es'?es:en;
const secret=(import.meta.env.VITE_GOOGLE_CLIENT_SECRET??'').trim();
function start(){
 const slot=el('google-button');
 const button=document.createElement('button');
 button.type='button';
 button.textContent='Google';
 button.className='google-entry';
 slot.replaceChildren(button);
 button.onclick=async()=>{
  if(!client||!secret){status(copy('Configura Google y recompila.','Configure Google and rebuild.'));return}
  const popup=window.open('about:blank','_blank','popup,width=500,height=650');
  if(!popup){status(copy('Permite ventanas emergentes.','Allow popups.'));return}
  const attempt=begin(()=>popup.close());
  try{
   const redirect=new URL('auth/callback.html',location.origin+location.pathname).href;
   const auth=await authorize(client,redirect);
   if(attempt!==generation)return;
   const reply=await new Promise((resolve,reject)=>{
    const deadline=Date.now()+300000;
    function finish(){
     window.removeEventListener('message',receive);
     clearInterval(poll);
    }
    function receive(event:MessageEvent){
     if(event.origin!==location.origin||event.source!==popup||event.data?.state!==auth.flow.state)return;
     finish();
     resolve(event.data);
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
   try{key=await api.derive(data.id,data.secret)}finally{data.secret.fill(0)}
   if(attempt!==generation)return;
   const pin='ms:drive:'+data.id;
   const prior=localStorage.getItem(pin);
   if(prior&&prior!==key.address)throw Error('Address mismatch');
   localStorage.setItem(pin,key.address);
   account=key;
   until=data.until;
   window.setTimeout(end,(until-now())*1000);
   signedIn('google','Google',key.address);
   void refresh();
  }catch(e){
   if(attempt!==generation||e instanceof Error&&e.message==='OAuth')return;
   status(copy('Revisa la URI autorizada, Drive y los permisos. ','Check redirect URI, Drive and permissions. ')+new URL('auth/callback.html',location.href).href);
  }finally{if(attempt===generation)stop();popup.close()}
 };
}
let generation=0, ticker=0, revision=0;
let cancel=()=>{};
let active:{id:string,name:string,address:string}|undefined;
let coins:bigint|undefined;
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
  el('elapsed').textContent=seconds<15?copy('Esperando autorización','Waiting for approval')+' · '+seconds+' s':
   copy('Está tardando. Revisa la ventana abierta.','Taking longer. Check the open window.')+' '+seconds+' s';
 }
 tick();ticker=window.setInterval(tick,1000);
 return generation;
}
function draw(){
 if(!active)return;
 const balance=balanceLabel(coins,document.documentElement.lang);
 el('balance').textContent=balance;
 el('account-access').textContent=active.name+' · '+balance;
}
function signedIn(id:string,name:string,address:string){
 active={id,name,address};
 const picker=el('recipient') as HTMLSelectElement;
 picker.replaceChildren(new Option(name,id,true,true));
 el('account-access').removeAttribute('data-i18n');
 el('account-name').textContent=name;
 el('guest').hidden=true;
 el('personal').hidden=false;
 el('access-address').textContent=address;
 (el('explore-user') as HTMLAnchorElement).href='https://preprod.cardanoscan.io/address/'+address;
 draw();
}
async function refresh(){
 const previous=active;
 if(!previous)return;
 const version=++revision;
 el('balance').textContent=copy('Consultando saldo…','Checking balance…');
 try{
  const engine=await import('../settlement/controller');
  const value=await engine.balanceFor(previous.id,previous.address);
  if(version===revision)coins=value;
 }catch{if(version===revision)coins=undefined}
 if(version===revision)draw();
}
function scan(){
 const list=el('wallet-list');
 list.replaceChildren();
 for(const [id,name] of providers((window as any).cardano)){
  const button=document.createElement('button');
  button.textContent=name;
  list.append(button);
  button.onclick=async()=>{
   const attempt=begin();
   try{
    const {BrowserWallet}=await import('@meshsdk/core');
    if(attempt!==generation)return;
    const wallet=await BrowserWallet.enable(id);
    if(attempt!==generation)return;
    if(await wallet.getNetworkId()!==0)throw Error('network');
    const address=await wallet.getChangeAddress();
    if(!address.startsWith('addr_test1'))throw Error('network');
    if(attempt!==generation)return;
    signedIn(id,name,address);
    stop();
    const version=++revision;
    try{
     const amounts=await wallet.getBalance();
     if(version===revision)coins=BigInt(amounts.find(asset=>asset.unit==='lovelace')?.quantity??'0');
    }finally{draw()}
   }catch(e){
    if(attempt===generation)status(e instanceof Error&&e.message==='network'?copy('Selecciona Preprod.','Select Preprod.'):copy('Acceso cancelado o no disponible.','Access cancelled or unavailable.'));
   }finally{if(attempt===generation)stop()}
  };
 }
 if(!list.children.length)list.textContent=copy('No se detectaron wallets Cardano.','No Cardano wallets detected.');
}
export function bindAccess(){
 if(location.origin==='http://127.0.0.1:5173')return;
 start();
 const d=dialog();
 function open(){
  status('');
  if(!active)scan();
  d.showModal();
 }
 el('account-access').onclick=open;
 el('start-real').onclick=open;
 for(const button of document.querySelectorAll<HTMLElement>('[data-connect-shortcut],#connect')){
  button.addEventListener('click',event=>{event.stopImmediatePropagation();open()},true);
 }
 el('cancel-login').onclick=()=>{stop();status('')};
 d.addEventListener('close',()=>{stop();status('')});
 el('scan').onclick=scan;
 el('logout-access').onclick=end;
 el('refresh-user').onclick=refresh;
 el('copy-user').onclick=async()=>{
  try{await navigator.clipboard.writeText(active!.address);el('copy-user').textContent=t('copied')}
  catch{getSelection()?.selectAllChildren(el('access-address'))}
 };
 el('personal-connect').onclick=async()=>{
  if(!active)return;
  d.close();showView('setup');
  const engine=await import('../settlement/controller');
  await engine.dispatch(active.id==='google'?'social':'connect');
 };
 window.addEventListener('focus',()=>{if(d.open&&!active&&el('connecting').hidden)scan()});
 document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',draw));
 window.addEventListener('pagehide',()=>{stop();reset()});
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
}
