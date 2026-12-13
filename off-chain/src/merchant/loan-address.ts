import {deserializeAddress,serializeAddressObj,pubKeyAddress} from '@meshsdk/core';
import {hex,invariant} from './abi.js';
export function loanParty(address:string){
 const info=deserializeAddress(address);
 const key=hex(info.pubKeyHash,28),stake=info.stakeCredentialHash||'';
 invariant(serializeAddressObj(pubKeyAddress(key,stake||undefined),0)===address,'Use a key-based Preprod address');
 return {key,stake};
}
