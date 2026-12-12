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
function status(message:string){
 const node=el('auth-status');
 node.hidden=!message;
 node.textContent=message;
}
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
  button.disabled=true;
  try{
   const redirect=new URL('auth/callback.html',location.origin+location.pathname).href;
   const auth=await authorize(client,redirect);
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
     if(popup.closed||Date.now()>deadline){finish();reject(Error('OAuth'))}
    },1000);
    window.addEventListener('message',receive);
    popup.location.replace(auth.url);
   });
   status(copy('Recuperando cuenta de prueba…','Opening test account…'));
   const api=await import('./passkey.mjs');
   const data=await exchange(auth,reply,secret);
   let key;
   try{key=await api.derive(data.id,data.secret)}finally{data.secret.fill(0)}
   const pin='ms:drive:'+data.id;
   const prior=localStorage.getItem(pin);
   if(prior&&prior!==key.address)throw Error('Address mismatch');
   localStorage.setItem(pin,key.address);
   account=key;
   until=data.until;
   window.setTimeout(end,(until-now())*1000);
   slot.hidden=true;
   const badge=el('account-access');
   badge.textContent=key.address.slice(0,12)+'…'+key.address.slice(-5);
   badge.hidden=false;
   el('access-address').textContent=key.address;
   el('personal').hidden=false;
   el('login-info').textContent=copy('Preprod · Respaldo en Google Drive','Preprod · Google Drive backup');
   status('');
   el('funding').scrollIntoView({block:'center'});
  }catch(e){
   const reason=e instanceof Error&&/^(HTTP [0-9]{3}|OAuth|Address mismatch|Missing backup|Check Drive|Drive conflict|Drive permission)$/.test(e.message)?e.message:'OAuth / Drive';
   status(copy('Revisa el callback y Drive. ','Check callback and Drive. ')+reason);
  }finally{button.disabled=false;popup.close()}
 };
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
 start();
}
