export function endpoint(raw,origin){
 if(!raw)return null;
 try{const u=new URL(raw);const local=['http://localhost:5173','http://127.0.0.1:5173'].includes(origin);
  if(u.username||u.password||u.search||u.hash||!(u.protocol==='https:'||local&&['http://localhost:5175','http://127.0.0.1:5175'].includes(u.origin)))return null;
  return u.href.replace(/\/$/,'');
 }catch{return null;}
}
export function receipt(data,pool){
 const max=pool.startsWith('v2-')?4:2;
 if(data?.pool!==pool||!['ready','pending','confirmed','failed','other_address','external'].includes(data.state)||(!Number.isInteger(data.count)||data.count<0||data.count>max)||!((Number.isInteger(data.next)&&data.next>=1&&data.next<=max||data.next===null)||data.state==='other_address'&&data.next===undefined))throw Error('Invalid relay receipt');
 if(['pending','confirmed','failed'].includes(data.state)&&!(/^[0-9a-f]{64}$/.test(data.hash??'')))throw Error('Invalid transaction hash');
 if(data.state==='ready'&&(data.count!==0||data.next!==1)||data.state==='pending'&&(data.count<1||data.next!==null)||data.state==='confirmed'&&(data.count<1||data.next!==(data.count<max?data.count+1:null))||data.state==='failed'&&data.next!==null||data.state==='external'&&(data.count<1||data.next!==(data.count<max?data.count+1:null)))throw Error('Invalid relay state');
 return data;
}
export async function request(base,pool,address,slot,fetcher=fetch){
 const response=await fetcher(base+(slot===undefined?'/status':'/claim'),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pool,address,...(slot===undefined?{}:{slot})}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(60000)});
 const data=await response.json();if(!response.ok)throw Error(typeof data.error==='string'?data.error.slice(0,160):'Relay unavailable');
 return receipt(data,pool);
}
