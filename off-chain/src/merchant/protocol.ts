import {allocation,type Rule} from './terms.js';
import { cst, applyParamsToScript, resolveScriptHash, resolveDataHash, deserializeDatum, deserializeAddress, serializeAddressObj, pubKeyAddress, networkConfig, TxBuilder, spend, mint, output, referenceInput, guard, validity, type BuiltTx, type Data, type NetworkInput, type TxWallet, type UTxO, toMeshUtxo } from '@meshsdk/core';
import { launchParts } from '@contracts-library/meshjs';
import { bundledBlueprint, findValidator, type Blueprint, type GiftCardProvider, type SettingsRef } from '../contract.js';
import { settingsScriptFor, settingsRefFor, type SettingsDeployment } from '../settings.js';
import { split } from '../accounting/fees.js';
import { type Account, type Asset, type Root, type Fee, type Terms, type Intent, type Lot, type Seed, invariant, hex, bounded, authorized, assetUnit, markerName, accountData, lotData, feeData, intentData, redeemer } from './abi.js';

export type ProtocolInput = {provider: GiftCardProvider; network: NetworkInput; wallet: TxWallet; settings: SettingsRef};
export type Window = {from: number; until: number}; // POSIX milliseconds, not slots
export type Script = {code: string; version: 'V3'};
export type Value = Record<string,bigint>;
export type State<T> = {utxo: UTxO; datum: T};
export type Scripts = {merchant: Script; treasury: Script; payment: Script; merchantPolicy: string; treasuryHash: string; paymentPolicy: string; merchantAddress: string; treasuryAddress: string; paymentAddress: string};
// Use the same CBOR representation as MeshJS transaction parts.
const script = (code: string): Script => ({
  code: cst.normalizePlutusScript(code, 'DoubleCBOR'),
  version: 'V3',
});
const unit = (policy: string, marker: string) => hex(policy,28)+hex(marker,32);
const sameAsset = (a: Asset,b: Asset) => assetUnit(a)===assetUnit(b);
const valueOf = (u: UTxO): Value => Object.fromEntries(u.output.amount.map(a=>[a.unit,BigInt(a.quantity)]));
function exactValue(u: UTxO, expected: Value) {
  const actual = valueOf(u); invariant(u.output.amount.length===Object.keys(actual).length,'Duplicate value units');
  invariant(Object.keys(actual).length===Object.keys(expected).length && Object.entries(expected).every(([k,v])=>actual[k]===v),'Unexpected UTxO value');
}
function inline(u: UTxO,address: string,data: Data) {
  invariant(u.output.address===address && !u.output.scriptRef && !!u.output.plutusData,'Unexpected script output');
  invariant(resolveDataHash(u.output.plutusData,'CBOR')===resolveDataHash(data),'Datum does not match resolved UTxO');
}
function reserveValue(t: Terms): Value { return {lovelace:t.reserveAda}; }
function intentValue(policy: string,i: Intent): Value {
  const t=i.terms; invariant(t.asset.policy!==policy,'Settlement asset collides with marker policy');
  return {...reserveValue(t),[unit(policy,t.marker)]:1n,...(i.customer===null?{}:{[assetUnit(t.asset)]:t.gross})};
}
function distinctKeys(keys: readonly string[]) { return [...new Set(keys.map(k=>hex(k,28)))].map(keyHash=>guard.pubKey({keyHash})); }
function window(w: Window, expiry: bigint, expired=false) {
  invariant(Number.isSafeInteger(w.from)&&Number.isSafeInteger(w.until)&&w.from>=0&&w.from<w.until,'Invalid finite window');
  invariant(expired?BigInt(w.from)>=expiry:BigInt(w.until)<=expiry,'Window crosses expiry');
  return validity(w);
}
function payout(key: string,network: NetworkInput) { return serializeAddressObj(pubKeyAddress(hex(key,28)),networkConfig(network).networkId); }
function dataMatches(a: Data,b: Data) { return resolveDataHash(a)===resolveDataHash(b); }

