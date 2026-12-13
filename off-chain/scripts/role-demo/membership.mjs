// Experimental Schnorr OR proof. Isolated from authorization and payments.
// Verifiers must supply a trusted roster and consume fresh challenges once.
import s from 'libsodium-wrappers-sumo';
await s.ready;
const base=s.crypto_scalarmult_ristretto255_base, mul=s.crypto_scalarmult_ristretto255;
const random=s.crypto_core_ristretto255_scalar_random,reduce=s.crypto_core_ristretto255_scalar_reduce;
const add=s.crypto_core_ristretto255_scalar_add,sub=s.crypto_core_ristretto255_scalar_sub;
const hex=x=>s.to_hex(x),zero=new Uint8Array(32);
function check(ok){if(!ok)throw Error('Invalid membership statement')}
function bytes(x){check(typeof x==='string'&&/^[0-9a-f]{64}$/.test(x));return s.from_hex(x)}
function scalar(x){
 const a=bytes(x),w=new Uint8Array(64);w.set(a);
 check(s.memcmp(a,reduce(w))&&!s.is_zero(a));return a;
}
function roster(keys,nonce,context){
 check(keys.length>=2&&keys.length<=32&&new Set(keys).size===keys.length);
 bytes(nonce);check(typeof context==='string'&&context.length>0&&context.length<=512);
 return keys.map(k=>{const p=bytes(k);check(!s.is_zero(p)&&s.crypto_core_ristretto255_is_valid_point(p));return p});
}
function challenge(keys,nonce,context,commitments){
 const transcript=JSON.stringify(['merchant/preprod/ristretto/or/v1',keys,nonce,context,commitments.map(hex)]);
 return reduce(s.crypto_hash_sha512(s.from_string(transcript)));
}
const rebuild=(p,c,z)=>s.crypto_core_ristretto255_add(base(z),mul(c,p));
export function enroll(){const secret=random();return {secret,pub:hex(base(secret))}}
export function prove(secret,keys,nonce,context){
 const points=roster(keys,nonce,context),i=keys.indexOf(hex(base(secret)));
 check(i>=0);
 const r=random();
 try{
  const cs=keys.map(()=>random()),zs=keys.map(()=>random());
  const commitments=points.map((p,j)=>i===j?base(r):rebuild(p,cs[j],zs[j]));
  cs[i]=sub(challenge(keys,nonce,context,commitments),cs.reduce((a,c,j)=>i===j?a:add(a,c),zero));
  zs[i]=sub(r,s.crypto_core_ristretto255_scalar_mul(cs[i],secret));
  return cs.map((c,j)=>[hex(c),hex(zs[j])]);
 }finally{s.memzero(r)}
}
export function verify(keys,nonce,context,proof){
 try{
  const points=roster(keys,nonce,context);
  check(Array.isArray(proof)&&proof.length===keys.length);
  let total=zero;
  const commitments=points.map((p,j)=>{
   const row=proof[j];check(Array.isArray(row)&&row.length===2);
   const c=scalar(row[0]);total=add(total,c);
   return rebuild(p,c,scalar(row[1]));
  });
  return s.memcmp(total,challenge(keys,nonce,context,commitments));
 }catch{return false}
}

// OR of equality-of-discrete-log proofs. The second base is derived from
// the campaign alone so changing the destination cannot reset the tag.
function scope(campaign){
 check(typeof campaign==='string'&&campaign.length>0&&campaign.length<=256);
 return s.crypto_core_ristretto255_from_hash(s.crypto_hash_sha512(s.from_string('ms/preprod/nullifier/v1/'+campaign)));
}
function bind(keys,nonce,campaign,action,tag,pairs){
 const transcript=JSON.stringify(['ms/preprod/dleq/v1',keys,nonce,campaign,action,tag,pairs.map(pair=>pair.map(hex))]);
 return reduce(s.crypto_hash_sha512(s.from_string(transcript)));
}
function both(p,h,t,c,z){
 return [rebuild(p,c,z),s.crypto_core_ristretto255_add(mul(z,h),mul(c,t))];
}
export function proveOnce(secret,keys,nonce,campaign,action){
 const points=roster(keys,nonce,action),i=keys.indexOf(hex(base(secret)));
 check(i>=0);
 const h=scope(campaign),t=mul(secret,h),tag=hex(t),r=random();
 try{
  const cs=keys.map(()=>random()),zs=keys.map(()=>random());
  const pairs=points.map((p,j)=>i===j?[base(r),mul(r,h)]:both(p,h,t,cs[j],zs[j]));
  cs[i]=sub(bind(keys,nonce,campaign,action,tag,pairs),cs.reduce((a,c,j)=>i===j?a:add(a,c),zero));
  zs[i]=sub(r,s.crypto_core_ristretto255_scalar_mul(cs[i],secret));
  return {tag,proof:cs.map((c,j)=>[hex(c),hex(zs[j])])};
 }finally{s.memzero(r)}
}
export function consume(seen,keys,nonce,campaign,action,packet){
 try{
  const {tag,proof}=packet,h=scope(campaign),t=bytes(tag),points=roster(keys,nonce,action);
  check(!seen.has(tag)&&s.crypto_core_ristretto255_is_valid_point(t)&&!s.is_zero(t));
  check(Array.isArray(proof)&&proof.length===points.length);
  let total=zero;
  const pairs=points.map((p,j)=>{
   const row=proof[j];check(Array.isArray(row)&&row.length===2);
   const c=scalar(row[0]);total=add(total,c);return both(p,h,t,c,scalar(row[1]));
  });
  check(s.memcmp(total,bind(keys,nonce,campaign,action,tag,pairs)));
  seen.add(tag);return true;
 }catch{return false}
}
