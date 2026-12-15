// Authenticated IC replies. A non-replicated HTTPS response still trusts one replica.
const bank='addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62';
function check(ok){if(!ok) throw Error('Preprod grant service unavailable')}
const hash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s)&&!/^0+$/.test(s);
export async function actorFor(canisterId){
 const {Actor,HttpAgent}=await import('@icp-sdk/core/agent');
 const agent=await HttpAgent.create({host:'https://icp-api.io',retryTimes:0});
 return Actor.createActor(({IDL})=>{
  const bytes=IDL.Vec(IDL.Nat8);
  return IDL.Service({
   snapshot:IDL.Func([IDL.Text],[IDL.Variant({Ok:bytes,Err:IDL.Text})],[]),
   broadcast:IDL.Func([bytes],[IDL.Variant({Ok:IDL.Text,Err:IDL.Text})],[]),
   remaining:IDL.Func([],[IDL.Nat32],['query'])
  });
 },{agent,canisterId});
}
export function icGrants(connect){
 async function rows(address){
  check(/^addr_test1v[a-z0-9]{52}$/.test(address));
  const result=await (await connect()).snapshot(address===bank?'':address);
  check(result?.Ok instanceof Uint8Array&&result.Ok.length<=65536);
  const list=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(result.Ok));
  check(Array.isArray(list)&&list.length<=1000);
  const seen=new Set();
  return list.map(r=>{
   const key=r.tx_hash+'#'+r.tx_index;
   check(hash(r.tx_hash)&&r.address===address&&Number.isSafeInteger(r.tx_index)&&r.tx_index>=0&&r.tx_index<=65535&&!seen.has(key));
   seen.add(key);
   check(r.is_spent===false&&typeof r.value==='string'&&/^[1-9][0-9]{0,16}$/.test(r.value)&&Array.isArray(r.asset_list));
   return {input:{txHash:r.tx_hash,outputIndex:r.tx_index},amount:BigInt(r.value),
    plain:!r.asset_list.length&&r.datum_hash===null&&r.inline_datum===null&&r.reference_script===null};
  });
 }
 return {
  async balance(address){return (await rows(address)).reduce((sum,r)=>sum+r.amount,0n)},
  async inventory(address){
   check(address===bank);
   return (await rows(address)).filter(x=>x.plain&&x.amount===100300000n).map(({input})=>({input}));
  },
  async received(address,id){
   check(hash(id));
   const paid=(await rows(address)).filter(x=>x.input.txHash===id);
   return paid.length===2&&[95000000n,5000000n].every((n,i)=>paid.some(x=>x.plain&&x.input.outputIndex===i&&x.amount===n));
  },
  async submit(raw,id){
   check(hash(id)&&/^(?:[0-9a-f]{2}){228,230}$/.test(raw));
   const result=await (await connect()).broadcast(Uint8Array.from(raw.match(/../g),x=>parseInt(x,16)));
   check(result?.Ok===id);
   return id;
  }
 };
}
export function icTransport(canisterId){
 let actor;
 return icGrants(()=>actor??=actorFor(canisterId).catch(e=>{actor=undefined;throw e}));
}
