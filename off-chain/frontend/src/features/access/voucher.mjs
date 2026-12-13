import {cst,output} from '@meshsdk/core';
import {decode,encode,requireIt} from './identity.mjs';
import {derive} from './passkey.mjs';
import {payer} from './payer.mjs';

export async function voucher(code){
 const id=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('merchant/voucher/preprod/v1'));
 const seed=decode(code);
 try{return await derive(encode(new Uint8Array(id)),seed)}finally{seed.fill(0)}
}
export async function claim(bank,utxos,address,builder,value=14000000n){
 requireIt(value===14000000n||value===7000000n,'Invalid amount');
 requireIt(address.startsWith('addr_test1')&&address!==bank.address,'Check Preprod recipient');
 const valid=utxos.filter(u=>u.output.address===bank.address&&u.output.amount.length===1&&
  u.output.amount[0].unit==='lovelace'&&u.output.amount[0].quantity===String(value));
 requireIt(valid.length===1,'Voucher unavailable or already spent');
 const wallet=payer(bank,valid,[],()=>true);
 wallet.getChangeAddress=async()=>address;
 const tx=await builder.build([output({address,value:{lovelace:5000000n}})],{payer:wallet});
 const body=cst.Transaction.fromCbor(cst.HexBlob(tx.tx)).body();
 const outs=body.outputs();
 requireIt(body.inputs().size()===1&&outs.length===2&&outs.every(o=>o.address().toBech32()===address)
  &&outs.some(o=>o.amount().coin()===5000000n)&&body.fee()>0n&&body.fee()<=500000n
  &&outs.reduce((sum,o)=>sum+o.amount().coin(),0n)+body.fee()===value,'Voucher policy rejected');
 return {tx,wallet};
}
