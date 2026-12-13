// Only the public faucet. Never send identity, wallet credentials or signed bytes.
const host='https://preprod.koios.rest/api/v1/';
const fail=(path,code)=>{throw Error('Koios · '+path+' · '+code)};
let personal='';
export function currentToken(){return personal}
function validate(token){
 if(token&&(!/^[A-Za-z0-9._~-]{16,4096}$/.test(token)||/^MS1/i.test(token)))throw Error('Invalid Koios token');
}
export function setToken(token){validate(token);personal=token}
export async function readGrants(bank,request=globalThis.fetch,token=personal){
 validate(token);
 async function read(path,body){
  let r;
  try{
   r=await request(host+path,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
    signal:AbortSignal.timeout(12000),headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  }catch(e){fail(path,e?.name==='TimeoutError'?'timeout':'network')}
  if(r.status!==200)fail(path,'HTTP '+r.status);
  try{return await r.json()}catch{fail(path,'JSON')}
 }
 const g=await read('genesis');
 if(!Array.isArray(g)||g.length!==1||g[0]?.networkid!=='Testnet'||String(g[0]?.networkmagic)!=='1')fail('genesis','invalid');
 const query={_addresses:[bank]};
 let info;
 try{info=await read('address_info',query)}
 catch(e){
  if(!/ · (network|timeout|HTTP 5\d\d)$/.test(e.message))throw e;
  info=[];
 }
 const extended=Array.isArray(info)&&info.length===0;
 const path=extended?'address_utxos':'address_info';
 const rows=extended?await read(path,{...query,_extended:true}):
  Array.isArray(info)&&info.length===1&&info[0]?.address===bank?info[0].utxo_set:null;
 if(!Array.isArray(rows))fail(path,'invalid');
 const seen=new Set(),inputs=[];
 for(const u of rows){
  const h=u?.tx_hash,n=u?.tx_index,k=h+'#'+n;
  if(typeof h!=='string'||!/^([0-9a-f]{64})$/.test(h)||/^0+$/.test(h)||!Number.isSafeInteger(n)||n<0||seen.has(k)
    ||!Array.isArray(u.asset_list)||typeof u.value!=='string'||!(/^[1-9]\d*$/).test(u.value)
    ||((extended||'address' in u)&&u.address!==bank)
    ||(extended&&['datum_hash','inline_datum','reference_script'].some(f=>!(f in u))))fail(path,'invalid');
  seen.add(k);
  if(n<=65535&&u.value==='100300000'&&!u.asset_list.length&&!u.datum_hash&&!u.inline_datum&&!u.reference_script&&!u.is_spent)
   inputs.push({input:{txHash:h,outputIndex:n}});
 }
 return inputs;
}
