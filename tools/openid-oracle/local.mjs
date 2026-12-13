// Non-publishing conformance tool. The CLI uses only a transient test key.
import {createHash,createPublicKey,ECDH,generateKeyPairSync,sign,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('./action.js',import.meta.url),'utf8');
const api=runInNewContext(source+'\n({normalize,encodeSnapshot,ttl,ISSUER,JWKS_URL,MAX_RESPONSE_BYTES})');
const hash=data=>createHash('sha256').update(data).digest('hex');
const order=0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
export function attest(jwks,deployment,observedAt,expiresAt,key){
  const snapshot={deployment,observedAt,expiresAt,keys:api.normalize(jwks,hash)};
  const message=Buffer.from(api.encodeSnapshot(snapshot));
  const jwk=createPublicKey(key).export({format:'jwk'});
  if(jwk.crv!=='secp256k1')throw Error('Unexpected curve');
  const publicKey=Buffer.concat([Buffer.from([2+(Buffer.from(jwk.y,'base64url')[31]&1)]),Buffer.from(jwk.x,'base64url')]).toString('hex');
  const raw=sign('sha256',message,{key,dsaEncoding:'ieee-p1363'}).toString('hex');
  const s=BigInt('0x'+raw.slice(64));
  const signature=raw.slice(0,64)+(s>order/2n?order-s:s).toString(16).padStart(64,'0');
  return {issuer:api.ISSUER,snapshot,publicKey,signature,digest:hash(message),payload:message.toString('hex')};
}
export function check(x,pinned,deployment,now){
  try{
    if(!Number.isSafeInteger(now)||x.issuer!==api.ISSUER||x.publicKey!==pinned||
      !/^(02|03)[a-f0-9]{64}$/.test(pinned)||x.snapshot.deployment!==deployment||
      x.snapshot.observedAt>now||x.snapshot.expiresAt<=now||!/^[a-f0-9]{128}$/.test(x.signature)||
      BigInt('0x'+x.signature.slice(64))>order/2n)return false;
    const msg=Buffer.from(api.encodeSnapshot(x.snapshot));
    if(hash(msg)!==x.digest||msg.toString('hex')!==x.payload)return false;
    const p=ECDH.convertKey(Buffer.from(pinned,'hex'),'secp256k1');
    const key=createPublicKey({format:'jwk',key:{kty:'EC',crv:'secp256k1',
      x:p.subarray(1,33).toString('base64url'),y:p.subarray(33).toString('base64url')}});
    return verify('sha256',msg,{key,dsaEncoding:'ieee-p1363'},Buffer.from(x.signature,'hex'));
  }catch{return false;}
}
export async function observeGoogle(){
  const response=await fetch(api.JWKS_URL,{redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('JWKS unavailable');
  const observed=Date.now();
  const ttl=api.ttl(response.headers.get('cache-control'),response.headers.get('age'));
  const chunks=[];let size=0;
  for await(const bytes of response.body){
    size+=bytes.length;if(size>api.MAX_RESPONSE_BYTES)throw Error('JWKS body too large');
    chunks.push(bytes);
  }
  return {jwks:JSON.parse(Buffer.concat(chunks)),observed,expires:observed+ttl*1000};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {jwks,observed,expires}=await observeGoogle();
  const {privateKey}=generateKeyPairSync('ec',{namedCurve:'secp256k1'});
  const domain=hash('merchant-settlement:local-conformance-only');
  const result=attest(jwks,domain,observed,expires,privateKey);
  if(!check(result,result.publicKey,domain,Date.now()))throw Error('Self-check failed');
  console.log(JSON.stringify({mode:'ephemeral-test-only',...result}));
}
