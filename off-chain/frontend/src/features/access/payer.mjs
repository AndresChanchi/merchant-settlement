import {cst} from '@meshsdk/core';
import {requireIt as check} from './identity.mjs';
export function payer(k,utxos,collateral,active){
 let reviewed;
 return {
  getChangeAddress:async()=>k.address,getNetworkId:async()=>0,
  getUtxos:async()=>utxos,getCollateral:async()=>collateral,
  approve(hash){check(active()&&!reviewed&&/^[a-f0-9]{64}$/.test(hash),'Sign in again');reviewed=hash},
  async signTxWitnesses(raw){
   const hash=reviewed;reviewed=undefined;
   check(hash&&active(),'Approval required');
   const tx=cst.Transaction.fromCbor(cst.HexBlob(raw));
   const body=tx.body(),fee=body.fee();
   check(tx.getId()===hash&&tx.isValid()&&fee>0n&&fee<=2000000n&&
     (body.networkId()??0)===0&&body.outputs().every(o=>o.address().getNetworkId()===0),'Transaction changed or outside Preprod policy');
   const msg=Uint8Array.from(hash.match(/../g),x=>parseInt(x,16));
   const sig=await crypto.subtle.sign('Ed25519',k.privateKey,msg);
   check(await crypto.subtle.verify('Ed25519',k.publicKey,sig,msg)&&active(),'Invalid or expired signature');
   return 'a10081825820'+k.pub+'5840'+Array.from(new Uint8Array(sig),x=>x.toString(16).padStart(2,'0')).join('');
  }
 };
}
