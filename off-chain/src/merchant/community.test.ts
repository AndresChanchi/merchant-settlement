import {expect,test} from 'vitest';
import {poolPlan,parseSeed} from './community.js';
const key='aa'.repeat(28);
test('rejects ambiguous outpoints',()=>{
 expect(parseSeed('bb'.repeat(32)+'.0').outputIndex).toBe(0);
 for(const x of ['','.1','bb'.repeat(32)+'.-1','bb'.repeat(32)+'.01'])expect(()=>parseSeed(x)).toThrow();
});
test('does not reset history on donation',()=>{
 expect(poolPlan(23000000n,[key])).toEqual({amount:36000000n,entries:[key]});
 expect(()=>poolPlan(530000000n,[])).toThrow();
});
test('two claims per payment credential',()=>{
 expect(poolPlan(23000000n,[key],key)).toEqual({amount:10000000n,entries:[key,key]});
 expect(()=>poolPlan(23000000n,[key,key],key)).toThrow();
 expect(()=>poolPlan(10000000n,[],key)).toThrow();
});
import {poolIdentity} from './community.js';
test('matches the Plutus V3 script exercised by the emulator',()=>{
 expect(poolIdentity('00'.repeat(32)+'.0').policyId).toBe('26b647f6cf820daa3bf1879e324287135c1c981569cf12f93a4cf3dc');
});
