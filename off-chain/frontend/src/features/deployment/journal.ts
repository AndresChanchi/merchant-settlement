import type { Account, Asset, Intent, Lot } from '../../../../src/merchant/abi.js';
import type { SettingsRef } from '../../../../src/contract.js';
import type { SettingsDeployment } from '../../../../src/settings.js';
export type Entry = {action:string;txId:string;feeLovelace:string;unsignedBytes:number};
export type Manifest = {network:'preprod';settings?:SettingsRef;settingsDeployment?:SettingsDeployment;merchantKey?:string;customerAddress?:string;avatar?:number;started?:number;asset?:Asset;account?:Account;intent?:Intent;phase?:'open'|'funded'|'settled'|'refunded'|'cancelled';lot?:Lot;lotTx?:string;lotAmount?:bigint;history:Entry[]};
export type Journal = {confirmed:Manifest;pending?:{next:Manifest;txId:string}};
export const storeKey='merchant-settlement:preprod:v1';
export const encode=(v:unknown)=>JSON.stringify(v,(_,x)=>typeof x==='bigint'?{$int:x.toString()}:x);
export const decode=(s:string)=>JSON.parse(s,(_,x)=>x && typeof x==='object' && Object.keys(x).length===1 && typeof x.$int==='string'?BigInt(x.$int):x);
import {openBooks,invoiceBase} from './books.mjs';
const blank=():Journal=>({confirmed:{network:'preprod',history:[]}});
let prefix='',slot='',snapshot:string|null=null;
export let journal:Journal=blank();
export const current=()=>journal.confirmed;
export const activeSlot=()=>slot;
export function slots(){
 return prefix?Object.keys(localStorage).filter(x=>x.startsWith(prefix)&&x!==prefix+'index').sort().map(key=>({key,state:decode(localStorage.getItem(key)!) as Journal})):[];
}
export function selectSlot(key:string){
 if(!prefix||!key.startsWith(prefix)||key===prefix+'index')throw Error('Unknown store');
 const raw=localStorage.getItem(key);
 const next:Journal=raw?decode(raw):blank();
 if(next.confirmed.network!=='preprod'||!Array.isArray(next.confirmed.history))throw Error('Invalid Preprod journal');
 localStorage.setItem(prefix+'index',key);
 slot=key;snapshot=raw;journal=next;
}
export function bindOwner(key:string){
 const books=openBooks(localStorage,key,storeKey,decode);
 if(prefix===books.prefix)return;
 prefix=books.prefix;selectSlot(books.active);
}
export function unchanged(){
 if(!slot||localStorage.getItem(slot)!==snapshot)throw Error('Otra pestaña actualizó el registro · Reopen this workspace');
}
export function save(next:Journal){
 unchanged();
 const raw=encode(next);localStorage.setItem(slot,raw);snapshot=raw;journal=next;
}
export function newSlot(kind:'store'|'invoice'|'buyer',payment=''){
 const next=kind==='invoice'?invoiceBase(current()):blank().confirmed;
 const id=kind==='buyer'?'buyer-'+payment:crypto.randomUUID();
 selectSlot(prefix+id);
 if(!snapshot)save({confirmed:next});
}
export function syncSlot(){
 if(slot&&snapshot!==localStorage.getItem(slot)){selectSlot(slot);return true}
 return false;
}

export function restoreJournal(raw:string){
  if(journal.pending||journal.confirmed.history.length||journal.confirmed.settings)throw new Error('Existing deployment: refusing to overwrite journal');
  const candidate=decode(raw) as Journal;
  const hash=(x:unknown)=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
  const valid=(m:Manifest)=>m?.network==='preprod'&&Array.isArray(m.history)&&m.history.every(e=>hash(e.txId)&&typeof e.action==='string');
  if(!valid(candidate?.confirmed)|| (candidate.pending&&(!hash(candidate.pending.txId)||!valid(candidate.pending.next)||candidate.pending.next.history.at(-1)?.txId!==candidate.pending.txId)))throw new Error('Invalid Preprod journal backup');
  save(candidate);
}
