import test from 'node:test';
import assert from 'node:assert/strict';
import {summary} from '../../frontend/src/features/deployment/panel.mjs';
test('one store, two invoices, one draft, no buyer work',()=>{
 const row=(marker,intent,key='store')=>({key,state:{confirmed:{account:marker?{marker}:null,intent}}});
 assert.deepEqual(summary([row('a',1),row('a',2),row(null),row('b',3,':buyer-a')]),[1,1,2]);
});
