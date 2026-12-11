import { mConStr0, mConStr1, mConStr2, mConStr3, resolveDataHash, outputReference, type Data } from '@meshsdk/core';
import { MAX_AMOUNT, MAX_FEE_BPS, split } from '../accounting/fees.js';

export type Seed = Readonly<{txHash: string; outputIndex: number}>;
export type Asset = Readonly<{policy: string; name: string}>;
export type Root = Readonly<{members: readonly string[]; threshold: number}>;
export type Account = Readonly<{marker: string; asset: Asset; root: Root; revision: bigint}>;
export type Fee = Readonly<{paused: boolean; rate: bigint; key: string}>;
export type Terms = Readonly<{marker: string; merchant: string; asset: Asset; gross: bigint; feeBps: bigint; feeKey: string; expiresAt: bigint; reserveKey: string; reserveAda: bigint}>;
export type Intent = Readonly<{terms: Terms; customer: string | null}>;
export type Lot = Readonly<{marker: string; asset: Asset}>;

export function invariant(ok: unknown, message: string): asserts ok { if (!ok) throw new Error(message); }
export function hex(s: string, bytes?: number): string {
  invariant(typeof s === 'string' && /^(?:[0-9a-f]{2})*$/.test(s) && (bytes === undefined ? s.length <= 64 : s.length === 2*bytes), 'Invalid canonical hex');
  return s;
}
export function bounded(n: bigint, min = 1n): bigint {
  invariant(typeof n === 'bigint' && n >= min && n <= MAX_AMOUNT, 'Integer outside protocol domain'); return n;
}
export function index(n: number): number { invariant(Number.isSafeInteger(n) && n >= 0, 'Invalid output index'); return n; }
export function assetUnit(a: Asset): string { return hex(a.policy,28)+hex(a.name); }
export function seedData(s: Seed): Data { return mConStr0([hex(s.txHash,32), index(s.outputIndex)]); }
// Aiken account.marker_name = Blake2b-256(serialise_data(OutputReference)).
export function markerName(s: Seed): string {
  return hex(resolveDataHash(outputReference(hex(s.txHash,32),index(s.outputIndex)), 'JSON'),32);
}
export function rootData(r: Root): Data {
  invariant(r.members.length >= 1 && r.members.length <= 10 && new Set(r.members).size === r.members.length, 'Invalid root members');
  invariant(Number.isSafeInteger(r.threshold) && r.threshold >= 1 && r.threshold <= r.members.length, 'Invalid root threshold');
  return mConStr0([r.members.map(k=>hex(k,28)),r.threshold]);
}
export function authorized(r: Root, keys: readonly string[]): boolean {
  rootData(r); const set = new Set(keys.map(k=>hex(k,28))); return r.members.filter(k=>set.has(k)).length >= r.threshold;
}
export function accountData(a: Account): Data {
  assetUnit(a.asset); return mConStr0([hex(a.marker,32),a.asset.policy,a.asset.name,rootData(a.root),1,bounded(a.revision,0n)]);
}
export function lotData(l: Lot): Data { assetUnit(l.asset); return mConStr0([hex(l.marker,32),l.asset.policy,l.asset.name,1]); }
export function feeData(f: Fee): Data {
  invariant(typeof f.paused === 'boolean' && typeof f.rate === 'bigint' && f.rate >= 0n && f.rate <= MAX_FEE_BPS,'Invalid fee policy');
  return mConStr0([mConStr0([f.paused ? mConStr1([]) : mConStr0([]),f.rate,hex(f.key,28)])]);
}
export function termsData(t: Terms): Data {
  assetUnit(t.asset); invariant(split(t.gross,t.feeBps)!==null,'Invalid settlement amount or fee');
  return mConStr0([hex(t.marker,32),hex(t.merchant,32),t.asset.policy,t.asset.name,t.gross,t.feeBps,hex(t.feeKey,28),bounded(t.expiresAt),hex(t.reserveKey,28),bounded(t.reserveAda),1]);
}
export function intentData(i: Intent): Data { return mConStr0([termsData(i.terms),i.customer===null?mConStr1([]):mConStr0([hex(i.customer,28)])]); }
export const redeemer = {
  create: (s: Seed, out: number): Data => mConStr0([seedData(s),index(out)]),
  rotate: (out: number): Data => mConStr0([index(out)]),
  issue: (s: Seed,out: number): Data => mConStr0([seedData(s),index(out)]),
  burn: (marker: string): Data => mConStr1([hex(marker,32)]),
  fund: (out: number): Data => mConStr0([index(out)]),
  settle: (net: number,fee: number|null,reserve: number): Data => {
    const roles = [index(net),index(reserve),...(fee===null?[]:[index(fee)])];
    invariant(new Set(roles).size===roles.length,'Output roles overlap');
    return mConStr1([net,fee===null?mConStr1([]):mConStr0([fee]),reserve]);
  },
  refund: (customer: number,reserve: number): Data => { invariant(index(customer)!==index(reserve),'Output roles overlap'); return mConStr2([customer,reserve]); },
  cancel: (reserve: number): Data => mConStr3([index(reserve)]),
  withdraw: (): Data => mConStr0([]),
  consolidate: (out: number): Data => mConStr1([index(out)]),
};