export function deriveScripts(builder: TxBuilder, settings: SettingsRef, blueprint: Blueprint|null=bundledBlueprint): Scripts {
  invariant(blueprint!==null,'Build the CIP-57 blueprint first');
  hex(settings.policyId,28); hex(settings.tokenName);
  const merchantCode=findValidator(blueprint,'merchant.merchant.mint');
  invariant(merchantCode===findValidator(blueprint,'merchant.merchant.spend'),'Merchant endpoints differ');
  const merchant=script(merchantCode);
  const merchantPolicy=resolveScriptHash(merchant.code,'V3');
  const treasury=script(applyParamsToScript(findValidator(blueprint,'treasury.treasury.spend'),[merchantPolicy]));
  const treasuryHash=resolveScriptHash(treasury.code,'V3');
  const paymentCode=findValidator(blueprint,'payment.payment.mint');
  invariant(paymentCode===findValidator(blueprint,'payment.payment.spend'),'Payment endpoints differ');
  const payment=script(applyParamsToScript(paymentCode,[merchantPolicy,treasuryHash,settings.policyId,settings.tokenName]));
  const paymentPolicy=resolveScriptHash(payment.code,'V3');
  invariant(new Set([merchantPolicy,treasuryHash,paymentPolicy,settings.policyId]).size===4,'Script identity collision');
  return {merchant,treasury,payment,merchantPolicy,treasuryHash,paymentPolicy,merchantAddress:builder.scriptAddress(merchant),treasuryAddress:builder.scriptAddress(treasury),paymentAddress:builder.scriptAddress(payment)};
}

export async function launchPaymentSettings(input: Omit<ProtocolInput,'settings'> & {fee: Fee; applyDelay?: number}): Promise<{built: BuiltTx; deployment: SettingsDeployment; ref: SettingsRef}> {
  const builder=new TxBuilder({network:input.network,provider:input.provider});
  const {utxos,changeAddress}=await builder.readPayer(input.wallet);
  const seed=utxos[0]; invariant(seed,'No Settings seed');
  const authKeyHash=deserializeAddress(changeAddress).pubKeyHash; invariant(authKeyHash,'No payment key'); hex(authKeyHash,28);
  const deployment: SettingsDeployment={seedUtxo:{txHash:seed.txHash,outputIndex:seed.outputIndex},authKeyHash,applyDelay:input.applyDelay??0};
  const parts=launchParts({script:settingsScriptFor(deployment),seedUtxo: toMeshUtxo(seed),datum:{current:feeData(input.fee),next:null,nextApply:null},applyAuth:{kind:'key',hash:authKeyHash},networkId:networkConfig(input.network).networkId===1?1:0});
  const built=await builder.build(parts,{payer:input.wallet});
  return {built,deployment,ref:settingsRefFor(deployment,networkConfig(input.network).networkId)};
}

/** Unsigned transaction builders. The supplied state must be freshly resolved from the ledger.
 * The final body must be inspected and all required witnesses collected before submission. */
