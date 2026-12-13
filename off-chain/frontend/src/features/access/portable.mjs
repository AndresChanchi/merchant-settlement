import {derive} from './passkey.mjs';
import {random,encode,decode} from './identity.mjs';
// A bearer recovery secret. Never log, persist, or send it to the relay.
async function fromBytes(id,bytes){
 try{
  const key=await derive(id,bytes);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('ms/preprod/recovery/1/'+key.address));
  return {key,code:'MS1.'+encode(bytes)+'.'+encode(new Uint8Array(digest,0,16))};
 }finally{bytes.fill(0)}
}
export const issue=id=>fromBytes(id,random(32));
export async function restore(id,code){
 if(!/^MS1\.[\w-]{43}\.[\w-]{22}$/.test(code))throw Error('Invalid code');
 const result=await fromBytes(id,decode(code.split('.')[1]));
 if(result.code!==code)throw Error('Identity or code mismatch');
 return result.key;
}
