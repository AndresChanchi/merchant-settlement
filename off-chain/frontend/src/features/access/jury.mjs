const actors=['merchant','customer','relayer','merchant'];
const next=(role,start)=>{const i=actors.indexOf(role,start);return i===-1?4:i};
export function begin(role,gross){
 if(!actors.includes(role)||!Number.isSafeInteger(gross)||gross<1||gross>1000000)throw Error('Invalid practice request');
 const fee=Math.floor(gross/100);
 return Object.freeze({id:crypto.randomUUID(),role,gross,fee,net:gross-fee,step:next(role,0)});
}
function bytes(s){
 if(!actors.includes(s.role)||!Number.isSafeInteger(s.gross)||s.gross<1||s.gross>1000000||actors[s.step]!==s.role||s.step>=4||s.fee!==Math.floor(s.gross/100)||s.net+s.fee!==s.gross)throw Error('Invalid practice step');
 return new TextEncoder().encode(JSON.stringify(['merchant-settlement/practice/v1',s.id,s.role,s.step,s.gross,s.fee,s.net]));
}
export function attest(s,k){return crypto.subtle.sign('Ed25519',k.privateKey,bytes(s))}
export async function verify(s,signature,key){
 try{return await crypto.subtle.verify('Ed25519',key,signature,bytes(s))}catch{return false}
}
export async function advance(s,signature,key){
 if(!await verify(s,signature,key))throw Error('Invalid practice signature');
 return Object.freeze({...s,step:next(s.role,s.step+1)});
}
