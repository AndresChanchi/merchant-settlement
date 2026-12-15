import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,copyFileSync,mkdirSync,rmSync,existsSync,readdirSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const root=process.cwd();
const dir=mkdtempSync(join(tmpdir(),'merchant-build-'));
const client=process.env.VITE_GOOGLE_CLIENT_ID?.trim()||'';
const local=process.argv.includes('--local');
const fixture=local&&process.argv.includes('--fixture')&&!process.env.VERCEL;
assert(fixture||process.env.VERCEL_ENV==='preview'&&!client||(/^[0-9]+-[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(client)),'Set the public Google web client ID');
assert(!process.env.VITE_GOOGLE_CLIENT_SECRET,'Remove browser client secret');
if(process.env.VERCEL_ENV==='production')assert(process.env.DEMETER_API_KEY?.trim(),'Missing Demeter configuration');
const env=Object.fromEntries(['HOME','PATH','TMPDIR','LANG','XDG_CACHE_HOME','HTTPS_PROXY','HTTP_PROXY','NO_PROXY','BUN_INSTALL_CACHE_DIR','NODE_EXTRA_CA_CERTS','SSL_CERT_FILE','https_proxy','http_proxy'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]));
function run(tool,args,cwd=root){execFileSync(tool,args,{cwd,stdio:'inherit',env})}
function install(url,sha,file){
 const path=join(dir,'release.tgz');
 run('curl',['-q','--proto','=https','--proto-redir','=https','-fsSL','--retry','2','--max-time','120','-o',path,url]);
 assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),sha);
 run('tar',['-xzf',path,'-C',dir,file]);
 return join(dir,file);
}
try{
 run(process.execPath,['--test','tools/vercel/ledger.test.mjs']);
 const aiken=local?'aiken':install('https://github.com/aiken-lang/aiken/releases/download/v1.1.24/aiken-x86_64-unknown-linux-musl.tar.gz',
 'c378acccdaf9533f3375ea623c948d3dcb21f7e8c5ecbb741162c53653470b13','aiken-x86_64-unknown-linux-musl/aiken');
 const bun=local?'bun':install('https://registry.npmjs.org/@oven/bun-linux-x64/-/bun-linux-x64-1.4.5.tgz',
 '0c72edca57b0cbf0a07a242daf0ea8ea96711827f042b80a1c383ce1cc51c771','package/bin/bun');
 env.PATH=dir+'/package/bin:'+env.PATH;
 for(const [file,v] of [[bun,'1.4.5'],[aiken,'1.1.24']])assert(execFileSync(file,['--version'],{env}).toString().includes(v));
 run(aiken,['build'],'on-chain');
 mkdirSync('blueprint',{recursive:true});
 copyFileSync('on-chain/plutus.json','blueprint/plutus.json');
 assert.equal(JSON.parse(readFileSync('blueprint/plutus.json')).validators.length,27);
 run(bun,['install','--frozen-lockfile'],'off-chain');
 run(bun,['run','build'],'off-chain');
 Object.assign(env,{
  MERCHANT_VERCEL_BUILD:'1',VITE_GOOGLE_CLIENT_ID:fixture?'123.apps.googleusercontent.com':client,
  VITE_PUBLIC_PREPROD_ENDPOINT:'/api/blockfrost/api/v0',
  VITE_COMMUNITY_POOL:'v2-0b425857adce2db49d4a8e7e4e4de16458420fc962526a0c0bdd39e2c6bed41e.1',
  VITE_SAPPHIRE_CONTRACT:'0x3C89C9790c8777266510A847e055Ab6c2Ae71Aaa',
  VITE_SAPPHIRE_PUBKEY:fixture?'197f6b23e16c8532c6abc838facd5ea789be0c76b2920334039bfa8b3d368d61':'491bd3d53f8e08b7a9ab2e1f889e7c7ccf5eab5064f63ccebaf92ee2520c93aa',
  VITE_GOOGLE_CLIENT_SECRET:'',VITE_LOCAL_DEMETER:'0',VITE_LOCAL_KOIOS:'0',VITE_ROLE_RUNNER:'0',
  VITE_GRANT_CANISTER:'',VITE_GRANT_OGMIOS:'',VITE_SPONSOR_URL:''
 });
 run(bun,['run','frontend:build'],'off-chain');
 const out='off-chain/frontend/dist';
 assert(existsSync(out+'/auth/callback.html')&&existsSync(out+'/index.html'));
 const expected=new Set([env.VITE_GOOGLE_CLIENT_ID,env.VITE_PUBLIC_PREPROD_ENDPOINT,env.VITE_SAPPHIRE_CONTRACT].filter(Boolean));
 for(const f of readdirSync(out,{recursive:true})){
  if(!statSync(join(out,f)).isFile())continue;
  assert(!f.endsWith('.map')&&!f.includes('.env'));
  const bytes=readFileSync(join(out,f));
  for(const k of [process.env.DEMETER_API_KEY,'CANARY_26',fixture?'':'123.apps.googleusercontent.com'])if(k)assert(!bytes.includes(k),'Unsafe release asset');
  for(const k of expected)if(bytes.includes(k))expected.delete(k);
 }
 assert.equal(expected.size,0,'Incomplete deployment');
 console.log(fixture?'PASS fixture only, never publish':'PASS production bundle');
}finally{rmSync(dir,{recursive:true,force:true})}
