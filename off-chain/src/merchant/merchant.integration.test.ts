import { existsSync } from 'node:fs';
import { config as loadDotenv } from 'dotenv';
import { MeshWallet, YaciProvider, TxBuilder, mint, guard, output, resolveNativeScriptHash, deserializeAddress, type BuiltTx, type UTxO } from '@meshsdk/core';
import { describe, it, expect } from 'vitest';
import { hasBundledBlueprint } from '../contract.js';
import { chainTime } from '../settings.js';
import { resolveNetwork, waitForTx, waitUntil } from '../node.js';
import { MerchantProtocol, launchPaymentSettings, type State, type Window } from './protocol.js';
import { assetUnit, invariant, type Account, type Intent, type Lot } from './abi.js';

for(const path of ['../.env','.env.local','.env']) if(existsSync(path)) loadDotenv({path,override:false});
const url=(process.env.INDEXER_URL??'').trim();
const admin=(process.env.YACI_ADMIN_URL??'http://localhost:10000').trim();
const required=(process.env.CARDANO_INIT_REQUIRE_DEVNET??'').trim()!=='';
const ready=url!==''&&hasBundledBlueprint();
if(required&&!ready) describe('Merchant integration gate',()=>{it('requires live indexer and compiled blueprint',()=>{throw new Error('Mandatory merchant E2E cannot skip');});});

