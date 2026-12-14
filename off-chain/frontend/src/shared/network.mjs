// Mesh 2 exposes the CIP-30 extension API on walletInstance. Network ID 0
// alone is shared by multiple testnets. Never retry a denied permission.
export async function openTestWallet(id, BrowserWallet, registry=globalThis.cardano) {
  if (!id || id==='google' || !Object.hasOwn(registry??{},id)) throw Error('Wallet unavailable');
  const extensions=registry[id]?.supportedExtensions;
  const advertised=Array.isArray(extensions)&&extensions.some(x=>x?.cip===142);
  const wallet=advertised?await BrowserWallet.enable(id,[{cip:142}]):await BrowserWallet.enable(id);
  if (await wallet.getNetworkId()!==0) throw Error('network');
  const api=wallet.walletInstance?.cip142;
  if (!advertised && api===undefined) return {wallet,magic:undefined};
  if (typeof api?.getNetworkMagic!=='function') throw Error('network');
  const magic=await api.getNetworkMagic();
  if (magic!==1) throw Error('network');
  return {wallet,magic};
}
