import test from 'node:test';
import assert from 'node:assert/strict';
import {authenticate,challenge,encode} from '../../frontend/src/features/access/identity.mjs';
const client='123456-test.apps.googleusercontent.com',uri='http://localhost:5173/';
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['sign','verify']);
const key={...await crypto.subtle.exportKey('jwk',pair.publicKey),use:'sig',kid:'fixture',alg:'RS256'};
const flow=await challenge(client,uri);
const now=Math.floor(Date.now()/1000);
const bytes=s=>new TextEncoder().encode(s);
const pack=x=>encode(bytes(JSON.stringify(x)));
async function check(claims={},f=flow){
 const msg=pack({alg:'RS256',kid:key.kid})+'.'+pack({iss:'https://accounts.google.com',aud:client,nonce:flow.nonce,sub:'test-sub',iat:now,exp:now+3600,...claims});
 const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,bytes(msg));
 return authenticate(msg+'.'+encode(new Uint8Array(signature)),f,client,uri,async()=>({keys:[key]}));
}
test('GIS callback accepts only a fresh signed ID token for this nonce and audience',async()=>{
 const r=await check();assert.deepEqual(Object.keys(r),['id','until']);
 for(const claims of [{aud:'other'},{nonce:'wrong'},{exp:now},{iss:'https://example.org'},{sub:''},{azp:'other'}])await assert.rejects(check(claims));
 await assert.rejects(check({},await challenge(client,uri)));
});
