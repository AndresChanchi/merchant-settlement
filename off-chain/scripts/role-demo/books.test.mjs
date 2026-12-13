import test from 'node:test';
import assert from 'node:assert/strict';
import {openBooks,invoiceBase} from '../../frontend/src/features/deployment/books.mjs';
test('the old journal stays with its merchant, a second identity gets its own book',()=>{
 const db=new Map(),store={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
 const a='a'.repeat(56),b='b'.repeat(56);
 const legacy=JSON.stringify({confirmed:{merchantKey:a,network:'preprod',history:[]},pending:{txId:'abc'}});
 db.set('legacy',legacy);
 const read=key=>openBooks(store,key,'legacy',JSON.parse);
 assert.equal(store.getItem(read(b).active),null);
 assert.equal(store.getItem(read(a).active),legacy);
 assert.equal(store.getItem('legacy'),legacy);
 assert.notEqual(read(a).active,read(b).active);
});
test('new invoice reuses the account but never inherits an unpaid invoice or a lot',()=>{
 const m={network:'preprod',settings:{},account:{marker:'abc'},asset:{},merchantKey:'a',intent:{},lot:{},history:[1],avatar:0};
 const next=invoiceBase(m);
 assert.equal(next.account,m.account);assert.equal(next.avatar,0);
 assert.ok(!next.lot&&!next.intent&&!next.history.length);
});