const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
function quantity(u:UTxO,unit:string):bigint {return BigInt(u.output.amount.find(a=>a.unit===unit)?.quantity??'0');}
async function poll<T>(f:()=>Promise<T>,accept:(v:T)=>boolean):Promise<T>{
  for(let i=0;i<90;i++){const v=await f();if(accept(v))return v;await sleep(2000);}throw new Error('Timed out reconciling devnet UTxOs');
}
(ready?describe:describe.skip)('Merchant settlement on a real Yaci ledger',()=>{
 it('creates, issues, funds, settles, withdraws, and refunds after expiry',async()=>{
  // This test funds ephemeral local wallets; never invoke a faucet on a public network.
  for(const endpoint of [url,admin]) invariant(['localhost','127.0.0.1','[::1]'].includes(new URL(endpoint).hostname),'Local devnet endpoint required');
  const provider=new YaciProvider(url,admin);
  async function fresh(){
    const brewed=MeshWallet.brew();const words=Array.isArray(brewed)?brewed:String(brewed).split(' ');
    const wallet=new MeshWallet({networkId:0,fetcher:provider,submitter:provider,key:{type:'mnemonic',words}});await wallet.init();
    const address=await wallet.getChangeAddress();const key=deserializeAddress(address).pubKeyHash;invariant(key && key.length===56,'No payment key');
    await provider.addressTopup(address,'10');await provider.addressTopup(address,'10000');await provider.addressTopup(address,'10000');
    await poll(()=>provider.fetchAddressUTxOs(address),u=>u.length>=3);
    return {wallet,address,key,words};
  }
  const merchant=await fresh(), customer=await fresh(), relayer=await fresh();
  const network=await resolveNetwork({network:'preview',networkId:0,provider:{kind:'yaci',url,adminUrl:admin},mnemonic:merchant.words},provider);
  const send=async(b:BuiltTx,label:string)=>{await b.sign();await b.submit();await waitForTx(provider,b.txHash);console.log(`MERCHANT_E2E ${label} ${b.txHash}`);return b.txHash;};
  const find=async(hash:string,address:string,unit:string,expected:bigint)=>{
    const candidates=await poll(()=>provider.fetchAddressUTxOs(address,unit),xs=>xs.some(u=>u.input.txHash===hash&&quantity(u,unit)===expected));
    const matches=candidates.filter(u=>u.input.txHash===hash&&quantity(u,unit)===expected);expect(matches).toHaveLength(1);return matches[0]!;
  };
  const findOutput=async(hash:string,unit:string,expected:bigint)=>{
    const xs=await provider.fetchUTxOs(hash);const match=xs.filter(u=>quantity(u,unit)===expected);expect(match).toHaveLength(1);return match[0]!;
  };
  const seed=async()=>{const xs=await provider.fetchAddressUTxOs(merchant.address);const u=xs.find(u=>u.output.amount.length===1&&quantity(u,'lovelace')>20_000_000n);invariant(u,'No fresh ADA seed');return u;};
  // Mint a devnet-only native asset, never describe it as a redeemable stablecoin.
  const native={type:'sig' as const,keyHash:merchant.key};const asset={policy:resolveNativeScriptHash(native),name:'4d532d54455354'};
  const u=assetUnit(asset);
  const builder=new TxBuilder({network,provider});
  await send(await builder.build([mint.native({script:native,assets:{[asset.name]:40000n}}),guard.pubKey({keyHash:merchant.key}),output({address:customer.address,value:{lovelace:5_000_000n,[u]:40000n}})],{payer:merchant.wallet}),'test-asset');
  const launch=await launchPaymentSettings({provider,network,wallet:merchant.wallet,fee:{paused:false,rate:100n,key:merchant.key}});
  const settingsHash=await send(launch.built,'settings');
  const settings=await find(settingsHash,launch.ref.address,launch.ref.policyId+launch.ref.tokenName,1n);
  const m=new MerchantProtocol({provider,network,wallet:merchant.wallet,settings:launch.ref});
  const c=new MerchantProtocol({provider,network,wallet:customer.wallet,settings:launch.ref});
  const r=new MerchantProtocol({provider,network,wallet:relayer.wallet,settings:launch.ref});
  expect(m.scripts.merchantPolicy).toBe(c.scripts.merchantPolicy);
  const create=await m.createAccount(await seed(),asset,{members:[merchant.key],threshold:1},[merchant.key],5_000_000n);
  const accountHash=await send(create.built,'merchant');
  const a:State<Account>={datum:create.datum,utxo:await find(accountHash,m.scripts.merchantAddress,m.scripts.merchantPolicy+create.datum.marker,1n)};
  const before=async(expiry:bigint):Promise<Window>=>{const now=await chainTime(provider);const until=Math.min(now+180000,Number(expiry));invariant(until>now+15000,'Not enough time before expiry');return {from:Math.max(0,now-2000),until};};
  async function issueAndFund(expiry:bigint){
    const issued=await m.issue(await seed(),a,settings,{gross:10000n,expiresAt:expiry,reserveKey:merchant.key,reserveAda:6_000_000n},[merchant.key],await before(expiry));
    const hash=await send(issued.built,'issue');const marker=m.scripts.paymentPolicy+issued.datum.terms.marker;
    const open:State<Intent>={datum:issued.datum,utxo:await find(hash,m.scripts.paymentAddress,marker,1n)};
    const funded=await c.fund(open,settings,customer.key,await before(expiry));
    const fundedHash=await send(funded.built,'fund');const state:State<Intent>={datum:funded.datum,utxo:await find(fundedHash,m.scripts.paymentAddress,marker,1n)};
    expect(quantity(state.utxo,u)).toBe(10000n);return {state,marker};
  }
  const first=await issueAndFund(BigInt(await chainTime(provider))+600000n);
  // Relayer, not either financial authority, pays for settlement.
  const settleHash=await send(await r.settle(first.state,a,await before(first.state.datum.terms.expiresAt)),'settle');
  const net=await find(settleHash,m.scripts.treasuryAddress,u,9900n);expect(quantity(await findOutput(settleHash,u,100n),u)).toBe(100n);
  expect((await provider.fetchUTxOs(settleHash)).every(x=>quantity(x,first.marker)===0n)).toBe(true);
  const lot:State<Lot>={datum:{marker:a.datum.marker,asset},utxo:net};
  await expect(r.withdraw(a,[lot],[relayer.key],relayer.key)).rejects.toThrow('Merchant threshold');
  const withdrawn=await send(await m.withdraw(a,[lot],[merchant.key],merchant.key),'withdraw');
  expect(quantity(await findOutput(withdrawn,u,9900n),u)).toBe(9900n);
  // Prove the same account remains usable; use a second, distinct marker.
  const second=await issueAndFund(BigInt(await chainTime(provider))+240000n);
  expect(second.marker).not.toBe(first.marker);
  const expiry=Number(second.state.datum.terms.expiresAt);await waitUntil(provider,expiry+2000);
  const now=await chainTime(provider);
  const refundHash=await send(await r.refund(second.state,{from:expiry,until:now+180000}),'refund');
  expect(quantity(await findOutput(refundHash,u,10000n),u)).toBe(10000n);
  expect((await provider.fetchUTxOs(refundHash)).every(x=>quantity(x,second.marker)===0n)).toBe(true);
  expect((await provider.fetchAddressUTxOs(m.scripts.merchantAddress,m.scripts.merchantPolicy+a.datum.marker)).some(x=>x.input.txHash===a.utxo.input.txHash)).toBe(true);
 },900000);
});
