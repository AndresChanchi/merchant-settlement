import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_PROTOCOL_PARAMETERS,TxBuilder} from '@meshsdk/core';
import {authorize,exchange,recover} from '../../frontend/src/features/access/google.mjs';
import {voucher,claim} from '../../frontend/src/features/access/voucher.mjs';
import {random,encode} from '../../frontend/src/features/access/identity.mjs';

test('PKCE binds callback, nonce and SHA256 verifier, rejects wrong state',async()=>{
 const a=await authorize('123.apps.googleusercontent.com','http://localhost:5173/auth/callback.html');
 const q=new URL(a.url).searchParams;
 assert.equal(q.get('nonce'),a.flow.nonce);
 assert.equal(q.get('code_challenge'),encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(a.verifier)))));
 await assert.rejects(exchange(a,{state:'bad',code:'code'},'fixture'));
});
test('Drive recovery rejects conflicting or substituted records',async()=>{
 const key=encode(random(32));
 const fake=async url=>url.includes('alt=media')?{version:1,id:'a',secret:key}:{files:[{id:'first'}]};
 assert.equal(encode(await recover('t','a',fake)),key);
 await assert.rejects(recover('t','b',fake));
 await assert.rejects(recover('t','a',async()=>({files:[{},{}]})));
});
test('a funded voucher signs a zero-balance recipient claim, with separate collateral',async()=>{
 const bank=await voucher(encode(random(32)));
 const dest=await voucher(encode(random(32)));
 const u={input:{txHash:'cc'.repeat(32),outputIndex:0},output:{address:bank.address,amount:[{unit:'lovelace',quantity:'14000000'}]}};
 const builder=new TxBuilder({network:'preprod',params:DEFAULT_PROTOCOL_PARAMETERS});
 const {tx,wallet}=await claim(bank,[u],dest.address,builder);
 wallet.approve(tx.txHash);
 await tx.sign({partial:false});
 assert.ok(tx.tx.length);
 await assert.rejects(claim(bank,[],dest.address,builder));
 await assert.rejects(claim(bank,[u,u],dest.address,builder));
 await assert.rejects(claim(bank,[u],'addr1',builder));
});
test('basic Google sign-in requests only identity, Drive requires explicit selection',async()=>{
 const args=['123.apps.googleusercontent.com','http://localhost:5173/auth/callback.html'];
 assert.equal(new URL((await authorize(...args)).url).searchParams.get('scope'),'openid email profile');
 assert.equal(new URL((await authorize(...args,true)).url).searchParams.get('scope'),'openid email profile https://www.googleapis.com/auth/drive.appdata');
});

test('public build requests an ID token without an access token or a Drive scope',async()=>{
 const args=['123.apps.googleusercontent.com','http://localhost:5173/auth/callback.html'];
 const auth=await authorize(...args,false,true);
 const q=new URL(auth.url).searchParams;
 assert.equal(q.get('response_type'),'id_token');
 assert.equal(q.get('scope'),'openid email profile');
 assert.equal(q.get('nonce'),auth.flow.nonce);
 assert(!q.has('code_challenge'));
 await assert.rejects(authorize(...args,true,true));
 await assert.rejects(exchange(auth,{state:'bad',idToken:'invalid'},''));
});
