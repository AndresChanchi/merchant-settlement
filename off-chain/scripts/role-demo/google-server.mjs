import {createServer} from 'node:http';
import {readFileSync,writeFileSync,existsSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {MeshWallet,TxBuilder} from '@meshsdk/core';
import {PreprodKoios} from '../../dist/merchant/preprod.js';
import {createIssuer,origin,grant} from './issuer.mjs';
import {seal,unseal} from './vault.mjs';

const file=name=>join(process.env.MS_PRIVATE_DIR,name);
const vault=file('sponsor.json');
const ledger=file('grants.json');
const password=process.env.MS_OPERATOR;
delete process.env.MS_OPERATOR;
const init=process.argv[2]==='init';
const provider=new PreprodKoios();
let wallet;
if(password){
 if(init&&!existsSync(vault)){
  const mnemonic=MeshWallet.brew();
  const words=Array.isArray(mnemonic)?mnemonic:mnemonic.split(' ');
  writeFileSync(vault,JSON.stringify(seal({words},password)),{flag:'wx',mode:0o600});
 }
 const {words}=unseal(JSON.parse(readFileSync(vault,'utf8')),password);
 wallet=new MeshWallet({networkId:0,fetcher:provider,submitter:provider,key:{type:'mnemonic',words}});
 await wallet.init();
 console.log('Preprod sponsor',await wallet.getChangeAddress());
 if(init)process.exit(0);

}
const root=readFileSync(file('google-root'));
if(root.length!==32)throw Error('Wrong issuer root');
const issuer=createIssuer(root,process.env.VITE_GOOGLE_CLIENT_ID);
const rows=existsSync(ledger)?JSON.parse(readFileSync(ledger,'utf8')):[];
let queue=Promise.resolve();
function sponsor(address){
 const build=async outputs=>{
  await provider.get('genesis');
  return new TxBuilder({network:'preprod',provider}).build(outputs,{payer:wallet});
 };
 function reserve(row){
  const next=[...rows,row];
  writeFileSync(ledger+'.tmp',JSON.stringify(next),{mode:0o600});
  renameSync(ledger+'.tmp',ledger);
  rows.push(row);
 }
 queue=queue.then(()=>grant(address,rows,build,reserve)).catch(()=>({status:'inspect'}));
 return queue;
}
createServer(async(req,res)=>{
 function reply(status,data){
  res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(data));
 }
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json'){
  return reply(403,{});
 }
 try{
  if(req.url==='/begin')return reply(200,await issuer.begin());
  if(req.url!=='/open')return reply(404,{});
  let body='';
  for await(const chunk of req){
   body+=chunk;
   if(body.length>18000)return reply(413,{});
  }
  const {state,token}=JSON.parse(body);
  const account=await issuer.open(state,token);
  const funding={status:wallet?'queued':'off'};
  if(wallet)void sponsor(account.address).then(result=>console.log('Preprod grant',result.status,result.hash??''));
  reply(200,{...account,funding});
 }catch{reply(401,{error:'Sign-in failed'})}
}).listen(5175,'127.0.0.1');
