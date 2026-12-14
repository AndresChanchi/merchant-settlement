import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openTestWallet} from '../../frontend/src/shared/network.mjs';

function connector(net,magic,advertise=true){
 const calls=[];
 const api={getNetworkId:async()=>net,walletInstance:magic===null?{}:{cip142:{getNetworkMagic:async()=>magic}}};
 return {calls,connect:()=>openTestWallet('demo',{enable:async(...args)=>{calls.push(args);return api}},{demo:{supportedExtensions:advertise?[{cip:142}]:[]}})};
}
test('CIP-30 only stays unverified, requests no extension and never retries',async()=>{
 const a=connector(0,null,false);
 assert.equal((await a.connect()).magic,undefined);
 assert.deepEqual(a.calls,[['demo']]);
});
test('CIP-142 negotiates only when advertised and accepts numeric magic 1',async()=>{
 const a=connector(0,1);
 assert.equal((await a.connect()).magic,1);
 assert.deepEqual(a.calls,[['demo',[{cip:142}]]]);
});
test('mainnet, preview, missing advertised magic and malformed responses fail closed',async()=>{
 for(const [n,m] of [[1,1],[0,2],[0,null],[0,'1'],[0,0],[0,undefined]]){
  const a=connector(n,m);await assert.rejects(a.connect(),/network/);assert.equal(a.calls.length,1);
 }
 await assert.rejects(connector(0,2,false).connect(),/network/);
});
test('a denied request is never silently reopened or replaced',async()=>{
 let attempts=0;
 await assert.rejects(openTestWallet('demo',{enable:async()=>{attempts++;throw Error('denied')}},{demo:{supportedExtensions:[{cip:142}]}}),/denied/);
 assert.equal(attempts,1);
 await assert.rejects(openTestWallet('google',{},{}));
});
