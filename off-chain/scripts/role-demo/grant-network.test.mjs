import {test} from 'node:test';
import assert from 'node:assert/strict';
import {grantNetwork,publicSocket} from '../../frontend/src/features/access/grant-network.mjs';
const url='wss://node.example.org', id='ab'.repeat(32),address='addr_test1'+'v'.repeat(53);
const slot=Math.floor(Date.now()/1000)-1655683200;
const row=(index,lovelace)=>({address,index,transaction:{id},value:{ada:{lovelace}}});
function fixture({magic=1,tip=slot,rows=[row(0,100300000)],reply=id,drop=false,mismatch=false}={}){
 const methods=[];
 class Socket{
  constructor(){queueMicrotask(()=>this.onopen())}
  close(){}
  send(raw){
   const {method,id:key,params}=JSON.parse(raw);methods.push(method);
   let result;
   if(method==='queryNetwork/genesisConfiguration')result={era:'shelley',network:'testnet',networkMagic:magic};
   else if(method==='queryNetwork/tip')result={id,slot:tip};
   else if(method==='queryLedgerState/utxo'){
    assert.deepEqual(params,{addresses:[address]});result=rows;
   }else{
    assert.equal(method,'submitTransaction');assert.deepEqual(params,{transaction:{cbor:'84aa'}});
    if(drop)return queueMicrotask(()=>this.onclose());
    result={transaction:{id:reply}};
   }
   queueMicrotask(()=>this.onmessage({data:JSON.stringify({method,id:mismatch?null:key,jsonrpc:'2.0',result})}));
  }
 }
 return {net:grantNetwork(url,Socket),methods};
}
test('only secure public socket origins without credentials or paths',()=>{
 for(const x of ['ws://a.test','wss://key@a.test','wss://a.test/?key=x','wss://a.test/token','wss://a.test/#id','https://a.test'])assert.throws(()=>publicSocket(x));
 assert.equal(publicSocket(url),url);
});
test('only an exact plain grant qualifies, balance can include native tokens',async()=>{
 const rows=[row(0,100300000),{...row(1,100300000),datum:'aa'},{...row(2,100300000),script:{}},{...row(3,100300000),datumHash:id},row(4,100299999),row(5,100300000)];
 rows[5].value['12'.repeat(28)]={ff:1};
 const {net}=fixture({rows});
 assert.deepEqual(await net.inventory(address),[{input:{txHash:id,outputIndex:0}}]);
 assert.equal(await net.balance(address),601799999n);
 assert.deepEqual(await fixture({rows:[]}).net.inventory(address),[]);
});
test('fail closed for Preview, stale tip, foreign, duplicate and malformed outputs',async()=>{
 const r=row(0,100300000);
 for(const f of [{magic:2},{tip:slot-500},{tip:slot+90},{mismatch:true},{rows:[r,r]},{rows:[{...r,address:'other'}]},{rows:[row(0,1.5)]},{rows:[{...r,index:-1}]},{rows:null}])
  await assert.rejects(fixture(f).net.inventory(address));
});
test('require both exact unspent receipt outputs for the same hash and address',async()=>{
 const a=row(0,95000000),b=row(1,5000000);
 assert.equal(await fixture({rows:[b,a]}).net.received(address,id),true);
 for(const rows of [[a],[a,row(1,5000001)],[a,row(2,5000000)],[a,{...b,transaction:{id:'cd'.repeat(32)}}]])
  assert.equal(await fixture({rows}).net.received(address,id),false);
});
test('single submit with exact acknowledgement, never retry a lost or mismatched response',async()=>{
 for(const opts of [{drop:true},{reply:'cd'.repeat(32)},{magic:2},{}]){
  const {net,methods}=fixture(opts);
  const tx=net.submit('84aa',id);
  if(Object.keys(opts).length)await assert.rejects(tx);else assert.equal(await tx,id);
  assert.equal(methods.filter(x=>x==='submitTransaction').length,opts.magic?0:1);
 }
});
