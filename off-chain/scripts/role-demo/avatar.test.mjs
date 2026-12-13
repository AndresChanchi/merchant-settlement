import test from 'node:test';
import assert from 'node:assert/strict';
import {permitted,split} from '../../frontend/src/features/welcome/avatar.mjs';
test('a demo payment is scoped to the approved invoice, address and merchant',()=>{
 const a={merchant:'m',address:'a',marker:'x',gross:100n};
 assert.ok(permitted(a,a));
 for(const key of Object.keys(a))assert.ok(!permitted(a,{...a,[key]:'wrong'}));
 assert.ok(!permitted(a,{...a,gross:40001n}));
 assert.equal(split.reduce((s,n)=>s+n,0n),5000000n);
});

import {DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST,DEFAULT_PROTOCOL_PARAMETERS,serializeData,mConStr0,mConStr1} from '@meshsdk/core';
import {MerchantProtocol} from '../../dist/merchant/protocol.js';
import {intentData,assetUnit} from '../../dist/merchant/abi.js';
import {derive} from '../../frontend/src/features/access/passkey.mjs';
import {payer} from '../../frontend/src/features/access/payer.mjs';
import {publicId} from '../../frontend/src/features/access/identity.mjs';

test('local buyer signs a real Mesh fund body with the 5 tADA split and no CIP-30',async()=>{
 const k=await derive(await publicId('offline','test buyer'),new Uint8Array(32).fill(4));
 const provider={fetchCostModels:async()=>[DEFAULT_V1_COST_MODEL_LIST,DEFAULT_V2_COST_MODEL_LIST,DEFAULT_V3_COST_MODEL_LIST],fetchProtocolParameters:async()=>DEFAULT_PROTOCOL_PARAMETERS};
 const settings={policyId:'79a27b3a483c70b4d816f9ed1fcbe7a7fb5be1c0ea4bd4a16e06bada',tokenName:'73657474696e6773',address:'addr_test1wpu6y7e6fq78pdxczmu7687tu7nlkklpcr4yh49pdcrt4ks5tt75w'};
 const key='03'.repeat(28),asset={policy:'54'.repeat(28),name:'4d532d54455354'};
 const output=(i,address,n,unit,q,data)=>({
  input:{txHash:'ab'.repeat(32),outputIndex:i},
  output:{address,amount:[{unit:'lovelace',quantity:String(n)},...(unit?[{unit,quantity:q}]:[])],...(data?{plutusData:serializeData(data)}:{})}
 });
 const tokens=output(0,k.address,split[0],assetUnit(asset),'40000');
 const collateral=output(1,k.address,split[1]);
 const wallet=payer(k,[tokens,collateral],[collateral],()=>true);
 const p=new MerchantProtocol({network:'preprod',wallet,provider,settings});
 const config=output(2,settings.address,1500000,settings.policyId+settings.tokenName,'1',mConStr0([mConStr0([mConStr0([mConStr0([]),100n,key])]),mConStr1([]),mConStr1([])]));
 const from=1797041429000;
 const terms={marker:'af'.repeat(32),merchant:'89'.repeat(32),asset,gross:10000n,feeBps:100n,feeKey:key,expiresAt:BigInt(from+1800000),reserveAda:6000000n,reserveKey:key};
 const datum={terms,customer:null};
 const utxo=output(3,p.scripts.paymentAddress,6000000,p.scripts.paymentPolicy+terms.marker,'1',intentData(datum));
 const result=await p.fund({datum,utxo},config,k.hash,{from,until:from+180000});
 assert.equal(result.datum.customer,k.hash);
 assert.ok(BigInt(result.built.fee)<=1000000n);
 wallet.approve(result.built.txHash);
 await result.built.sign({partial:false});
});
