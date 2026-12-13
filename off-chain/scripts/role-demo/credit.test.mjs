import test from 'node:test';
import assert from 'node:assert/strict';
import {credited} from '../../frontend/src/features/access/credit.mjs';
const hash='a'.repeat(64),address='recipient';
const row=(n,i)=>({input:{txHash:hash,outputIndex:i},output:{address,amount:[{unit:'lovelace',quantity:n+'000000'}]}});
test('receipt requires two distinct exact unspent outputs from the stated transaction',()=>{
 const a=row(7,0),b=row(5,1);
 assert(credited([b,a],address,hash));
 for(const xs of [[],[a],[a,b,b],[a,row(5,0)],[a,row(6,1)],[a,{...b,input:{txHash:'b'.repeat(64),outputIndex:1}}],[a,{...b,output:{...b.output,address:'other'}}]])assert(!credited(xs,address,hash));
});
