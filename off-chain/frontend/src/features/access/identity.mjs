const utf=new TextEncoder();
const now=()=>Math.floor(Date.now()/1000);
export const random=n=>crypto.getRandomValues(new Uint8Array(n));
export const encode=b=>btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
export function requireIt(ok,message='Invalid sign-in response'){if(!ok)throw Error(message)}
export function decode(x){
 requireIt(typeof x==='string'&&/^[a-zA-Z0-9_-]{1,16384}$/.test(x));
 const bytes=Uint8Array.from(atob(x.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
 requireIt(encode(bytes)===x);return bytes;
}
const sha=async x=>encode(new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(JSON.stringify(x)))));
export const publicId=(client,sub)=>sha(['merchant-settlement/access/v1','preprod','https://accounts.google.com',client,sub]);
export async function challenge(client,redirect){
 const r=new URL(redirect);
 requireIt(/^[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(client)&&
 (r.protocol==='https:'||r.hostname==='localhost'||r.hostname==='127.0.0.1')&&!r.hash&&!r.search&&!r.username&&!r.password,'Check Google Web Client ID and callback origin');
 return {client,redirect,created:now(),nonce:encode(random(32)),state:encode(random(32))};
}
const read=x=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decode(x)));
async function keys(){
 const response=await fetch('https://www.googleapis.com/oauth2/v3/certs',{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
 requireIt(response.ok,'Google public keys unavailable');return response.json();
}
export async function authenticate(token,flow,client,redirect,getKeys=keys,time=now()){
 requireIt(flow&&flow.client===client&&flow.redirect===redirect&&flow.created<=time&&time-flow.created<=600);
 requireIt(typeof token==='string'&&token.length<=16000);
 const parts=token.split('.');requireIt(parts.length===3);
 const [a,b,s]=parts,h=read(a);
 requireIt(h.alg==='RS256'&&typeof h.kid==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(h.kid)
 &&['crit','jku','jwk','x5u','b64'].every(k=>!(k in h)));
 const matching=(await getKeys()).keys.filter(k=>k.kid===h.kid);
 requireIt(matching.length===1);
 const [k]=matching;
 requireIt(k.kty==='RSA'&&k.alg==='RS256'&&k.use==='sig'&&k.e==='AQAB'&&decode(k.n).length>=256);
 const key=await crypto.subtle.importKey('jwk',k,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 requireIt(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(s),utf.encode(a+'.'+b)));
 const q=read(b);
 requireIt(['accounts.google.com','https://accounts.google.com'].includes(q.iss)&&q.aud===client&&
 (!('azp' in q)||q.azp===client)&&q.nonce===flow.nonce&&typeof q.sub==='string'&&/^[!-~]{1,255}$/.test(q.sub));
 requireIt(Number.isSafeInteger(q.exp)&&Number.isSafeInteger(q.iat)&&q.iat>=flow.created-60&&q.iat<=time+60&&
 q.exp>time&&q.exp>q.iat&&q.exp-q.iat<=7200&&(!('nbf' in q)||(Number.isSafeInteger(q.nbf)&&q.nbf<=time)));
 return {id:await publicId(client,q.sub),until:Math.min(time+900,q.exp)};
}
