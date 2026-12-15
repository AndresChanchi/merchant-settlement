// Fixed Preprod transport. Per-process limits complement project-wide firewall rules.
const prefix='/api/blockfrost/api/v0/';
const upstream='https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0/';
const headers={'cache-control':'no-store','x-content-type-options':'nosniff'};
const fail=status=>Response.json({status_code:status,error:'Preprod request unavailable'},{status,headers});
const asset='[a-f0-9]{56}(?:[a-f0-9]{2}){0,32}';
const paged=new RegExp('^(?:addresses/addr_test1[0-9a-z]{52,180}/(?:transactions|utxos(?:/'+asset+')?)|assets/'+asset+'/addresses|assets/policy/[0-9a-f]{56})$');
const read=new RegExp('^(?:genesis|blocks/(?:latest|[0-9a-f]{64})|epochs/(?:latest|[0-9]{1,8})/parameters|txs/[0-9a-f]{64}(?:/utxos)?|scripts/[0-9a-f]{56}(?:/cbor|/json)?|assets/'+asset+')$');
function target(u,method){
 const q=u.searchParams;
 let path=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):'';
 if(path&&q.getAll('resource').length===1&&q.get('resource')===path)q.delete('resource');
 if(u.pathname==='/api/ledger'&&q.getAll('resource').length===1){
  path=q.get('resource');q.delete('resource');
 }
 if(!path||/[^a-zA-Z0-9_\/]/.test(path))return;
 if(method==='POST')return !q.size&&['tx/submit','utils/txs/evaluate','utils/txs/evaluate/utxos'].includes(path)?path:undefined;
 if(method!=='GET')return;
 if(read.test(path)&&!q.size)return path;
 if(!paged.test(path))return;
 for(const [k,v] of q){
  if(q.getAll(k).length!==1)return;
  if(k==='order'? !['asc','desc'].includes(v) : !['page','count'].includes(k)||!/^([1-9][0-9]?|100)$/.test(v))return;
 }
 return path+(q.size?'?'+q:'');
}
async function bytes(stream,limit){
 if(!stream)return null;
 const parts=[];let n=0;
 for await(const chunk of stream){
  n+=chunk.length;if(n>limit)return null;
  parts.push(chunk);
 }
 return n?Buffer.concat(parts):null;
}
let start=0,total=0,writes=0;
export default {async fetch(req){
 try{
  const u=new URL(req.url),h=req.headers,method=req.method;
  const path=target(u,method);
  const origin=h.get('origin');
  if(!path||(origin&&origin!==u.origin)||(method==='POST'&&origin!==u.origin)||h.get('sec-fetch-site')==='cross-site')return fail(403);
  const key=process.env.DEMETER_API_KEY;
  if(!key||!/^[A-Za-z0-9_-]{8,255}$/.test(key))return fail(503);
  const opts={method,headers:{accept:'application/json',project_id:key},redirect:'error',signal:AbortSignal.timeout(24000)};
  if(method==='POST'){
   const json=path.endsWith('/utxos'),type=json?'application/json':'application/cbor';
   if(h.get('content-type')?.split(';')[0].trim()!==type)return fail(415);
   const body=await bytes(req.body,json?262144:16384);
   if(!body)return fail(413);
   if(json){
    let data;try{data=JSON.parse(body)}catch{return fail(400)}
    if(typeof data?.cbor!=='string'||data.cbor.length>32768||!/^([0-9a-fA-F]{2})+$/.test(data.cbor)||
       Object.keys(data).some(k=>!['cbor','additionalUtxoSet'].includes(k)))return fail(400);
   }else if(body[0]!==0x84&&body[0]!==0x9f)return fail(400);
   opts.body=body;opts.headers['content-type']=type;
  }
  if(Date.now()-start>=10000){start=Date.now();total=writes=0}
  if(++total>90||(method==='POST'&&++writes>10))return fail(429);
  const res=await fetch(upstream+path,opts);
  if(!res.ok)return fail([400,404,409,425,429].includes(res.status)?res.status:502);
  const data=await bytes(res.body,4000000);
  if(!data||data.includes(key))return fail(502);
  const plain=data.toString('utf8').trim();
  if(path==='tx/submit'&&/^[0-9a-f]{64}$/.test(plain))return Response.json(plain,{status:res.status,headers});
  const value=JSON.parse(data);
  if(path==='genesis'&&Number(value?.network_magic)!==1)return fail(502);
  if(path==='tx/submit'&&(typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value)))return fail(502);
  return new Response(data,{status:res.status,headers:{...headers,'content-type':'application/json'}});
 }catch{return fail(502)}
}};
