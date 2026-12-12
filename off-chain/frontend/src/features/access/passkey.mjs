import {random,encode,decode,requireIt as check} from './identity.mjs';
import {cst} from '@meshsdk/core';
const utf=new TextEncoder();
export async function inputs(id){
 const bytes=decode(id);
 check(bytes.length===32,'Invalid identity');
 const digest=async label=>new Uint8Array(await crypto.subtle.digest('SHA-256',
   utf.encode('merchant-settlement/v1/preprod/'+label+'/'+id)));
 return {tag:(await digest('owner')).slice(0,16),salt:await digest('prf')};
}
export function matchHandle(handle,tag){
 const bytes=new Uint8Array(handle);
 check(bytes.length===32&&tag.every((b,i)=>bytes[i]===b),'Select the passkey for this Google account');
}
export async function unlock(id,enroll){
 check(window.isSecureContext&&window.PublicKeyCredential&&window.top===window.self,'Use a dedicated HTTPS origin or localhost');
 const {tag,salt}=await inputs(id);
 const rpId=location.hostname,extensions={prf:{eval:{first:salt}}};
 let credential;
 if(enroll){
  const handle=new Uint8Array([...tag,...random(16)]);
  credential=await navigator.credentials.create({publicKey:{
   rp:{name:'Merchant Settlement · Preprod',id:rpId},
   user:{id:handle,name:'Settlement '+encode(tag).slice(0,8)+' · '+encode(handle.slice(16)).slice(0,5),displayName:'Settlement Preprod'},
   challenge:random(32),timeout:90000,attestation:'none',
   pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
   authenticatorSelection:{residentKey:'required',requireResidentKey:true,userVerification:'required'},
   extensions:{prf:{}}
  }});
  check(credential?.getClientExtensionResults().prf?.enabled,'This authenticator did not enable PRF');
 }
 const challenge=random(32);
 const c=await navigator.credentials.get({publicKey:{
  challenge,rpId,timeout:90000,userVerification:'required',extensions,
  ...(credential?{allowCredentials:[{type:'public-key',id:credential.rawId}]}:{})
 }});
 check(c&&c.type==='public-key','Passkey required');
 if(!credential||c.response.userHandle)matchHandle(c.response.userHandle,tag);
 if(credential)check(c.id===credential.id,'Passkey mismatch');
 const data=JSON.parse(new TextDecoder().decode(c.response.clientDataJSON));
 const auth=new Uint8Array(c.response.authenticatorData);
 const rpHash=new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(rpId)));
 check(data.type==='webauthn.get'&&data.challenge===encode(challenge)&&data.origin===location.origin&&!data.crossOrigin&&
  auth.length>=37&&(auth[32]&5)===5&&rpHash.every((b,i)=>auth[i]===b),'WebAuthn context mismatch');
 const secret=new Uint8Array(c.getClientExtensionResults().prf?.results?.first);
 try{return await derive(id,secret)}finally{secret.fill(0)}
}
export async function derive(id,secret){
 check(secret.length===32&&secret.some(Boolean)&&decode(id).length===32,'This passkey does not provide PRF');
 await cst.Crypto.ready();
 const root=await crypto.subtle.importKey('raw',secret,'HKDF',false,['deriveBits']);
 const bytes=async purpose=>new Uint8Array(await crypto.subtle.deriveBits({
   name:'HKDF',hash:'SHA-256',salt:decode(id),info:utf.encode('merchant-settlement/preprod/enterprise/v1/'+purpose)
 },root,256));
 async function key(purpose){
  const seed=await bytes(purpose);
  const raw=new Uint8Array(48);raw.set([48,46,2,1,0,48,5,6,3,43,101,112,4,34,4,32]);raw.set(seed,16);
  try{
   const pub=cst.Ed25519PrivateKey.fromNormalBytes(seed).toPublic();
   const privateKey=await crypto.subtle.importKey('pkcs8',raw,'Ed25519',false,['sign']);
   const publicKey=await crypto.subtle.importKey('raw',pub.bytes(),'Ed25519',true,['verify']);
   return {privateKey,publicKey,pub:pub.hex(),hash:pub.hash().hex()};
  }finally{seed.fill(0);raw.fill(0)}
 }
 const payment=await key('payment');
 const address=cst.buildEnterpriseAddress(0,cst.Hash28ByteBase16(payment.hash)).toAddress().toBech32();
 return {...payment,address,practice:await key('practice')};
}
