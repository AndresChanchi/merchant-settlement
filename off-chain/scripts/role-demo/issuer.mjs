import {createHmac} from 'node:crypto';
import {output} from '@meshsdk/core';
import {derive} from '../../frontend/src/features/access/passkey.mjs';
import {authenticate,challenge,requireIt} from '../../frontend/src/features/access/identity.mjs';

export const origin='http://localhost:5173';
export function createIssuer(root,client,verify=authenticate){
 const flows=new Map();
 const redirect=origin+'/';
 return {
  async begin(){
   for(const [key,flow] of flows){
    if(Date.now()/1000-flow.created>600)flows.delete(key);
   }
   requireIt(flows.size<256);
   const flow=await challenge(client,redirect);
   flows.set(flow.state,flow);
   return flow;
  },
  async open(state,token){
   const flow=flows.get(state);
   flows.delete(state);
   requireIt(flow);
   const login=await verify(token,flow,client,redirect);
   const seed=createHmac('sha256',root)
    .update('merchant/google/preprod/v1/'+login.id).digest();
   try{
    const key=await derive(login.id,seed);
    return {...login,address:key.address,secret:seed.toString('base64url')};
   }finally{seed.fill(0)}
  }
 };
}

export async function grant(address,rows,build,reserve){
 const old=rows.find(row=>row.address===address);
 if(old)return {status:'recorded',hash:old.hash};
 if(rows.length>=3)return {status:'limit'};
 const outputs=[7000000n,5000000n].map(lovelace=>output({address,value:{lovelace}}));
 const tx=await build(outputs);
 requireIt(BigInt(tx.fee)>0n&&BigInt(tx.fee)<=500000n);
 requireIt(/^[0-9a-f]{64}$/.test(tx.txHash));
 await tx.sign({partial:false});
 reserve({address,hash:tx.txHash,fee:String(tx.fee)});
 await tx.submit();
 return {status:'submitted',hash:tx.txHash};
}
