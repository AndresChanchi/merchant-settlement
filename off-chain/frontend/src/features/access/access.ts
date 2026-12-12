import {decode} from './identity.mjs';
import {element as el,showView} from '../../app/view';
import {t} from '../../shared/i18n';

const client=(import.meta.env.VITE_GOOGLE_CLIENT_ID??'').trim();
const now=()=>Math.floor(Date.now()/1000);
type Keys=Awaited<ReturnType<typeof import('./passkey.mjs').derive>>;
type GIS={
 initialize(o:{client_id:string;nonce:string;ux_mode:'popup';callback:(r:{credential:string})=>void}):void;
 renderButton(el:HTMLElement,options:object):void;
};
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
function status(message:string){
 const node=el('auth-status');
 node.hidden=!message;
 node.textContent=message;
}
const copy=(es:string,en:string)=>document.documentElement.lang==='es'?es:en;
async function request(route:string,body:object){
 const res=await fetch('/api/google/'+route,{
  method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
  headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
  signal:AbortSignal.timeout(25000)
 });
 if(!res.ok)throw Error('Identity service unavailable');
 return res.json();
}
async function start(){
 if(!client){status(t('configNeeded'));return}
 const slot=el('google-button');
 const flow=await request('begin',{});
 if(flow.client!==client||flow.redirect!==location.origin+'/')throw Error();
 const tag=document.createElement('script');
 tag.src='https://accounts.google.com/gsi/client';
 tag.referrerPolicy='strict-origin-when-cross-origin';
 tag.onerror=()=>status(t('loginFailed'));
 let consumed=false;
 tag.onload=()=>{
  const google=(window as unknown as {google:{accounts:{id:GIS}}}).google.accounts.id;
  google.initialize({client_id:client,nonce:flow.nonce,ux_mode:'popup',callback:async result=>{
   if(consumed)return;
   consumed=true;
   slot.hidden=true;
   status(copy('Abriendo tu cuenta…','Opening your account…'));
   try{
    const [data,api]=await Promise.all([
     request('open',{state:flow.state,token:result.credential}),
     import('./passkey.mjs')
    ]);
    const secret=decode(data.secret);
    delete data.secret;
    let key;
    try{key=await api.derive(data.id,secret)}finally{secret.fill(0)}
    if(key.address!==data.address||!Number.isSafeInteger(data.until)||data.until<=now())throw Error();
    const pin='ms:google:v1:'+data.id;
    const previous=localStorage.getItem(pin);
    if(previous&&previous!==key.address)throw Error();
    localStorage.setItem(pin,key.address);
    account=key;
    until=data.until;
    window.setTimeout(end,(until-now())*1000);
    const button=el('account-access');
    button.textContent=key.address.slice(0,12)+'…'+key.address.slice(-5);
    button.hidden=false;
    el('access-address').textContent=key.address;
    el('personal').hidden=false;
    el('login-info').textContent=copy('Preprod · El operador puede recuperar esta cuenta.','Preprod · The operator can recover this account.');
    status(data.funding.status==='queued'?copy('Patrocinio solicitado · pendiente de verificación','Sponsorship requested · awaiting verification'):'');
   }catch{
    status(copy('No se pudo abrir la cuenta. Recarga para reintentar.','Could not open account. Reload to retry.'));
   }
  }});
  google.renderButton(slot,{theme:'outline',size:'medium',shape:'pill',type:'standard',text:'signin_with'});
 };
 document.head.append(tag);
}
export function bindAccess(){
 if(location.origin==='http://127.0.0.1:5173')return;
 const d=el('account-box') as HTMLDialogElement;
 el('account-access').onclick=()=>d.showModal();
 el('close-access').onclick=()=>d.close();
 el('logout-access').onclick=end;
 el('personal-connect').onclick=async()=>{
  if(!social())return end();
  d.close();
  if(document.body.dataset.view==='overview')showView('setup');
  const engine=await import('../settlement/controller');
  await engine.dispatch('social');
 };
 window.addEventListener('pagehide',reset);
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 void start().catch(()=>status(copy('Acceso de Google no disponible.','Google sign-in unavailable.')));
}
