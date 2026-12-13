// Test-only Vite entry. Never include in frontend/dist.
import {BrowserWallet,TxBuilder,output,cst,DEFAULT_PROTOCOL_PARAMETERS} from '@meshsdk/core';
import {Buffer} from 'buffer';
import {publicId} from '../../frontend/src/features/access/identity.mjs';
import {derive} from '../../frontend/src/features/access/passkey.mjs';
import {issue,restore} from '../../frontend/src/features/access/portable.mjs';
import {payer} from '../../frontend/src/features/access/payer.mjs';
import {providers} from '../../frontend/src/features/access/account.mjs';
import bridge from 'crypto';
const check=(v,label)=>{if(!v)throw Error(label)};
window.probe=async code=>{
 const id=await publicId('fixture','adapter');
 if(!code){
  const a=await issue(id);
  return {code:a.code,address:a.key.address};
 }
 const k=await restore(id,code);
 check(!k.privateKey.extractable,'MS1');
 const v=Buffer.alloc(131088,0);
 const part=v.subarray(4,-4);
 check(bridge.randomFillSync(part,4,131072)===part,'reference');
 check(!v.subarray(0,8).some(Boolean)&&!v.subarray(-8).some(Boolean)&&v.subarray(8,40).some(Boolean)&&v.subarray(-40,-8).some(Boolean),'offset');
 const entropy='11'.repeat(16);
 const root=cst.buildBip32PrivateKey(entropy,'test');
 const pub=cst.buildKeys(root.hex(),0).paymentKey.toPublic();
 const address=cst.buildEnterpriseAddress(0,cst.Hash28ByteBase16(pub.hash().hex())).toAddress().toBech32();
 const receiver=await derive(id,new Uint8Array(32).fill(4));
 const utxo={input:{txHash:'aa'.repeat(32),outputIndex:0},output:{address:k.address,amount:[{unit:'lovelace',quantity:'10000000'}]}};
 const w=payer(k,[utxo],[],()=>true);
 const b=await new TxBuilder({network:'preprod',params:DEFAULT_PROTOCOL_PARAMETERS}).build([output({address:receiver.address,value:{lovelace:2000000n}})],{payer:w});
 const unsigned=b.tx;
 w.approve(b.txHash);await b.sign({partial:false});
 // Synthetic extension transport only. The actual signer signs and verifies Ed25519.
 window.cardano={};
 for(const name of ['brave','eternl']){
  window.cardano[name]={name,enable:async()=>({getNetworkId:async()=>0,getChangeAddress:async()=>'60'+k.hash,signTx:async tx=>w.signTxWitnesses(tx)})};
  check(providers(window.cardano).some(([n])=>n===name),'discovery');
  const wallet=await BrowserWallet.enable(name);
  check(await wallet.getNetworkId()===0&&await wallet.getChangeAddress()===k.address,'CIP30 address');
  w.approve(b.txHash);
  const signed=cst.Transaction.fromCbor(cst.HexBlob(await wallet.signTx(unsigned,true)));
  check(signed.getId()===b.txHash&&signed.witnessSet().vkeys()?.values().length===1,'CIP30 witness');
 }
 return {recovered:k.address,address,receiver:receiver.address,
  digest:bridge.pbkdf2Sync('test',Buffer.from(entropy,'hex'),4096,96,'sha512').toString('hex')};
};
