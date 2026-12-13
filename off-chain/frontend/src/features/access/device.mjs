import {random} from './identity.mjs';
import {derive} from './passkey.mjs';

// Serialize first use across tabs. Only structured-cloned CryptoKeys persist.
export async function deviceKey(id,existing=false){
 const db=await new Promise((resolve,reject)=>{
  const open=indexedDB.open('ms-preprod-device',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('accounts');
  open.onsuccess=()=>resolve(open.result);
  open.onerror=()=>reject(open.error);
 });
 try{
  const secret=random(32);
  let candidate;
  try{candidate=await derive(id,secret)}finally{secret.fill(0)}
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('accounts','readwrite');
   const store=tx.objectStore('accounts');
   const get=store.get(id);
   let chosen;
   get.onsuccess=()=>{
    chosen=get.result??candidate;
    if(existing&&!get.result){tx.abort();return}
    if(!get.result)store.add(chosen,id);
   };
   tx.oncomplete=()=>resolve(chosen);
   tx.onabort=()=>reject(tx.error);
  });
 }finally{db.close()}
}
