export function reserve(amount,entries,key){
 const tickets=(amount-10000000n)/13000000n;
 if(amount<10000000n||(amount-10000000n)%13000000n||Number(tickets)+entries.length>40)throw Error('Invalid reserve');
 const ledger=new Map();
 for(const k of entries){
  const count=1+(ledger.get(k)??0);
  if(!/^[0-9a-f]{56}$/.test(k)||count>2)throw Error('Invalid grant');
  ledger.set(k,count);
 }
 return {tickets:Number(tickets),left:key?2-(ledger.get(key)??0):null,total:Number(amount/1000000n)};
}
