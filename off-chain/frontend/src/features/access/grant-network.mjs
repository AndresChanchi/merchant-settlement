// Public Ogmios JSON-RPC. Only this module knows the grant transport.
function requireValid(ok){if(!ok)throw Error('Invalid Preprod response')}
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)&&!/^0+$/.test(x);
export function publicSocket(raw){
 requireValid(typeof raw==='string'&&/^wss:\/\/[a-z0-9.-]+(?::[0-9]+)?\/?$/.test(raw));
 const url=new URL(raw);
 requireValid(url.origin===raw.replace(/\/$/,'')&&url.hostname.includes('.'));
 return url.origin;
}
function exchange(url,Socket,run){
 return new Promise((resolve,reject)=>{
  const socket=new Socket(url);
  let id=0,pending,done=false;
  const timer=setTimeout(()=>fail(),18000);
  function finish(fn,value){
   if(done)return;
   done=true;clearTimeout(timer);
   if(pending){pending.reject(Error('Ogmios unavailable'));pending=undefined}
   fn(value);socket.close();
  }
  function fail(){finish(reject,Error('Ogmios unavailable'))}
  socket.onerror=socket.onclose=fail;
  socket.onmessage=event=>{
   try{
    requireValid(pending&&typeof event.data==='string'&&event.data.length<=2000000);
    const x=JSON.parse(event.data);
    requireValid(x?.jsonrpc==='2.0'&&x.method===pending.method&&x.id===id&&!('error' in x)&&'result' in x);
    const next=pending;pending=undefined;next.resolve(x.result);
   }catch{fail()}
  };
  function rpc(method,params){
   return new Promise((resolve,reject)=>{
    requireValid(!pending&&!done);
    pending={method,resolve,reject};
    socket.send(JSON.stringify({jsonrpc:'2.0',id:++id,method,params}));
   });
  }
  socket.onopen=async()=>{
   try{
    const g=await rpc('queryNetwork/genesisConfiguration',{era:'shelley'});
    requireValid(g?.era==='shelley'&&g.network==='testnet'&&g.networkMagic===1);
    const tip=await rpc('queryNetwork/tip');
    // Mesh SLOT_CONFIG_NETWORK.preprod, post-Byron slots are one second.
    const age=Date.now()-(1655769600000+(tip?.slot-86400)*1000);
    requireValid(hash(tip?.id)&&Number.isSafeInteger(tip.slot)&&age>=-30000&&age<=300000);
    finish(resolve,await run(rpc));
   }catch(e){finish(reject,e)}
  };
 });
}
function validate(rows,address){
 requireValid(Array.isArray(rows)&&rows.length<=4096);
 const seen=new Set();
 return rows.map(r=>{
  const txHash=r?.transaction?.id,outputIndex=r?.index;
  requireValid(hash(txHash)&&Number.isSafeInteger(outputIndex)&&outputIndex>=0&&outputIndex<=65535&&r.address===address);
  const ref=txHash+'#'+outputIndex;
  requireValid(!seen.has(ref));seen.add(ref);
  const amount=r.value?.ada?.lovelace;
  requireValid(Number.isSafeInteger(amount)&&amount>0&&Object.keys(r.value.ada).length===1);
  const plain=Object.keys(r.value).length===1&&r.datum==null&&r.datumHash==null&&r.script==null;
  return {input:{txHash,outputIndex},amount,plain};
 });
}
export function grantNetwork(endpoint,Socket=globalThis.WebSocket){
 const url=publicSocket(endpoint);
 const rows=async address=>{
  requireValid(typeof address==='string'&&/^addr_test1[a-z0-9]{53}$/.test(address));
  return exchange(url,Socket,async rpc=>validate(await rpc('queryLedgerState/utxo',{addresses:[address]}),address));
 };
 return {
  async inventory(address){
   return (await rows(address)).filter(x=>x.plain&&x.amount===100300000).map(({input})=>({input}));
  },
  async balance(address){
   return (await rows(address)).reduce((s,x)=>s+BigInt(x.amount),0n);
  },
  async received(address,id){
   requireValid(hash(id));
   const paid=(await rows(address)).filter(x=>x.input.txHash===id);
   return paid.length===2&&[95000000,5000000].every((n,i)=>paid.some(x=>x.plain&&x.input.outputIndex===i&&x.amount===n));
  },
  async submit(cbor,id){
   requireValid(hash(id)&&typeof cbor==='string'&&cbor.length<=32768&&/^(?:[0-9a-f]{2})+$/.test(cbor));
   return exchange(url,Socket,async rpc=>{
    const result=await rpc('submitTransaction',{transaction:{cbor}});
    requireValid(result?.transaction?.id===id);
    return id;
   });
  }
 };
}
