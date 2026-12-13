import {observe} from './tracking.mjs';
import {status} from '../../app/view';
import {providers} from './account.mjs';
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
 let next:number|null=null;
 let supporting=false,version=0;
 const write=(s:string)=>{result.textContent=s};
 const announce=(s:string)=>{write(s);status(s)};
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('ms-preprod-balance'):null;
 const changed=()=>window.dispatchEvent(new Event('merchant-funds-updated'));
 if(channel)channel.onmessage=changed;
 function confirmed(message:string){
  announce(message);changed();channel?.postMessage('refresh');
 }
 const reserve=el('reserve-status');
 const explorer=el('reserve-link') as HTMLAnchorElement;
 const fallback=el('direct-wallet');
 const hint=el('pool-copy');
 const publicPool=el('pool-summary');
 async function update(quiet=false){
  const id=++version;
  const user=currentUser();
  explorer.hidden=true;fallback.replaceChildren();
  if(!ref){reserve.textContent=text('Aún no hay un fondo seleccionado.','No fund selected yet.');return}
  const started=Date.now();
  const say=(m:string)=>{reserve.textContent=m;publicPool.textContent=m;publicPool.hidden=false};
  const tick=()=>{
   const sec=Math.floor((Date.now()-started)/1000);
   if(id!==version)return;
   reserve.classList.toggle('late',sec>=8);
   say((sec<8?text('Consultando fondo','Reading pool'):text('La red está tardando','Network is slow'))+' · '+sec+' s');
  };
  if(!quiet)tick();const timer=quiet?0:window.setInterval(tick,1000);
  try{
   const {inspectPool}=await import('../settlement/controller');
   const x=await inspectPool(ref,user?.address);
   if(id!==version)return;
   const label=text('Fondo comunitario','Community fund')+' · '+x.total+' tADA · '+x.tickets+(x.tickets===1?text(' ayuda disponible',' grant available'):text(' ayudas disponibles',' grants available'));
   say(label);reserve.classList.remove('late');
   if(ref){
    const copy=document.createElement('button');
    copy.type='button';copy.textContent=text('Copiar referencia del fondo','Copy fund reference');
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(ref);copy.textContent='✓'}catch{copy.textContent=ref}};
    reserve.append(' ',copy);
   }
   if(x.left!==null)reserve.append(text(' · Te quedan ',' · Remaining for you ')+x.left+'/2');
   explorer.href='https://preprod.cardanoscan.io/address/'+x.address;
   explorer.textContent=text('Ver fondo en Cardano','View fund on Cardano');explorer.hidden=false;
   if(!panel.open||!user||supporting||!x.tickets||!x.left)return;
   const wallets=providers((window as any).cardano);
   for(const [wallet,name] of wallets){
    if(wallet===user.id)continue;
    const button=document.createElement('button');
    button.textContent=text('Recibir 12 tADA con ','Get 12 test ADA via ')+name;
    button.onclick=async()=>{
     if(working||currentUser()!==user||id!==version)return;
     working=true;button.disabled=true;render();
     write(text('Revisa y firma con la wallet que aporta el colateral.','Review and sign with the wallet providing collateral.'));
     try{
      const api=await import('../settlement/controller');
      const tx=await api.poolTransaction(ref,user,user.address,wallet,3-x.left!);
      if(!tx){write('');return}
      write(text('Enviada. Verificando en Cardano…','Submitted. Checking Cardano…')+' '+tx.hash);
      link.hidden=false;link.href='https://preprod.cardanoscan.io/transaction/'+tx.hash;link.textContent=text('Ver transacción','View transaction');
      status(result.textContent!);
      if(await observe(()=>api.checkCredit(user.address,tx.hash),sleep)){
       confirmed(text('Cardano confirmó 12 tADA.','Cardano confirmed 12 test ADA.'));
      }else announce(text('Pendiente. Comprueba antes de repetir. ','Pending. Check before retrying. ')+tx.hash);
     }catch(e){announce(e instanceof Error?e.message:'Preprod')}
     finally{working=false;button.disabled=false;render()}
    };
    fallback.append(button);
   }
   if(!automatic()&&!fallback.children.length)hint.textContent=text('Sin ejecutor activo. Usa el faucet oficial o abre una wallet de prueba con fondos.','No active executor. Use the official faucet or enable a funded test wallet.');
  }catch{
   if(id===version)say(text('Fondo sin verificar · revisa la red y la referencia ','Unverified pool · check network and reference ')+ref.slice(0,10)+'…');
  }finally{clearInterval(timer)}
 }
 function render(){
  el('sponsor-ui').hidden=!automatic()||supporting;
  el('fund-back').textContent=text('Volver a mi cuenta','Back to account');
  el('pool-execute').hidden=!supporting||!ref||!/^addr_test1[a-z0-9]{50,115}$/.test(target)||query.get('pool')!==ref;
  el('pool-fund').hidden=!supporting;
  el('pool-fund').textContent=ref?text('Aportar 13 tADA','Contribute 13 tADA'):text('Crear fondo con 23 tADA','Start fund with 23 tADA');
  el('faucet').hidden=supporting;
  hint.textContent=supporting?(ref?text('12 tADA para quien recibe y 1 para ejecutar.','12 test ADA for the recipient and 1 for execution.'):text('10 tADA quedan bloqueados. 13 cubren una ayuda.','10 tADA stay locked. 13 fund one grant.')):
   automatic()?'':text('Sin ejecutor automático. Otra wallet con fondos puede firmar la entrega sin cambiar tu sesión.','No automatic executor. A funded wallet can sign the grant without switching accounts.');
  if(!el('pool-execute').hidden)hint.append(' · '+target);
  auto.textContent=next===2?text('Solicitar segunda ayuda de 12 tADA','Request second 12 tADA grant'):text('Recibir 12 tADA de prueba','Get 12 test ADA');
  auto.disabled=working||next===null;
  refresh.disabled=working;
 }
 async function showReceipt(r:any,id:number,address:string){
  if(id!==pollGeneration||currentUser()?.address!==address)return;
  next=r.next??null;
  link.hidden=!r.hash;
  if(r.hash){link.href='https://preprod.cardanoscan.io/transaction/'+r.hash;link.textContent=text('Ver transacción','View transaction');}
  if(r.state==='ready')write(text('No necesitas ADA para solicitar la ayuda.','You do not need ADA to request a grant.'));
  if(r.state==='pending')announce(text('Enviada o pendiente de reconciliación. No se repetirá automáticamente.','Submitted or awaiting reconciliation. It will not repeat automatically.'));
  if(r.state==='confirmed'){
   next=null;
   write(text('El ejecutor respondió. Comprobando los fondos en Cardano…','Relay responded. Checking funds on Cardano…'));
   const {checkCredit,historicalCredit}=await import('../settlement/controller');
   let found=false;
   for(let attempt=0;attempt<4;attempt++){
    if(attempt)await sleep(2500);
    if(id!==pollGeneration||currentUser()?.address!==address)return;
    found=await checkCredit(address,r.hash);
    if(id!==pollGeneration||currentUser()?.address!==address)return;
    if(found)break;
   }
   if(!found){
    const past=await historicalCredit(address,r.hash);
    if(id!==pollGeneration||currentUser()?.address!==address)return;
    if(past){
     next=r.next;
     announce(text('La ayuda llegó. Parte del saldo pudo haberse utilizado.','The grant arrived. Some funds may have been spent.'));
     window.dispatchEvent(new Event('merchant-funds-updated'));
     return;
    }
    announce(text('No se ven ambas salidas disponibles. Pueden estar gastadas o pendientes de indexación. Revisa la transacción.','Both outputs are not available. They may be spent or still indexing. Check the transaction.'));
    return;
   }
   next=r.next;
   confirmed(text('Cardano confirmó 12 tADA disponibles. Puedes continuar.','Cardano shows 12 test ADA available. You can continue.'));
  }
  if(r.state==='external'){write(text('El ledger registra '+r.count+' ayuda(s), incluso desde otros ejecutores.','The ledger records '+r.count+' grant(s), including from other executors.'));window.dispatchEvent(new Event('merchant-funds-updated'));}
  if(r.state==='failed')announce(text('La ejecución falló. Consulta el recibo; no se reenviará automáticamente.','Execution failed. Check the receipt; it will not be retried automatically.'));
  if(r.state==='other_address')write(text('Esta clave ya solicitó ayuda en otra dirección.','This key already requested a grant at another address.'));
 }
 async function interact(slot?:number,first=false){
  const user=currentUser();if(working||!automatic()||!user||!relay||!pinned)return;
  const id=++pollGeneration;working=true;render();
  try{
   if(slot)announce(text('Solicitando ayuda…','Requesting grant…'));else write(text('Consultando fondo…','Checking fund…'));
   let r=await request(relay,pinned,user.address,slot);
   if(id!==pollGeneration||currentUser()?.address!==user.address)return;
   if(first&&r.state==='ready'&&panel.open&&!supporting){
    announce(text('Solicitando ayuda…','Requesting grant…'));
    r=await request(relay,pinned,user.address,1);
    if(id!==pollGeneration||currentUser()?.address!==user.address)return;
   }
   await showReceipt(r,id,user.address);
   for(let i=0;i<20&&r.state==='pending';i++){
    await sleep(4000);if(id!==pollGeneration||currentUser()?.address!==user.address)return;
    r=await request(relay,pinned,user.address,undefined);
    if(id!==pollGeneration||currentUser()?.address!==user.address)return;
    await showReceipt(r,id,user.address);
   }
  }catch(e){if(id===pollGeneration){next=null;announce(text('No se pudo confirmar. Consulta el estado antes de solicitar otra ayuda. ','Could not confirm. Check status before requesting another grant. ')+(e instanceof Error?e.message:''));}}
  finally{if(id===pollGeneration){working=false;render();}}
 }
 function open(support=false){
  (el('account-box') as HTMLDialogElement).close();if(!working){next=null;link.hidden=true;write('')}
  supporting=support;render();panel.show();place(panel);void update();
  if(automatic()&&!support&&!working)void interact(undefined,true);
 }
 el('top-up').onclick=()=>open();
 el('pool-support').onclick=()=>open(true);
 auto.onclick=()=>{if(next!==null)void interact(next)};
 refresh.onclick=()=>void interact();
 panel.addEventListener('close',()=>{if(!working)next=null});
 window.addEventListener('merchant-logout',()=>{version++;pollGeneration++;working=false;next=null;if(panel.open)panel.close();});
 el('faucet').onclick=async()=>{
  try{await navigator.clipboard.writeText(currentUser()!.address)}
  catch{write(currentUser()!.address)}
 };
 el('fund-back').onclick=()=>{panel.close();el('account-access').click()};
 if(ref)void update();
 window.setInterval(()=>{if(ref&&!working&&!document.hidden&&!panel.open)void update(true)},45000);
 window.addEventListener('merchant-funds-updated',()=>void update());
 el('provider-mode').addEventListener('change',()=>{if(ref)void update()});
 for(const id of ['pool-fund','pool-execute'])el(id).onclick=async()=>{
  if(working||!currentUser())return;
  working=true;
  write(text('Preparando la transacción…','Building transaction…'));
  try{
   const {poolTransaction,included}=await import('../settlement/controller');
   const receipt=await poolTransaction(ref,currentUser()!,id==='pool-execute'?target:undefined);
   if(!receipt){write('');return}
   if(!ref){ref=receipt.ref;localStorage.setItem('ms:pool',ref)}
   render();
   const url=new URL(location.href);url.searchParams.set('pool',ref);history.replaceState(null,'',url);
   announce(text('Enviada. Verificando en Cardano… ','Submitted. Checking Cardano… ')+receipt.hash);
   if(await observe(()=>included(receipt.hash),sleep)){
    confirmed(text('Transacción confirmada · fondo actualizado','Transaction confirmed · fund updated'));
   }else announce(text('Verificación pendiente · ','Verification pending · ')+receipt.hash);
  }catch(e){announce(e instanceof Error?e.message:'Preprod')}
  finally{working=false;render()}
 };
 if(target)el('pool-open').textContent=text('Revisar solicitud de fondos','Review grant request');
}
