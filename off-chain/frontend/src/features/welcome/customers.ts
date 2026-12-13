import {paymentHint} from './checkout-copy.mjs';
import {element} from '../../app/view';
import {current,journal} from '../deployment/journal';
const profiles=['Luna','Nico','Sol'];
const icons=['🧑🏽‍🎨','👨🏻‍🍳','👩🏿‍💻'];
const tr=(es:string,en:string)=>document.documentElement.lang==='es'?es:en;
let selection:{address:string,index:number,merchant:string}|undefined;
let revision=0;
export async function customerKey(merchant:string,index:number,existing=false){
 if(!/^[a-f0-9]{56}$/.test(merchant)||!Number.isInteger(index)||!profiles[index])throw Error('Invalid demo customer');
 const {encode}=await import('../access/identity.mjs');
 const bytes=new TextEncoder().encode('ms/isolated-demo/v1/'+merchant+'/'+index);
 const id=encode(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
 return (await import('../access/device.mjs')).deviceKey(id,existing);
}
export function selected(address:string){
 return selection?.address===address&&selection.merchant===current().merchantKey?selection.index:undefined;
}
export function bindCustomers(){
 const input=element('customer') as HTMLInputElement;
 const box=element('profiles');
 const clear=()=>{
  revision++;selection=undefined;
  box.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','false'));
 };
 input.addEventListener('input',clear);
 element('paste-customer').addEventListener('click',clear);
 profiles.forEach((name,index)=>{
  const b=document.createElement('button');
  b.type='button';b.setAttribute('aria-pressed','false');
  const face=document.createElement('span');face.textContent=icons[index];face.setAttribute('aria-hidden','true');
  b.append(face,name);box.append(b);
  b.onclick=async()=>{
   clear();
   const merchant=current().merchantKey;
   if(!merchant)return;
   const version=revision;
   try{
    const key=await customerKey(merchant,index);
    if(version!==revision||merchant!==current().merchantKey)return;
    input.value=key.address;input.dispatchEvent(new Event('input'));
    selection={merchant,index,address:key.address};
    b.setAttribute('aria-pressed','true');
    element('customer-check').textContent=name+' · '+key.address.slice(0,12)+'…'+key.address.slice(-8);
   }catch{element('customer-check').textContent=tr('Activa el almacenamiento del sitio.','Enable site storage.')}
  };
 });
 function draw(){
  const m=current();
  const demo=m.avatar!==undefined?profiles[m.avatar]:undefined;
  const active=m.phase==='open';
  const info=element('payment-watch');
  info.hidden=!m.intent;
  if(!m.intent)return;
  const elapsed=m.started?Math.max(0,Math.floor((Date.now()-m.started)/1000)):null;
  const clock=elapsed===null?'':' · '+Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0');
  const identity=document.body.dataset.audience==='buyer'?tr('Comercio ','Store ')+m.intent.terms.merchant.slice(0,10):demo||tr('Cliente','Customer');
  info.textContent=identity+' · '+(active?tr('Esperando el pago','Waiting for payment')+clock:m.phase==='funded'?tr('Pago recibido','Payment received'):element('phase').textContent);
  if(document.body.dataset.audience==='seller'&&!journal.pending){
   const hint=paymentHint(m.phase,Boolean(demo),document.documentElement.lang);
   if(hint)info.textContent+=' · '+hint;
  }
  element('demo-pay').hidden=!(demo&&active&&!journal.pending&&document.body.dataset.audience==='seller');
 }
 function labels(){
  element('profiles-title').textContent=tr('¿Sin cliente? Elige uno de prueba','No customer? Pick a test buyer');
  element('profiles-note').textContent=tr('Usará una cuenta de este navegador y pagará al confirmarse tu cobro. Para cobrar a otra persona, pega su dirección.','A local test account will pay after your invoice is confirmed. To charge someone else, paste their address.');
  element('demo-pay').textContent=tr('Revisar pago del cliente de prueba','Review test payment');
 }
 labels();draw();
 document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',labels));
 setInterval(draw,1000);
 setInterval(()=>{
  const m=current();
  if(document.hidden||m.avatar!==undefined||m.phase!=='open'||journal.pending||document.body.dataset.audience!=='seller')return;
  void import('../settlement/controller').then(api=>api.watchInvoice());
 },15000);
}
