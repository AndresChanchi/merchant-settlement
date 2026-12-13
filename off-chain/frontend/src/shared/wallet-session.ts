import {BrowserWallet,deserializeAddress,type UTxO} from '@meshsdk/core';
export type WalletSession={wallet:Pick<BrowserWallet,'getChangeAddress'|'getUtxos'|'getCollateral'|'getNetworkId'> & {signTxWitnesses?:(tx:string)=>Promise<string>;approve?:(hash:string)=>void};address:string;key:string;keys:Set<string>;utxos:UTxO[];collateral:UTxO[];reward:string};
export function accountChanged(error:unknown):boolean{const e=error as {code?:number;info?:string;message?:string}|null;return e?.code===-4||/account.?change|account changed/i.test(typeof error==='string'?error:`${e?.info??''} ${e?.message??''}`);}
export async function readWallet(preferred:readonly string[]=[],old?:WalletSession,explicit?:string):Promise<WalletSession>{
 const id=explicit||document.querySelector<HTMLSelectElement>('#recipient')?.value;
 if(!id||id==='google')throw Error('Select a wallet or resume Google');
 const wallet=await BrowserWallet.enable(id);if(await wallet.getNetworkId()!==0)throw new Error('Enable Preprod testnet in Eternl');
 // Calls are intentionally sequential: CIP-30 connectors may invalidate an account session.
 const address=await wallet.getChangeAddress();const utxos=await wallet.getUtxos();const collateral=utxos.filter(u=>u.output.amount.length===1&&u.output.amount[0].unit==='lovelace'&&u.output.amount[0].quantity==='5000000').slice(0,1);const reward=(await wallet.getRewardAddresses())[0]??'';const used=await wallet.getUsedAddresses();const unused=await wallet.getUnusedAddresses();
 const addresses=[address,...used,...unused,...utxos.map(u=>u.output.address)];const keys=new Set(addresses.map(a=>deserializeAddress(a).pubKeyHash).filter(Boolean));
 if(old&&((old.reward&&reward!==old.reward)||!keys.has(old.key)))throw new Error('Wallet account changed; reconnect');
 const key=old?.key??preferred.find(k=>keys.has(k))??deserializeAddress(address).pubKeyHash;if(!key||!keys.has(key))throw new Error('Missing payment key');
 return {wallet,address,key,keys,utxos,collateral,reward};
}
