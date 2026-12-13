import {generateKeyPairSync} from 'node:crypto';
import {attest} from '../../../tools/openid-oracle/local.mjs';
import {identify,registry,datum} from './protocol.mjs';
import {serializeData,TxBuilder} from '@meshsdk/core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {Lucid,Emulator,Data,Constr,credentialToAddress,keyHashToCredential,mintingPolicyToId,validatorToAddress,CML}=await import(pathToFileURL(process.argv[2]));
const signer=CML.PrivateKey.generate_ed25519();
const addr=credentialToAddress('Custom',keyHashToCredential(signer.to_public().hash().to_hex()));
const ledger=new Emulator([30n,12n,7n].map(n=>({address:addr,assets:{lovelace:n*1000000n}})));
const lucid=await Lucid(ledger,'Custom');
lucid.selectWallet.fromPrivateKey(signer.to_bech32());
ledger.awaitSlot(100);
const [seed]=await lucid.utxosAt(addr);
const ref=seed.txHash+'.'+seed.outputIndex,domain='cd'.repeat(32);
const {privateKey}=generateKeyPairSync('ec',{namedCurve:'secp256k1'});
const sample=(kid,t)=>attest({keys:[{kid,alg:'RS256',use:'sig',kty:'RSA',e:'AQAB',n:Buffer.alloc(256,129).toString('base64url')}]},identify(domain,ref),t,t+300000,privateKey);
const a=sample('first',ledger.now()-10000),b=sample('second',ledger.now()-5000);
const reg=registry(undefined,domain,ref,a.publicKey);
const script={type:'PlutusV3',script:reg.script.code};
assert.equal(mintingPolicyToId(script),reg.policyId);
assert.equal(validatorToAddress('Custom',script),reg.address);
async function build(x,prior,signature=x.signature){
 const action=Data.to(new Constr(0,[0n,signature]));
 const tx=lucid.newTx();
 if(prior)tx.collectFrom([prior],action).attach.SpendingValidator(script);
 else tx.collectFrom([seed]).mintAssets({[reg.unit]:1n},action).attach.MintingPolicy(script);
 return tx.pay.ToContract(reg.address,{kind:'inline',value:serializeData(datum(x.snapshot))},{lovelace:5000000n,[reg.unit]:1n})
 .validFrom(ledger.now()-2000).validTo(ledger.now()+100000).complete();
}
async function send(tx){
 const signed=await (await tx).sign.withWallet().complete();
 const hash=await signed.submit();ledger.awaitBlock(1);
 const rows=await lucid.utxosAt(reg.address);
 assert.equal(rows.length,1);assert.equal(rows[0].txHash,hash);
 console.log('PASS Plutus V3',hash);return rows[0];
}
const first=await send(build(a));
await assert.rejects(build(a,first));
await assert.rejects(build(b,first,a.signature));
await send(build(b,first));
