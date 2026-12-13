// Synchronous subset required by the browser graph. Keep Node builds on node:crypto.
import pbkdf2 from 'pbkdf2/browser.js';
import randomBytes from 'randombytes/browser.js';
import createHash from 'create-hash/browser.js';
import createHmac from 'create-hmac/browser.js';
const {pbkdf2Sync}=pbkdf2;
export {pbkdf2Sync,randomBytes,createHash,createHmac};

export function randomFillSync(target,offset=0,size=undefined){
 const view=ArrayBuffer.isView(target);
 if(!view&&!(target instanceof ArrayBuffer))throw new TypeError('Expected buffer or view');
 const unit=view?(target.BYTES_PER_ELEMENT??1):1;
 const length=target.byteLength/unit;
 if(size===undefined)size=length-offset;
 if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(size)||offset<0||size<0||offset>length||size>length-offset)
  throw new RangeError('Invalid random fill range');
 const bytes=new Uint8Array(view?target.buffer:target,(view?target.byteOffset:0)+offset*unit,size*unit);
 // Web Crypto limits each request to 65,536 bytes. Never fall back to Math.random.
 for(let i=0;i<bytes.length;i+=65536)globalThis.crypto.getRandomValues(bytes.subarray(i,i+65536));
 return target;
}
const api=Object.freeze({pbkdf2Sync,randomBytes,randomFillSync,createHash,createHmac});
export default new Proxy(api,{get(obj,key){
 if(Reflect.has(obj,key)||typeof key==='symbol'||key==='then'||key==='__esModule')return Reflect.get(obj,key);
 throw new TypeError('Unsupported browser crypto API: '+key);
}});
