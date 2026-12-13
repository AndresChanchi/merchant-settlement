import {element as el} from '../../app/view';
import {currentUser,place} from './access';
import {endpoint,request} from './sponsor.mjs';
const text=(es:string,en:string)=>document.documentElement.lang==='es'?es:en;
const query=new URLSearchParams(location.search);
const pinned=import.meta.env.VITE_COMMUNITY_POOL?.trim();
const relay=endpoint(import.meta.env.VITE_SPONSOR_URL?.trim(),location.origin);
let ref=pinned||query.get('pool')||localStorage.getItem('ms:pool')||'';
const target=query.get('grant')||'';
let working=false;
let pollGeneration=0;
const sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
const automatic=()=>!!pinned&&!!relay&&ref===pinned;
export function bindFunding(){
 const panel=el('funding') as HTMLDialogElement;
 const result=el('fund-result');
 const auto=el('sponsor-claim') as HTMLButtonElement;
 const refresh=el('sponsor-status') as HTMLButtonElement;
 const link=el('sponsor-tx') as HTMLAnchorElement;
 const advanced=el('pool-advanced') as HTMLDetailsElement;
 let next:number|null=null;
 const write=(s:string)=>{result.textContent=s};
 const share=async(address?:string)=>{
  const link=new URL(location.pathname,location.origin);
  link.searchParams.set('pool',ref);
  if(address)link.searchParams.set('grant',address);
  try{await navigator.clipboard.writeText(link.href);write(address?text('Enlace copiado. Compártelo con un ejecutor. Aún no se ha enviado dinero.','Copied. Share with a relay. No funds sent yet.'):text('Enlace copiado','Link copied'))}
  catch{write(link.href)}
 };
 function render(){
  el('sponsor-ui').hidden=!automatic();
  if(!automatic())advanced.open=true;
  el('pool-request').hidden=el('pool-copy-link').hidden=!ref;
  el('pool-execute').hidden=!ref||!/^addr_test1[a-z0-9]{50,115}$/.test(target)||query.get('pool')!==ref;
  el('pool-fund').textContent=ref?text('Aportar 13 tADA','Contribute 13 tADA'):text('Crear fondo con 23 tADA','Start fund with 23 tADA');
  el('pool-copy').textContent=ref?text('Dos ayudas por clave de pago.','Two grants per payment key.'):
   text('Sin fondo configurado. 10 tADA quedan bloqueados y 13 cubren una ayuda.','No pool selected. 10 tADA are locked and 13 cover one grant.');
  if(ref)el('pool-copy').append(' · '+ref.slice(0,10)+'…'+ref.slice(-6));
  if(!el('pool-execute').hidden)el('pool-copy').append(' · '+target);
  el('pool-advanced-summary').textContent=text('Fondo comunitario y opciones alternativas','Community fund and alternative options');
  refresh.textContent=text('Consultar estado','Check status');
  auto.textContent=next===2?text('Solicitar segunda ayuda de 12 tADA','Request second 12 tADA grant'):text('Recibir 12 tADA de prueba','Get 12 test ADA');
  auto.disabled=working||next===null;
  refresh.disabled=working;
 }
 async function showReceipt(r:any,id:number,address:string){
  if(id!==pollGeneration||!panel.open||currentUser()?.address!==address)return;
  next=r.next??null;
  link.hidden=!r.hash;
  if(r.hash){link.href='https://preprod.cardanoscan.io/transaction/'+r.hash;link.textContent=text('Ver transacción','View transaction');}
  if(r.state==='ready')write(text('No necesitas ADA para solicitar la ayuda.','You do not need ADA to request a grant.'));
  if(r.state==='pending')write(text('Enviada o pendiente de reconciliación. No se repetirá automáticamente.','Submitted or awaiting reconciliation. It will not repeat automatically.'));
  if(r.state==='confirmed'){
   next=null;
   write(text('El ejecutor respondió. Comprobando los fondos en Cardano…','Relay responded. Checking funds on Cardano…'));
   const {checkCredit,historicalCredit}=await import('../settlement/controller');
   let found=false;
   for(let attempt=0;attempt<4;attempt++){
    if(attempt)await sleep(2500);
    if(id!==pollGeneration||!panel.open||currentUser()?.address!==address)return;
    found=await checkCredit(address,r.hash);
    if(id!==pollGeneration||!panel.open||currentUser()?.address!==address)return;
    if(found)break;
   }
   if(!found){
    const past=await historicalCredit(address,r.hash);
    if(id!==pollGeneration||!panel.open||currentUser()?.address!==address)return;
    if(past){
     next=r.next;
     write(text('La ayuda llegó. Parte del saldo pudo haberse utilizado.','The grant arrived. Some funds may have been spent.'));
     window.dispatchEvent(new Event('merchant-funds-updated'));
     return;
    }
    write(text('No se ven ambas salidas disponibles. Pueden estar gastadas o pendientes de indexación. Revisa la transacción.','Both outputs are not available. They may be spent or still indexing. Check the transaction.'));
    return;
   }
   next=r.next;
   write(text('Cardano confirmó 12 tADA disponibles. Puedes continuar.','Cardano shows 12 test ADA available. You can continue.'));
   window.dispatchEvent(new Event('merchant-funds-updated'));
  }
  if(r.state==='external'){write(text('El ledger registra '+r.count+' ayuda(s), incluso desde otros ejecutores.','The ledger records '+r.count+' grant(s), including from other executors.'));window.dispatchEvent(new Event('merchant-funds-updated'));}
  if(r.state==='failed')write(text('La ejecución falló. Consulta el recibo; no se reenviará automáticamente.','Execution failed. Check the receipt; it will not be retried automatically.'));
  if(r.state==='other_address')write(text('Esta clave ya solicitó ayuda en otra dirección.','This key already requested a grant at another address.'));
 }
 async function interact(slot?:number,first=false){
  const user=currentUser();if(working||!automatic()||!user||!relay||!pinned)return;
  const id=++pollGeneration;working=true;render();
  try{
   write(slot?text('Solicitando ayuda…','Requesting grant…'):text('Consultando fondo…','Checking fund…'));
   let r=await request(relay,pinned,user.address,slot);
   if(id!==pollGeneration||currentUser()?.address!==user.address)return;
   if(first&&r.state==='ready'&&panel.open){
    write(text('Solicitando ayuda…','Requesting grant…'));
    r=await request(relay,pinned,user.address,1);
    if(id!==pollGeneration||currentUser()?.address!==user.address)return;
   }
   await showReceipt(r,id,user.address);
   for(let i=0;i<20&&r.state==='pending'&&panel.open;i++){
    await sleep(4000);if(id!==pollGeneration||currentUser()?.address!==user.address||!panel.open)return;
    r=await request(relay,pinned,user.address,undefined);
    if(id!==pollGeneration||currentUser()?.address!==user.address)return;
    await showReceipt(r,id,user.address);
   }
  }catch(e){if(id===pollGeneration){next=null;write(text('No se pudo confirmar. Consulta el estado antes de solicitar otra ayuda. ','Could not confirm. Check status before requesting another grant. ')+(e instanceof Error?e.message:''));}}
  finally{if(id===pollGeneration){working=false;render();}}
 }
 function open(support=false){
  (el('account-box') as HTMLDialogElement).close();next=null;link.hidden=true;write('');
  render();advanced.open=support||!automatic()||!!target;panel.show();place(panel);
  if(automatic()&&!support)void interact(undefined,true);
 }
 el('top-up').onclick=()=>open();
 el('pool-support').onclick=()=>open(true);
 auto.onclick=()=>{if(next!==null)void interact(next)};
 refresh.onclick=()=>void interact();
 panel.addEventListener('close',()=>{pollGeneration++;working=false;next=null;});
 window.addEventListener('merchant-logout',()=>{pollGeneration++;working=false;next=null;if(panel.open)panel.close();});
 el('faucet').onclick=async()=>{
  try{await navigator.clipboard.writeText(currentUser()!.address)}
  catch{write(currentUser()!.address)}
 };
 el('pool-copy-link').onclick=()=>share();
 el('pool-request').onclick=()=>share(currentUser()!.address);
 for(const id of ['pool-fund','pool-execute'])el(id).onclick=async()=>{
  if(working||!currentUser())return;
  working=true;
  write(text('Preparando la transacción…','Building transaction…'));
  try{
   const {poolTransaction}=await import('../settlement/controller');
   const receipt=await poolTransaction(ref,currentUser()!,id==='pool-execute'?target:undefined);
   if(!receipt){write('');return}
   if(!ref){ref=receipt.ref;localStorage.setItem('ms:pool',ref)}
   render();
   write(text('Enviada. Comprueba la inclusión antes de continuar. ','Submitted. Check inclusion before continuing. ')+receipt.hash);
  }catch(e){write(e instanceof Error?e.message:'Preprod')}
  finally{working=false;render();if(!panel.open&&result.textContent&&!(el('account-box') as HTMLDialogElement).open){panel.show();place(panel)}}
 };
 if(target)el('pool-open').textContent=text('Revisar solicitud de fondos','Review grant request');
}
