import {challenge,authenticate} from './identity.mjs';
import {element as el,showView} from '../../app/view';
import {t} from '../../shared/i18n';

const client=(import.meta.env.VITE_GOOGLE_CLIENT_ID??'').trim();
const now=()=>Math.floor(Date.now()/1000);
type Login={id:string;until:number};
type Keys=Awaited<ReturnType<typeof import('./passkey.mjs').unlock>>;
type GIS={initialize(o:{client_id:string;nonce:string;ux_mode:'popup';callback:(r:{credential:string})=>void}):void;renderButton(el:HTMLElement,options:object):void};
let account:Keys|undefined,identity:Login|undefined,timer=0;
const info=(msg:string)=>el('login-info').textContent=msg;
export function social(){return identity&&identity.until>now()?account:undefined}
function reset(){
 identity=undefined;account=undefined;clearTimeout(timer);
 window.dispatchEvent(new Event('merchant-logout'));
}
function end(){
 reset();
 location.reload();
}
async function start(){
 if(!client){info(t('configNeeded'));return}
 const flow=await challenge(client,location.origin+'/');
 const tag=document.createElement('script');
 tag.src='https://accounts.google.com/gsi/client';
 tag.referrerPolicy='strict-origin-when-cross-origin';
 tag.onerror=()=>info(t('loginFailed'));
 let consumed=false;
 tag.onload=()=>{
  const google=(window as unknown as {google:{accounts:{id:GIS}}}).google.accounts.id;
  google.initialize({client_id:client,nonce:flow.nonce,ux_mode:'popup',callback:async result=>{
   if(consumed)return;
   consumed=true;
   el('google-button').replaceChildren();
   try{
    identity=await authenticate(result.credential,flow,client,location.origin+'/');
    timer=window.setTimeout(end,(identity.until-now())*1000);
    el('key-actions').hidden=false;
    el('new-key').hidden=!!localStorage.getItem('ms:pin:'+identity.id);
    info(t('useOriginal'));
   }catch{info(t('loginFailed'))}
  }});
  google.renderButton(el('google-button'),{theme:'outline',size:'large',shape:'pill',type:'standard'});
 };
 document.head.append(tag);
}
async function unlock(enroll:boolean){
 const login=identity;
 if(!login||login.until<=now())return end();
 const buttons=el('key-actions').querySelectorAll('button');
 buttons.forEach(b=>b.disabled=true);
 try{
  const api=await import('./passkey.mjs');
  const key=await api.unlock(login.id,enroll);
  if(identity!==login||login.until<=now())return end();
  const name='ms:pin:'+login.id;
  const pin=localStorage.getItem(name);
  if(pin&&pin!==key.address)throw Error('Different account');
  localStorage.setItem(name,key.address);account=key;
  el('key-actions').hidden=true;
  el('account-access').textContent=key.address.slice(0,12)+'…'+key.address.slice(-5);
  el('access-address').textContent=key.address;
  el('personal').hidden=false;
  info(t('personalInfo'));
 }catch{info(t('keyFailed'))}
 finally{buttons.forEach(b=>b.disabled=false)}
}
export function bindAccess(){
 const d=el('account-box') as HTMLDialogElement;
 el('origin').textContent=location.origin;
 let started=false;
 el('account-access').onclick=()=>{
  d.showModal();
  if(!started){started=true;void start().catch(()=>info(t('loginFailed')))}
 };
 el('close-access').onclick=()=>d.close();
 el('logout-access').onclick=end;
 el('use-key').onclick=()=>void unlock(false);
 el('create-key').onclick=()=>void unlock(true);
 el('personal-connect').onclick=async()=>{
  if(!social())return end();
  d.close();
  if(document.body.dataset.view==='overview')showView('setup');
  const engine=await import('../settlement/controller');
  await engine.dispatch('social');
 };
 window.addEventListener('pagehide',reset);
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
}
