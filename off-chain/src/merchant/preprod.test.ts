import { describe, it, expect } from 'vitest';
import { genesis, block, inclusion, allowed } from './preprod.js';
const hash='d'.repeat(64);
describe('Koios Preprod boundary',()=>{
 it('pins Preprod and rejects Preview',()=>{
  expect(genesis([{networkmagic:'1',networkid:'Testnet'}]).network_magic).toBe(1);
  for(const x of [[],[{networkmagic:'2'}],[{networkmagic:1,networkid:'Mainnet'}]]) expect(()=>genesis(x)).toThrow();
 });
 it('keeps the ledger clock in seconds and bounds skew',()=>{
  expect(block([{block_time:123}],124000).time).toBe(123);
  for(const t of [0,1.5,'123',99999,NaN])expect(()=>block([{block_time:t}],600000)).toThrow();
 });
 it('never promotes an unknown or unrelated transaction',()=>{
  expect(inclusion(hash,{hash,validContract:true}).valid_contract).toBe(true);
  expect(inclusion(hash,{hash,validContract:false}).valid_contract).toBe(false);
  for(const x of [{hash},{hash,validContract:'true'},{hash:'a',validContract:true}])expect(()=>inclusion(hash,x)).toThrow();
 });
 it('restricts proxy routes and methods',()=>{
  expect(allowed('GET','/api/koios/epoch_params?_epoch_no=331')).toBe(true);
  expect(allowed('POST','/api/koios/tx_info')).toBe(true);
  for(const p of ['//evil','/api/koios/../tip','/api/koios/tip?x','/api/koios/submittx','/api/koios/tip%00'])expect(allowed('GET',p)).toBe(false);
 });
});
