// Only the listed hosts can use the operator's process-scoped DNS fallback.
import dns from 'node:dns';
import {isIPv4} from 'node:net';
import {syncBuiltinESMExports} from 'node:module';
const addresses=new Map([
 [(process.env.DEMETER_API_KEY||'').trim().toLowerCase()+'.cardano-preprod.blockfrost-m1.dmtr.host',process.env.MS_DEMETER_IP],
 ['preprod.koios.rest',process.env.MS_KOIOS_IP],
 ['www.googleapis.com',process.env.MS_GOOGLE_IP]
]);
if([...addresses.values()].some(Boolean)){
 const original=dns.lookup;
 dns.lookup=function(host,opts,cb){
  const ip=addresses.get(host.toLowerCase());
  if(!ip||!isIPv4(ip))return original.apply(this,arguments);
  if(typeof opts==='function'){cb=opts;opts={}}
  if(opts?.all)queueMicrotask(()=>cb(null,[{address:ip,family:4}]));
  else queueMicrotask(()=>cb(null,ip,4));
 };
 syncBuiltinESMExports();
}