export class MerchantProtocol {
  readonly builder: TxBuilder;
  readonly scripts: Scripts;
  constructor(readonly input: ProtocolInput) {
    this.builder=new TxBuilder({network:input.network,provider:input.provider});
    this.scripts=deriveScripts(this.builder,input.settings);
  }
  private checkAnchor(a: State<Account>) {
    const {merchantAddress,merchantPolicy}=this.scripts; const v=valueOf(a.utxo);
    invariant(a.datum.asset.policy!==merchantPolicy,'Account asset collides with marker policy');
    inline(a.utxo,merchantAddress,accountData(a.datum));
    exactValue(a.utxo,{lovelace:bounded(v.lovelace),[unit(merchantPolicy,a.datum.marker)]:1n});
  }
  private checkIntent(i: State<Intent>) {
    inline(i.utxo,this.scripts.paymentAddress,intentData(i.datum)); exactValue(i.utxo,intentValue(this.scripts.paymentPolicy,i.datum));
  }
  private checkLot(l: State<Lot>) {
    const v=valueOf(l.utxo), u=assetUnit(l.datum.asset);
    inline(l.utxo,this.scripts.treasuryAddress,lotData(l.datum)); exactValue(l.utxo,{lovelace:bounded(v.lovelace),[u]:bounded(v[u])});
  }
  private checkSettings(u: UTxO): Fee {
    const s=this.input.settings; const v=valueOf(u);
    invariant(u.output.address===s.address && !u.output.scriptRef && !!u.output.plutusData,'Invalid Settings reference');
    exactValue(u,{lovelace:bounded(v.lovelace),[s.policyId+s.tokenName]:1n});
    // Decode the current value, not a pending change. Constructor indices checked explicitly.
    type J={constructor?: number|bigint; fields?: J[]; int?: number|bigint; bytes?: string};
    const d=deserializeDatum<J>(u.output.plutusData);
    const c=(x:J|undefined,tag:number,n:number)=>{invariant(x!==undefined && (typeof x.constructor==='number'||typeof x.constructor==='bigint') && Number(x.constructor)===tag && x.fields?.length===n,'Invalid Settings datum shape');return x.fields!;};
    const [current]=c(d,0,3); const [f]=c(current,0,1); const [p,b,k]=c(f,0,3);
    invariant(p.fields?.length===0 && (Number(p.constructor)===0||Number(p.constructor)===1),'Invalid pause bit');
    invariant(typeof b.int==='bigint'||(typeof b.int==='number'&&Number.isSafeInteger(b.int)),'Invalid fee integer');
    invariant(typeof k.bytes==='string','Invalid fee key');
    const fee:Fee={paused:Number(p.constructor)===1,rate:BigInt(b.int),key:k.bytes}; feeData(fee); invariant(!fee.paused,'Payment Settings paused'); return fee;
  }
  private requireAccount(a: State<Account>, t: Terms) { this.checkAnchor(a); invariant(a.datum.marker===t.merchant&&sameAsset(a.datum.asset,t.asset),'Wrong merchant account'); }
  private requireKeys(root: Root, keys: readonly string[]) { invariant(authorized(root,keys),'Merchant threshold not met'); return distinctKeys(keys); }
  private stateOutput(i: Intent) { return output({address:this.scripts.paymentAddress,value:intentValue(this.scripts.paymentPolicy,i),datum:{type:'inline',data:intentData(i)},label:'intent'}); }
  private payout(t: Terms,key: string,quantity: bigint,label:string) { return output({address:payout(key,this.input.network),value:{[assetUnit(t.asset)]:quantity},label}); }
  private reserve(t: Terms) { return output({address:payout(t.reserveKey,this.input.network),value:reserveValue(t),label:'reserve'}); }
  private burn(t: Terms) { return mint.plutus({script:this.scripts.payment,policyId:this.scripts.paymentPolicy,assets:{[t.marker]:-1n},redeemer:{data:redeemer.burn(t.marker)}}); }
  async createAccount(seed: UTxO,asset: Asset,root: Root,keys: readonly string[],ada: bigint): Promise<{built: BuiltTx; datum: Account}> {
    const s=this.scripts; invariant(asset.policy!==s.merchantPolicy,'Invalid settlement asset');
    const ref:Seed=seed.input; const datum:Account={marker:markerName(ref),asset,root,revision:0n};
    const built=await this.builder.build([
      spend.pubKey({utxo:seed}),...this.requireKeys(root,keys),
      mint.plutus({script:s.merchant,policyId:s.merchantPolicy,assets:{[datum.marker]:1n},redeemer:{data:tx=>redeemer.create(ref,tx.output('anchor'))}}),
      output({address:s.merchantAddress,value:{lovelace:bounded(ada),[unit(s.merchantPolicy,datum.marker)]:1n},datum:{type:'inline',data:accountData(datum)},label:'anchor'}),
    ],{payer:this.input.wallet}); return {built,datum};
  }
  async rotate(a: State<Account>,next: Root,keys: readonly string[]): Promise<{built: BuiltTx;datum: Account}> {
    this.checkAnchor(a); invariant(authorized(next,keys),'New root threshold not met');
    const datum={...a.datum,root:next,revision:bounded(a.datum.revision+1n)};
    invariant(!dataMatches(accountData({...a.datum,root:next}),accountData(a.datum)),'Root did not change');
    const built=await this.builder.build([spend.plutus({utxo:a.utxo,script:this.scripts.merchant,datum:'inline',redeemer:{data:tx=>redeemer.rotate(tx.output('anchor'))}}),...this.requireKeys(a.datum.root,keys),output({address:this.scripts.merchantAddress,value:valueOf(a.utxo),datum:{type:'inline',data:accountData(datum)},label:'anchor'})],{payer:this.input.wallet}); return {built,datum};
  }
  async issue(seed: UTxO,a: State<Account>,settings: UTxO,params:{gross:bigint;expiresAt:bigint;reserveKey:string;reserveAda:bigint},keys: readonly string[],w: Window): Promise<{built: BuiltTx;datum: Intent}> {
    this.checkAnchor(a); const f=this.checkSettings(settings); const ref:Seed=seed.input;
    const t:Terms={...params,marker:markerName(ref),merchant:a.datum.marker,asset:a.datum.asset,feeBps:f.rate,feeKey:f.key};
    const datum:Intent={terms:t,customer:null}; intentData(datum);
    const built=await this.builder.build([spend.pubKey({utxo:seed}),referenceInput({utxo:a.utxo}),referenceInput({utxo:settings}),...this.requireKeys(a.datum.root,keys),window(w,t.expiresAt),mint.plutus({script:this.scripts.payment,policyId:this.scripts.paymentPolicy,assets:{[t.marker]:1n},redeemer:{data:tx=>redeemer.issue(ref,tx.output('intent'))}}),this.stateOutput(datum)],{payer:this.input.wallet});return {built,datum};
  }
  async fund(i: State<Intent>,settings: UTxO,customer: string,w: Window): Promise<{built: BuiltTx;datum: Intent}> {
    this.checkIntent(i); this.checkSettings(settings); invariant(i.datum.customer===null,'Intent not open');
    const datum:Intent={terms:i.datum.terms,customer:hex(customer,28)};
    const built=await this.builder.build([spend.plutus({utxo:i.utxo,script:this.scripts.payment,datum:'inline',redeemer:{data:tx=>redeemer.fund(tx.output('intent'))}}),referenceInput({utxo:settings}),guard.pubKey({keyHash:customer}),window(w,datum.terms.expiresAt),this.stateOutput(datum)],{payer:this.input.wallet});return {built,datum};
  }
  async settle(i: State<Intent>,a: State<Account>,w: Window): Promise<BuiltTx> {
    this.checkIntent(i); invariant(i.datum.customer!==null,'Intent not funded');const t=i.datum.terms;this.requireAccount(a,t);
    const f=split(t.gross,t.feeBps);invariant(f,'Invalid split');
    return this.builder.build([spend.plutus({utxo:i.utxo,script:this.scripts.payment,datum:'inline',redeemer:{data:tx=>redeemer.settle(tx.output('net'),f.fee===0n?null:tx.output('fee'),tx.output('reserve'))}}),referenceInput({utxo:a.utxo}),this.burn(t),window(w,t.expiresAt),output({address:this.scripts.treasuryAddress,value:{[assetUnit(t.asset)]:f.net},datum:{type:'inline',data:lotData({marker:t.merchant,asset:t.asset})},label:'net'}),...(f.fee===0n?[]:[this.payout(t,t.feeKey,f.fee,'fee')]),this.reserve(t)],{payer:this.input.wallet});
  }
  async refund(i: State<Intent>,w: Window,early?:{anchor:State<Account>;keys:readonly string[]}): Promise<BuiltTx> {
    this.checkIntent(i); const customer=i.datum.customer; invariant(customer!==null,'Intent not funded'); const t=i.datum.terms;
    if(early){this.requireAccount(early.anchor,t);invariant(early.keys.includes(customer),'Customer must authorize early refund');}
    return this.builder.build([spend.plutus({utxo:i.utxo,script:this.scripts.payment,datum:'inline',redeemer:{data:tx=>redeemer.refund(tx.output('refund'),tx.output('reserve'))}}),...(early?[referenceInput({utxo:early.anchor.utxo}),...this.requireKeys(early.anchor.datum.root,early.keys)]:[]),this.burn(t),window(w,t.expiresAt,!early),this.payout(t,customer,t.gross,'refund'),this.reserve(t)],{payer:this.input.wallet});
  }
  async cancel(i: State<Intent>,w:Window,early?:{anchor:State<Account>;keys:readonly string[]}): Promise<BuiltTx> {
    this.checkIntent(i); invariant(i.datum.customer===null,'Intent not open');const t=i.datum.terms;
    if(early)this.requireAccount(early.anchor,t);
    return this.builder.build([spend.plutus({utxo:i.utxo,script:this.scripts.payment,datum:'inline',redeemer:{data:tx=>redeemer.cancel(tx.output('reserve'))}}),...(early?[referenceInput({utxo:early.anchor.utxo}),...this.requireKeys(early.anchor.datum.root,early.keys)]:[]),this.burn(t),window(w,t.expiresAt,!early),this.reserve(t)],{payer:this.input.wallet});
  }
  private checkLots(a: State<Account>,lots: readonly State<Lot>[]) {
    this.checkAnchor(a);invariant(lots.length>=1&&lots.length<=10,'Invalid lot count');
    invariant(new Set(lots.map(l=>`${l.utxo.input.txHash}#${l.utxo.input.outputIndex}`)).size===lots.length,'Duplicate lot');
    for(const l of lots){this.checkLot(l);invariant(l.datum.marker===a.datum.marker&&sameAsset(l.datum.asset,a.datum.asset),'Wrong treasury owner');}
  }
  async withdraw(a: State<Account>,lots: readonly State<Lot>[],keys:readonly string[],recipient: string,rule?:Rule & {address:string}): Promise<BuiltTx> {
    this.checkLots(a,lots);const u=assetUnit(a.datum.asset);const amount=lots.reduce((s,l)=>s+valueOf(l.utxo)[u],0n); const ada=lots.reduce((s,l)=>s+valueOf(l.utxo).lovelace,0n);
    invariant(!rule||lots.length===1,'One settlement per distribution');
    const [share,keep]=rule?allocation(rule,lots[0]!.utxo.input.txHash,amount,recipient):[0n,amount];
    const recipients=[output({address:payout(recipient,this.input.network),value:{lovelace:ada,[u]:keep},label:'withdrawal'})];
    if(rule)invariant(rule.address.startsWith('addr_test1')&&this.input.network==='preprod'&&deserializeAddress(rule.address).pubKeyHash===rule.partner,'Unexpected partner');
    if(rule)recipients.push(output({address:rule.address,value:{lovelace:2000000n,[u]:share},label:'partner'}));
    return this.builder.build([referenceInput({utxo:a.utxo}),...this.requireKeys(a.datum.root,keys),...lots.map(l=>spend.plutus({utxo:l.utxo,script:this.scripts.treasury,datum:'inline',redeemer:{data:redeemer.withdraw()}})),...recipients],{payer:this.input.wallet});
  }
  async consolidate(a:State<Account>,lots:readonly State<Lot>[],keys:readonly string[]): Promise<BuiltTx> {
    this.checkLots(a,lots);invariant(lots.length>=2,'Need at least two lots');const u=assetUnit(a.datum.asset);const amount=bounded(lots.reduce((s,l)=>s+valueOf(l.utxo)[u],0n));const ada=lots.reduce((s,l)=>s+valueOf(l.utxo).lovelace,0n);
    return this.builder.build([referenceInput({utxo:a.utxo}),...this.requireKeys(a.datum.root,keys),...lots.map(l=>spend.plutus({utxo:l.utxo,script:this.scripts.treasury,datum:'inline',redeemer:{data:tx=>redeemer.consolidate(tx.output('merged'))}})),output({address:this.scripts.treasuryAddress,value:{lovelace:ada,[u]:amount},datum:{type:'inline',data:lotData({marker:a.datum.marker,asset:a.datum.asset})},label:'merged'})],{payer:this.input.wallet});
  }
}
