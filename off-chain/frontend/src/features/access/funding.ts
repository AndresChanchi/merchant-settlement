import {element as el} from '../../app/view';
import {currentUser,place} from './access';
const text=(es:string,en:string)=>document.documentElement.lang==='es'?es:en;
const query=new URLSearchParams(location.search);
const pinned=import.meta.env.VITE_COMMUNITY_POOL?.trim();
let ref=pinned||query.get('pool')||localStorage.getItem('ms:pool')||'';
const target=query.get('grant')||'';
let working=false;

export function bindFunding(){
 const panel=el('funding') as HTMLDialogElement;
 const result=el('fund-result');
 const write=(s:string)=>{result.textContent=s};
 const share=async(address?:string)=>{
  const link=new URL(location.pathname,location.origin);
  link.searchParams.set('pool',ref);
  if(address)link.searchParams.set('grant',address);
  try{await navigator.clipboard.writeText(link.href);write(address?text('Enlace copiado. Compártelo con un ejecutor. Aún no se ha enviado dinero.','Copied. Share with a relay. No funds sent yet.'):text('Enlace copiado','Link copied'))}
  catch{write(link.href)}
 };
 function render(){
  el('pool-request').hidden=el('pool-copy-link').hidden=!ref;
  el('pool-execute').hidden=!ref||!/^addr_test1[a-z0-9]{50,115}$/.test(target)||query.get('pool')!==ref;
  el('pool-fund').textContent=ref?text('Aportar 13 tADA','Contribute 13 tADA'):text('Crear fondo con 23 tADA','Start fund with 23 tADA');
  el('pool-copy').textContent=ref?text('Dos ayudas por clave de pago en este fondo. Un ejecutor aporta la garantía y recibe 1 tADA antes de comisiones.','Two grants per payment key in this pool. A relay supplies collateral and receives 1 tADA before fees.'):
   text('Sin fondo configurado. Al crearlo, 10 tADA quedan bloqueados y 13 cubren una ayuda. Hasta 40 ayudas por fondo.','No pool selected. Starting one locks 10 tADA and reserves 13 for one grant. Up to 40 grants per pool.');
  if(ref)el('pool-copy').append(' · '+ref.slice(0,10)+'…'+ref.slice(-6));
  if(!el('pool-execute').hidden)el('pool-copy').append(' · '+target);
 }
 el('top-up').onclick=()=>{
  (el('account-box') as HTMLDialogElement).close();
  render();panel.show();place(panel);
 };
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
  finally{
   working=false;
   if(!panel.open&&result.textContent&&!(el('account-box') as HTMLDialogElement).open){panel.show();place(panel)}
  }
 };
 if(target)el('pool-open').textContent=text('Revisar solicitud de fondos','Review grant request');
}
