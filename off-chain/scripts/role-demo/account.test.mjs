import {test} from 'node:test';
import assert from 'node:assert/strict';
import {balanceLabel,providers} from '../../frontend/src/features/access/account.mjs';

test('an unavailable balance never displays as zero',()=>{
 assert.equal(balanceLabel(undefined,'es'),'Saldo por verificar');
 assert.equal(balanceLabel(0n,'es'),'Sin fondos');
 assert.equal(balanceLabel(2000000n,'en'),'2 tADA');
 assert.equal(balanceLabel(1n,'en'),'0.000001 tADA');
});
test('provider discovery ignores non-wallet objects and reserved names',()=>{
 const api={name:'Lace',enable:async()=>{}};
 const found=providers({lace:api,google:api,other:null,settings:{},eternl:{enable:api.enable}});
 assert.deepEqual(found,[['lace','Lace'],['eternl','eternl']]);
});
