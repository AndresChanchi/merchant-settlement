import type { Account, Asset, Intent, Lot } from '../../../../src/merchant/abi.js';
import type { SettingsRef } from '../../../../src/contract.js';
import type { SettingsDeployment } from '../../../../src/settings.js';
export type Entry = {action:string;txId:string;feeLovelace:string;unsignedBytes:number};
export type Manifest = {network:'preprod';settings?:SettingsRef;settingsDeployment?:SettingsDeployment;merchantKey?:string;customerAddress?:string;avatar?:number;started?:number;asset?:Asset;account?:Account;intent?:Intent;phase?:'open'|'funded'|'settled'|'refunded'|'cancelled';lot?:Lot;lotTx?:string;lotAmount?:bigint;history:Entry[]};
export type Journal = {confirmed:Manifest;pending?:{next:Manifest;txId:string}};
export const storeKey='merchant-settlement:preprod:v1';
export const encode=(v:unknown)=>JSON.stringify(v,(_,x)=>typeof x==='bigint'?{$int:x.toString()}:x);
export const decode=(s:string)=>JSON.parse(s,(_,x)=>x && typeof x==='object' && Object.keys(x).length===1 && typeof x.$int==='string'?BigInt(x.$int):x);
export let journal:Journal=decode(localStorage.getItem(storeKey)??'{"confirmed":{"network":"preprod","history":[]}}');
if(journal.confirmed.network!=='preprod'||!Array.isArray(journal.confirmed.history))throw new Error('Invalid local journal; do not erase it');
export const save=(next:Journal)=>{localStorage.setItem(storeKey,encode(next));journal=next;};
export const current=()=>journal.confirmed;

export function restoreJournal(raw:string){
  if(journal.pending||journal.confirmed.history.length||journal.confirmed.settings)throw new Error('Existing deployment: refusing to overwrite journal');
  const candidate=decode(raw) as Journal;
  const hash=(x:unknown)=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
  const valid=(m:Manifest)=>m?.network==='preprod'&&Array.isArray(m.history)&&m.history.every(e=>hash(e.txId)&&typeof e.action==='string');
  if(!valid(candidate?.confirmed)|| (candidate.pending&&(!hash(candidate.pending.txId)||!valid(candidate.pending.next)||candidate.pending.next.history.at(-1)?.txId!==candidate.pending.txId)))throw new Error('Invalid Preprod journal backup');
  save(candidate);
}
