import test from 'node:test';
import assert from 'node:assert/strict';
import {createIssuer,grant} from './issuer.mjs';
import {derive} from '../../frontend/src/features/access/passkey.mjs';
import {encode,publicId} from '../../frontend/src/features/access/identity.mjs';
import {TxBuilder,DEFAULT_PROTOCOL_PARAMETERS} from '@meshsdk/core';
import {payer} from '../../frontend/src/features/access/payer.mjs';

const client='123.apps.googleusercontent.com';
const id=await publicId(client,'alice');
const root=crypto.getRandomValues(new Uint8Array(32));
const verify=async (token,flow)=>{
 assert.equal(token,flow.nonce);
 return {id,until:123};
};
async function session(secret=root){
 const service=createIssuer(secret,client,verify);
 const flow=await service.begin();
 const account=await service.open(flow.state,flow.nonce);
 await assert.rejects(service.open(flow.state,flow.nonce));
 return account;
}
test('one-use challenges and deterministic recovery across independent servers',async()=>{
 const a=await session();
 assert.equal(a.address,(await session()).address);
 assert.notEqual(a.address,(await session(crypto.getRandomValues(new Uint8Array(32)))).address);
 const service=createIssuer(root,client,verify);
 const flow=await service.begin();
 await assert.rejects(service.open(flow.state,'wrong'));
 await assert.rejects(service.open(flow.state,flow.nonce));
});
test('sponsored Preprod payment builds and signs two outputs once',async()=>{
 const user=await session();
 const bank=await derive(encode(root),crypto.getRandomValues(new Uint8Array(32)));
 const input={input:{txHash:'aa'.repeat(32),outputIndex:0},output:{address:bank.address,amount:[{unit:'lovelace',quantity:'30000000'}]}};
 const wallet=payer(bank,[input],[],()=>true);
 const builder=new TxBuilder({network:'preprod',params:DEFAULT_PROTOCOL_PARAMETERS});
 const journal=[];
 const build=async outputs=>{
  const tx=await builder.build(outputs,{payer:wallet});
  wallet.approve(tx.txHash);
  return {fee:tx.fee,txHash:tx.txHash,sign:opts=>tx.sign(opts),submit:async()=>tx.txHash};
 };
 const send=()=>grant(user.address,journal,build,row=>journal.push(row));
 assert.equal((await send()).status,'submitted');
 assert.equal((await send()).status,'recorded');
 assert.equal(journal.length,1);
});
test('uncertain transmission freezes the budget and high fees are rejected',async()=>{
 const a=await session();
 const rows=[];
 const tx={fee:500001n,txHash:'ab'.repeat(32),sign:async()=>{},submit:async()=>{throw Error('offline')}};
 const pay=()=>grant(a.address,rows,async()=>tx,row=>rows.push(row));
 await assert.rejects(pay());
 assert.equal(rows.length,0);
 tx.fee=200000n;
 await assert.rejects(pay());
 assert.equal(rows.length,1);
 assert.equal((await pay()).status,'recorded');
 assert.equal((await grant('other',Array(3).fill(rows[0]))).status,'limit');
});
