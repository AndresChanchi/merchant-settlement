import type {Connect,Plugin} from 'vite';
import {allowed} from '../src/merchant/routes';


const createHandler=(key:string):Connect.NextHandleFunction=>async(req,res,next)=>{
  const path=req.url??'';
  const block=path.startsWith('/api/blockfrost/api/v0/');
  if(!block&&!path.startsWith('/api/koios/'))return next();
  const suffix=path.slice('/api/blockfrost/api/v0/'.length);
  const valid=block?!!key&&/^[A-Za-z0-9_-]+$/.test(key)&&!suffix.includes('..')&&
    (req.method==='GET'?/^(genesis|blocks|epochs|addresses|txs|scripts|assets|accounts|network)([/?][a-zA-Z0-9_/?=&.-]*)?$/.test(suffix):
     req.method==='POST'&&['tx/submit','utils/txs/evaluate','utils/txs/evaluate/utxos'].includes(suffix)):
    allowed(req.method??'',path);
  const stop=(code:number)=>{res.statusCode=code;res.end();};
  res.setHeader('cache-control','no-store');
  const origin='http://'+req.headers.host;
  if(!['127.0.0.1:5173','localhost:5173'].includes(req.headers.host??'')||(req.headers.origin&&req.headers.origin!==origin)
    ||(req.method==='POST'&&req.headers.origin!==origin)||!valid)return stop(403);
  try{
    const headers:Record<string,string>={accept:'application/json'};
    let body:Uint8Array<ArrayBuffer>|undefined;
    if(req.method==='POST'){
      const type=path.endsWith('/submittx')||suffix==='tx/submit'||suffix==='utils/txs/evaluate'?'application/cbor':'application/json';
      if(req.headers['content-type']?.split(';')[0]!==type)return stop(415);
      headers['content-type']=type;
      const chunks=[];let size=0;
      for await(const chunk of req){
        size+=chunk.length;if(size>262144)return stop(413);chunks.push(chunk);
      }
      body=new Uint8Array(Buffer.concat(chunks));
      if(path.endsWith('/ogmios')&&JSON.parse(new TextDecoder().decode(body)).method!=='evaluateTransaction')return stop(403);
    }
    const response=await fetch(block?'https://'+key+'.cardano-preprod.blockfrost-m1.dmtr.host/api/v0/'+suffix:'https://preprod.koios.rest/api/v1/'+path.slice('/api/koios/'.length),
      {method:req.method,headers,body,redirect:'error',signal:AbortSignal.timeout(30000)});
    if(!response.ok)return stop(response.status);
    let size=0;const output=[];
    if(!response.body)return stop(502);
    for await(const chunk of response.body){
      size+=chunk.length;if(size>8388608)return stop(502);output.push(chunk);
    }
    res.statusCode=response.status;
    res.setHeader('content-type','application/json');
    res.setHeader('x-content-type-options','nosniff');
    res.end(Buffer.concat(output));
  }catch{stop(502);}
};
export function relay(key:string):Plugin{
  const handler=createHandler(key);
  return {name:'preprod-loopback',
    configureServer(server){server.middlewares.use(handler);},
    configurePreviewServer(server){server.middlewares.use(handler);}};
}
