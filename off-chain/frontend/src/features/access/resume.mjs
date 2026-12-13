export function resume(raw,client,now,pin){
 try{
  const v=JSON.parse(raw);
  if(!client||v.client!==client||!Number.isSafeInteger(v.until)||v.until<=now||v.until>now+900||
   !/^[A-Za-z0-9_-]{43}$/.test(v.id)||!v.address?.startsWith('addr_test1')||pin(v.id)!==v.address)return null;
  return v;
 }catch{return null}
}
