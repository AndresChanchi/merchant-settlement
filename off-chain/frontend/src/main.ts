import {welcome} from './features/welcome/scene';
import './features/welcome/scene.css';
import './app/styles.css';
import './features/access/access.css';
import {bindAccess} from './features/access/access';
import {route,share} from './features/settlement/share';
import {bindRoleDemo} from './features/role-demo/client';
import {applyLanguage,setLanguage,t} from './shared/i18n';
import {note,copyNotes,clearNotes,safeError} from './shared/diagnostics';
import {element,renderView,showView,status} from './app/view';
import {current,journal,encode,restoreJournal} from './features/deployment/journal';
import {bindFunding} from './features/access/funding';
let engine:Promise<typeof import('./features/settlement/controller')>|undefined;
let loading=false;
const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const mode=element('provider-mode') as HTMLSelectElement;
const publicEndpoint=import.meta.env.VITE_PUBLIC_PREPROD_ENDPOINT?.trim();
(mode.querySelector('option[value=local]') as HTMLOptionElement).disabled=!local;
(mode.querySelector('option[value=public]') as HTMLOptionElement).disabled=!publicEndpoint;
(mode.querySelector('option[value=koios]') as HTMLOptionElement).disabled=false;
mode.value=local&&import.meta.env.VITE_LOCAL_DEMETER==='1'?'local':publicEndpoint?'public':'koios';
if(publicEndpoint==='/api/blockfrost/api/v0'){mode.closest('label')?.setAttribute('hidden','');}
function modeUI(){element('provider-secret').hidden=!['demeter','blockfrost'].includes(mode.value);}
mode.addEventListener('change',()=>{(element('provider-key') as HTMLInputElement).value='';modeUI();});modeUI();
const root=document.documentElement;root.dataset.theme=localStorage.getItem('ms:theme')??'dark';
function setThemeLabel(){element('theme').setAttribute('aria-label',t('theme'));element('theme').title=t('theme');}
element('theme').addEventListener('click',()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';localStorage.setItem('ms:theme',root.dataset.theme);});
document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach(b=>b.addEventListener('click',()=>{setLanguage(b.dataset.lang!);renderView();setThemeLabel();}));
document.querySelectorAll<HTMLElement>('[data-view]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();showView(b.dataset.view!);}));
window.addEventListener('hashchange',route);
document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(b=>b.addEventListener('click',async()=>{if(loading)return;try{if(b.id==='connect'&&!local&&mode.value!=='public'&&mode.value!=='koios'&&!(element('provider-key') as HTMLInputElement).value.trim()){status(t('publicUnavailable'),true);return;}if(!engine){loading=true;status(t('loading'));note('info',t('loading'));engine=import('./features/settlement/controller');}const module=await engine;loading=false;await module.dispatch(b.id);}catch(e){loading=false;engine=undefined;note('error',safeError(e));status(t('rejected')+' '+safeError(e),true);}}));
document.querySelectorAll<HTMLElement>('[data-connect-shortcut]').forEach(b=>b.addEventListener('click',()=>element('connect').click()));
element('dismiss-status').addEventListener('click',()=>{if(!journal.pending)element('statusbar').hidden=true;});
element('copy').addEventListener('click',async()=>status(t(await copyNotes()?'copied':'copyFallback')));element('clear').addEventListener('click',clearNotes);
element('copy-address').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(element('copy-address').dataset.address??'');status(t('copied'));}catch{status(t('copyFallback'));}});
element('review-toggle').addEventListener('click',()=>{const body=element('review-body');body.hidden=!body.hidden;element('review-toggle').textContent=t(body.hidden?'reviewData':'hideReviewData');});
function download(name:string,text:string){const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
element('backup').addEventListener('click',()=>download('merchant-preprod-journal.json',encode(journal)+'\n'));
const picker=element('journal-file') as HTMLInputElement;element('restore').addEventListener('click',()=>picker.click());picker.addEventListener('change',async()=>{try{const file=picker.files?.[0];if(!file)return;if(file.size>2_000_000)throw new Error('Journal backup too large');restoreJournal(await file.text());note('info','Journal imported; on-chain checks remain required');renderView();}catch(e){note('error',safeError(e));status(safeError(e),true);}finally{picker.value='';}});
applyLanguage();welcome();setThemeLabel();bindFunding();bindRoleDemo();bindAccess();renderView();share();route();note('info',`UI ready; journal confirmed=${journal.confirmed.history.length}; pending=${journal.pending?.txId??'none'}`);

import './features/welcome/checkout.css';
import {destination} from './features/welcome/guide.mjs';
import {currentUser} from './features/access/access';
const customer=element('customer') as HTMLInputElement;
function guide(){
 const es=document.documentElement.lang==='es';
 element('paste-customer').textContent=es?'Pegar dirección del cliente':root.lang==='pt'?'Colar endereço do cliente':root.lang==='ru'?'Вставить адрес покупателя':'Paste customer address';
 const out=element('customer-check');
 try{
  const to=destination(customer.value,currentUser()?.address);
  out.textContent=(es?'Destino pendiente de revisión · ':root.lang==='pt'?'Conferir destinatário · ':root.lang==='ru'?'Проверьте адрес · ':'Review recipient · ')+to.slice(0,12)+'…'+to.slice(-8);
  customer.value=to;
 }catch{out.textContent=customer.value?(es?'Usa otra dirección de prueba.':root.lang==='pt'?'Use outro endereço de teste.':root.lang==='ru'?'Укажите другой адрес.':'Use another test address.'):''}
}
element('paste-customer').onclick=async()=>{
 try{customer.value=await navigator.clipboard.readText();guide()}
 catch{customer.focus()}
};
customer.oninput=guide;
document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',guide));
guide();
import {bindCustomers} from './features/welcome/customers';
bindCustomers();

function labels(){
 const es=root.lang==='es';
 const items:Record<string,string[]>={
  'new-store':['+ Comercio','+ Store'],'new-bill':['+ Factura','+ Invoice'],
  'lookup':['Comercios en Preprod →','Stores on Preprod →'],
  'directory-note':['Comercios registrados','Registered stores'],
  'return-home':['← Volver al inicio','← Back home'],
  'references':['Identificadores','Identifiers']
 };
 const extra:Record<string,string[]>={pt:['+ Loja','+ Fatura','Lojas na Preprod →','Lojas registradas','← Voltar','Identificadores'],ru:['+ Магазин','+ Счёт','Магазины Preprod →','Всего магазинов','← Назад','Идентификаторы']};
 Object.entries(items).forEach(([id,names],n)=>element(id).textContent=extra[root.lang]?.[n]??names[es?0:1]);
}
labels();
document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',labels));
async function storeCount(){
 if(location.hash==='#stores')await (await import('./features/settlement/controller')).market();
}
window.addEventListener('hashchange',storeCount);
void storeCount();

import {bindDesk} from './features/finance/desk';
bindDesk();

const locale=element('locale');
function languageLabel(){locale.textContent=root.lang.toUpperCase()+' ▾'}
languageLabel();
document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>{
 languageLabel();locale.closest('details')!.open=false;locale.focus();
}));
document.addEventListener('pointerdown',e=>{if(!locale.parentElement!.contains(e.target as Node))locale.closest('details')!.open=false});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&locale.closest('details')!.open){locale.closest('details')!.open=false;locale.focus()}});
element('to-bill').onclick=()=>showView(current().account?'checkout':'setup');
