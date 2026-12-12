// Process-scoped fallback. TLS and the original hostname still apply.
import dns from 'node:dns';
import {isIPv4} from 'node:net';
import {syncBuiltinESMExports} from 'node:module';
const ip=process.env.MS_KOIOS_IP;
if(ip){
 if(!isIPv4(ip))throw Error('Invalid Koios IPv4 address');
 const original=dns.lookup;
 dns.lookup=function(host,opts,cb){
  if(host!=='preprod.koios.rest')return original.apply(this,arguments);
  if(typeof opts==='function'){cb=opts;opts={}}
  if(opts?.all)queueMicrotask(()=>cb(null,[{address:ip,family:4}]));
  else queueMicrotask(()=>cb(null,ip,4));
 };
 syncBuiltinESMExports();
}
