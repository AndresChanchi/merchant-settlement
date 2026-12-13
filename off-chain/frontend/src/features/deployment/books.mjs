export function openBooks(db,key,legacy,decode){
 if(!/^[a-f0-9]{56}$/.test(key))throw Error('Invalid account');
 const prefix='ms:book:preprod:'+key+':';
 const home=prefix+'home';
 const old=db.getItem(legacy);
 if(old&&!db.getItem(home)){
  const state=decode(old);
  if((state.confirmed.merchantKey??state.pending?.next?.merchantKey)===key)db.setItem(home,old);
 }
 const last=db.getItem(prefix+'index');
 return {prefix,active:last?.startsWith(prefix)&&last!==prefix+'index'&&db.getItem(last)?last:home};
}
export function invoiceBase(m){
 if(!m.settings||!m.account||!m.asset)throw Error('Open a store first');
 const {network,settings,settingsDeployment,account,merchantKey,asset,customerAddress,avatar}=m;
 return {network,settings,settingsDeployment,account,merchantKey,asset,customerAddress,avatar,history:[]};
}
