import {issue,restore} from './portable.mjs';
const copy=(es,en)=>document.documentElement.lang==='es'?es:en;
async function choose(id,prior){
 const box=document.createElement('dialog');
 box.className='sheet';
 const add=(kind,value)=>{
  const item=document.createElement(kind);item.textContent=value;box.append(item);return item;
 };
 add('h2',copy('Tu cuenta en este navegador','Your account on this browser'));
 add('p',copy('¿Ya tienes una cuenta? Usa el código que guardaste al crearla. Si nunca recibiste uno, vuelve al navegador original.','Already have an account? Use the code saved at creation. If you never received one, return to your original browser.'));
 const input=add('input','');input.type='password';input.autocomplete='off';input.placeholder='MS1.…';input.setAttribute('aria-label',copy('Código privado','Private code'));
 const recover=add('button',copy('Recuperar cuenta','Recover account'));recover.id='recover-device';
 const create=add('button',copy('Crear una dirección nueva','Create a new address'));create.id='new-device';create.hidden=!!prior;
 const msg=add('p','');msg.role='status';
 const close=add('button',copy('Cancelar','Cancel'));
 document.body.append(box);box.showModal();
 try{
  return await new Promise((resolve,reject)=>{
   box.onclose=()=>reject(Error('Cancelled'));
   close.onclick=()=>box.close();
   recover.onclick=async()=>{
    recover.disabled=create.disabled=true;
    try{
     const key=await restore(id,input.value.trim());
     if(prior&&key.address!==prior)throw Error();
     resolve(key);
    }catch{msg.textContent=copy('Revisa el código y la cuenta de Google.','Check your code and Google account.');}
    finally{recover.disabled=create.disabled=false}
   };
   create.onclick=async()=>{
    recover.disabled=create.disabled=true;
    try{
     const result=await issue(id);
     if(!box.open)return;
     input.remove();recover.remove();create.remove();
     msg.textContent=copy('Guarda este código privado en tu gestor de contraseñas. Solo se muestra una vez. No lo compartas. Permite recuperar la dirección con la misma cuenta y el mismo cliente de Google.','Save this private code in your password manager. Shown once. Never share it. Use the same Google account and client to recover the address.');
     const code=add('textarea','');code.readOnly=true;code.id='device-code';code.value=result.code;code.rows=4;code.style.width='100%';code.spellcheck=false;code.onclick=()=>code.select();
     const ok=add('button',copy('Ya lo guardé · Continuar','Saved · Continue'));ok.className='primary';ok.id='saved-device';ok.onclick=()=>resolve(result.key);
     box.append(close);
    }catch(e){reject(e)}
   };
  });
 }finally{box.close();box.replaceChildren();box.remove()}
}
const demoKeys=new Map();
export async function deviceKey(id,existing=false,valid=()=>true,interactive=false){
 if(['gateway.irys.xyz','testnet-gateway.irys.xyz'].includes(location.hostname)){
  if(!valid())throw Error('Expired');
  if(interactive)return choose(id,null);
  if(!demoKeys.has(id)){
   if(existing)throw Error('Missing session key');
   demoKeys.set(id,issue(id).then(r=>r.key));
  }
  return demoKeys.get(id);
 }
 const db=await new Promise((resolve,reject)=>{
  const open=indexedDB.open('ms-preprod-device',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('accounts');
  open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);
 });
 try{
  const current=await new Promise((resolve,reject)=>{
   const req=db.transaction('accounts').objectStore('accounts').get(id);
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  if(current)return current;
  if(existing||!valid())throw Error('Missing device');
  const key=interactive?await choose(id,localStorage.getItem('ms:device:'+id)):(await issue(id)).key;
  if(!valid())throw Error('Session expired');
  // add is atomic across tabs. Never replace an existing key.
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('accounts','readwrite');
   tx.objectStore('accounts').add(key,id);
   tx.oncomplete=()=>resolve(key);tx.onabort=()=>reject(tx.error);
  });
 }finally{db.close()}
}
