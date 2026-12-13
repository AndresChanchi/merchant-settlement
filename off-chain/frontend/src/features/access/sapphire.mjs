import {cst} from '@meshsdk/core';
const check=ok=>{if(!ok)throw Error('Invalid Sapphire grant')};
const word=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x)&&!/^0+$/.test(x);
const index=n=>Number.isInteger(n)&&n>=0&&n<=65535;
const bytes=h=>Uint8Array.from(h.match(/../g),x=>parseInt(x,16));
export function eligible({input,output},address){
 return word(input.txHash)&&index(input.outputIndex)&&output.address===address&&
  !output.dataHash&&!output.plutusData&&!output.scriptRef&&output.amount.length===1&&
  output.amount[0].unit==='lovelace'&&output.amount[0].quantity==='100300000';
}
export async function sourceAddress(pub){
 check(word(pub));await cst.Crypto.ready();
 const key=cst.Ed25519PublicKey.fromHex(pub).hash().hex();
 return cst.buildEnterpriseAddress(0,cst.Hash28ByteBase16(key)).toAddress().toBech32();
}
export function body({txHash,outputIndex:n},dest){
 check(word(txHash)&&index(n)&&/^[a-f0-9]{56}$/.test(dest)&&!/^0+$/.test(dest));
 const ix=(n<24?'':n<256?'18':'19')+n.toString(16).padStart(n<256?2:4,'0');
 return 'a30081825820'+txHash+ix+'018282581d60'+dest+'1a05a995c082581d60'+dest+'1a004c4b40021a000493e0';
}
export async function signedGrant(input,dest,pub,sig){
 check(word(pub)&&/^[0-9a-f]{128}$/.test(sig));
 const b=body(input,dest),id=cst.blake2b.hash(b,32);
 const key=await crypto.subtle.importKey('raw',bytes(pub),'Ed25519',false,['verify']);
 check(await crypto.subtle.verify('Ed25519',key,bytes(sig),bytes(id)));
 const raw='84'+b+'a10081825820'+pub+'5840'+sig+'f5f6';
 check(cst.Transaction.fromCbor(cst.HexBlob(raw)).getId()===id);
 return {id,raw};
}
export async function witness(to,pub,input,dest){
 check(/^0x[0-9a-fA-F]{40}$/.test(to)&&word(pub));
 body(input,dest);
 async function rpc(method,params){
  const resp=await fetch('https://testnet.sapphire.oasis.io',{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(30000)});
  check(resp.ok);const x=await resp.json();check(x.id===1&&x.jsonrpc==='2.0'&&typeof x.result==='string'&&!x.error);return x.result;
 }
 const call=data=>rpc('eth_call',[{to,data,gas:'0x989680'},'latest']);
 check(await rpc('eth_chainId',[])==='0x5aff');
 check(await call('0x63ffab31')==='0x'+pub);
 const result=await call('0x4bb49b21'+input.txHash+input.outputIndex.toString(16).padStart(64,'0')+dest.padEnd(64,'0'));
 check(/^0x[a-f0-9]{128}$/.test(result));
 return signedGrant(input,dest,pub,result.slice(2));
}
