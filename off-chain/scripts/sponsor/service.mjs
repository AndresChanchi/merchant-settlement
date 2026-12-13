// Relay policy is independent from Mesh, HTTP, and filesystem. No arbitrary CBOR signing.
export const HEX=/^[a-f0-9]{64}$/;
export const KEY=/^[a-f0-9]{56}$/;
export const SEED=/^(?:v2-)?[a-f0-9]{64}\.(0|[1-9]\d{0,4})$/;
export function check(ok,message){if(!ok)throw Error(message);}
const quota=pool=>pool.startsWith('v2-')?4:2;
const slotOK=(pool,n)=>Number.isInteger(n)&&n>0&&n<=quota(pool);
export function validPool(pool){return typeof pool==='string'&&SEED.test(pool)&&Number(pool.split('.')[1])<=65535;}
export function empty(pool,executor){return {version:1,pool,executor,records:[]};}
export function validate(s,pool,executor){
 check(s?.version===1&&s.pool===pool&&s.executor===executor&&Array.isArray(s.records)&&s.records.length<=40,'Invalid or foreign journal');
 const seen=new Set(), counts=new Map();let pending=0;
 for(const r of s.records){
  check(KEY.test(r.key)&&typeof r.address==='string'&&r.address.startsWith('addr_test1')&&HEX.test(r.hash)&&['pending','confirmed','failed'].includes(r.state)&&slotOK(pool,r.slot)&&Number.isSafeInteger(r.created),'Invalid receipt');
  const id=r.key+':'+r.slot;check(!seen.has(id),'Duplicate receipt');seen.add(id);
  const prior=counts.get(r.key)||0;check(r.slot>prior,'Invalid slot ordering');counts.set(r.key,r.slot);
  if(r.state==='pending')pending++;
 }
 check(pending<=1,'Multiple pending transactions');return s;
}
export function feeAllowed(fee){return typeof fee==='bigint'&&fee>0n&&fee<=1_000_000n;}
export function hasGrant(outputs,address,v2=false){
 const matches=n=>outputs.filter(u=>u.output.address===address&&u.output.amount.length===1&&u.output.amount[0].unit==='lovelace'&&u.output.amount[0].quantity===n).length===1;
 return matches(v2?'19000000':'7000000')&&matches('5000000');
}
export function createService({pool,executor,initial,save,recipient,build,observe,max=40,rate=4,clock=Date.now,readCount}){
 check(validPool(pool)&&Number.isInteger(max)&&max>=1&&max<=40&&Number.isInteger(rate)&&rate>=1&&rate<=40,'Invalid relay configuration');
 let state=validate(initial,pool,executor),busy=false,halted=false;const windows=new Map();
 function persist(next){try{save(next);state=next}catch(e){halted=true;throw e}}
 async function reply(key,address){const rows=state.records.filter(r=>r.key===key);const last=rows.at(-1);
  if(last?.state==='pending'||last?.state==='failed')return last.address===address?{pool,state:last.state,count:last.slot,hash:last.hash,next:null}:{pool,state:'other_address',count:last.slot};
  const local=rows.filter(r=>r.state==='confirmed').at(-1)?.slot??0;
  const count=readCount?await readCount(key):local;
  check(Number.isInteger(count)&&count>=0&&count<=quota(pool),'Invalid ledger count');
  if(last&&last.address!==address)return {pool,state:'other_address',count};
  check(count>=local,'Ledger quota changed');
  if(count>local)return {pool,state:'external',count,next:count<quota(pool)?count+1:null};
  return {pool,state:last?.state??'ready',count,...(last?{hash:last.hash}:{}),next:count<quota(pool)?count+1:null};
 }
 function parse(body){check(body&&Object.keys(body).every(k=>['pool','address','slot'].includes(k))&&body.pool===pool,'Wrong pool');const key=recipient(body.address);check(KEY.test(key)&&body.address!==executor,'Invalid recipient');return key;}
 function permit(ip){const now=clock();for(const [k,v] of windows)if(v.until<=now)windows.delete(k);
  if(!windows.has(ip)){check(windows.size<1024,'Rate limit');windows.set(ip,{until:now+3600000,n:0});}
  const entry=windows.get(ip);check(entry.n<rate,'Rate limit');entry.n++;
 }
 async function reconcile(){
  if(busy||halted)return;const r=state.records.find(x=>x.state==='pending');if(!r)return;busy=true;
  try{const result=await observe(r);if(result==='confirmed'||result==='failed')persist({...state,records:state.records.map(x=>x.hash===r.hash?{...x,state:result}:x)});}catch{/* Unknown is not a failed transaction. Keep the journal and stop new submissions. */}finally{busy=false;}
 }
 async function status(body){const key=parse(body);await reconcile();return reply(key,body.address);}
 async function claim(body,ip){
  const key=parse(body);check(slotOK(pool,body.slot),'Invalid grant slot');
  const existing=state.records.find(r=>r.key===key&&r.slot===body.slot);
  if(existing)return reply(key,body.address);
  check(!halted&&!busy&&!state.records.some(r=>r.state==='pending'),'Relay busy or unresolved transaction');
  check(state.records.length<max,'Relay budget exhausted');
  busy=true;
  try{
   const before=await reply(key,body.address);check(before.next===body.slot,'Wrong grant slot');permit(ip);
   const tx=await build(body.address,body.slot);check(HEX.test(tx.hash)&&feeAllowed(tx.fee),'Fee or hash outside relay policy');
   await tx.sign();
   // Journal before broadcast, so crash/timeout never authorizes a fresh grant.
   const record={key,address:body.address,slot:body.slot,hash:tx.hash,state:'pending',created:clock()};
   persist({...state,records:[...state.records,record]});
   try{await tx.submit()}catch{/* Submission is ambiguous; never build a replacement automatically. */}
   return reply(key,body.address);
  }finally{busy=false;}
 }
 return {claim,status,reconcile,snapshot:()=>structuredClone(state)};
}
