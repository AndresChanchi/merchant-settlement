import {issue,restore} from './portable.mjs';
const copy=(es,en,pt,ru)=>({es,en,pt,ru})[document.documentElement.lang]??en;
async function choose(id,prior){
 const box=document.createElement('dialog');
 box.className='sheet';
 const add=(kind,value)=>{
  const item=document.createElement(kind);item.textContent=value;box.append(item);return item;
 };
 add('h2',copy('Tu cuenta en este navegador','Your account on this browser',"Sua conta neste navegador", "Аккаунт в этом браузере"));
 add('p',copy('¿Primera vez? Crea una dirección y guarda el código MS1. Para recuperar una dirección anterior, usa el código de esa dirección con la misma cuenta de Google. Si lo perdiste, vuelve al navegador original.','First time? Create an address and save the MS1 code. To recover an existing address, use its code with the same Google account. Lost the code? Return to the original browser.','Primeira vez? Crie um endereço e guarde o código MS1. Para recuperar um endereço, use o código dele com a mesma conta Google. Perdeu o código? Volte ao navegador original.','Впервые здесь? Создайте адрес и сохраните код MS1. Для восстановления адреса введите его код с тем же аккаунтом Google. Если кода нет, вернитесь в исходный браузер.'));
 const input=add('input','');input.type='password';input.autocomplete='off';input.placeholder='MS1.…';input.setAttribute('aria-label',copy('Código privado','Private code',"Código privado", "Личный код"));
 const recover=add('button',copy('Recuperar cuenta','Recover account',"Recuperar conta", "Восстановить аккаунт"));recover.id='recover-device';
 const create=add('button',copy('Crear una dirección nueva','Create a new address',"Criar novo endereço", "Создать новый адрес"));create.id='new-device';create.hidden=!!prior;
 const msg=add('p','');msg.role='status';
 const close=add('button',copy('Cancelar','Cancel',"Cancelar", "Отмена"));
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
    }catch{msg.textContent=copy('Revisa el código y la cuenta de Google.','Check your code and Google account.',"Confira o código e a conta Google.", "Проверьте код и аккаунт Google.");}
    finally{recover.disabled=create.disabled=false}
   };
   create.onclick=async()=>{
    recover.disabled=create.disabled=true;
    try{
     const result=await issue(id);
     if(!box.open)return;
     input.remove();recover.remove();create.remove();
     msg.textContent=copy('Guarda este código privado en tu gestor de contraseñas. Solo se muestra una vez. No lo compartas. Permite recuperar la dirección con la misma cuenta y el mismo cliente de Google.','Save this private code in your password manager. Shown once. Never share it. Use the same Google account and client to recover the address.',"Guarde este código no gerenciador de senhas. Ele aparece uma única vez. Nunca compartilhe. Use a mesma conta e o mesmo cliente Google para recuperar o endereço.", "Сохраните код в менеджере паролей. Он показывается один раз. Никому его не передавайте. Для восстановления нужен тот же аккаунт и клиент Google.");
     const code=add('textarea','');code.readOnly=true;code.id='device-code';code.value=result.code;code.rows=4;code.style.width='100%';code.spellcheck=false;code.onclick=()=>code.select();
     add('p',copy('Trátalo como una clave privada. El portapapeles y las descargas pueden sincronizarse.','Protect this like a private key. Clipboard and downloads may sync.','Proteja como uma chave privada. A área de transferência e os downloads podem ser sincronizados.','Храните как закрытый ключ. Буфер обмена и загрузки могут синхронизироваться.'));
     const copyCode=add('button',copy('Copiar código','Copy code','Copiar código','Скопировать код'));
     copyCode.id='copy-ms1';copyCode.type='button';
     copyCode.onclick=async()=>{
      try{await navigator.clipboard.writeText(code.value);copyCode.textContent=copy('Copiado','Copied','Copiado','Скопировано')}
      catch{code.focus();code.select();copyCode.textContent=copy('Copia la selección','Copy selected text','Copie a seleção','Скопируйте выделенный текст')}
     };
     const download=add('button',copy('Descargar .txt sin cifrar','Download unencrypted .txt','Baixar .txt sem criptografia','Скачать незашифрованный .txt'));
     download.id='save-ms1';download.type='button';
     download.onclick=()=>{
      const link=document.createElement('a');
      const local=URL.createObjectURL(new Blob([code.value],{type:'text/plain;charset=utf-8'}));
      link.href=local;link.download='merchant-preprod-MS1.txt';link.click();
      setTimeout(()=>URL.revokeObjectURL(local),30000);
     };
     const ok=add('button',copy('Ya lo guardé · Continuar','Saved · Continue',"Já salvei · Continuar", "Код сохранён · Продолжить"));ok.className='primary';ok.id='saved-device';ok.onclick=()=>resolve(result.key);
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
