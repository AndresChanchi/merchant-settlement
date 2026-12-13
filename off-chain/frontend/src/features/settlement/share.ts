import {readRequest,requestId} from '../../../../src/merchant/request.js';
import {element,showView,status} from '../../app/view';
import {current,journal} from '../deployment/journal';
import {t} from '../../shared/i18n';

export function route(){
  const hash=location.hash;
  if(!hash.startsWith('#pay-')){showView(hash.slice(1)||'overview');return;}

  showView('overview');
  try{
    const r=readRequest(hash);
    sessionStorage.setItem('ms:checkout-link',hash);

    for(const [field,value] of Object.entries(r)){
      (element('recover-'+field) as HTMLInputElement).value=value;
    }
    element('role-guide').textContent=t('inspectRequest');
    element('buy').focus();
    element('buy').click();
  }catch{status(t('badRequest'),true);}
}
export function share(){
  element('share-payment').addEventListener('click',async()=>{
    const m=current();
    if(journal.pending||!m.account||!m.intent||!m.settings||m.phase!=='open')return;
    const url=new URL(location.href);url.search='';url.username='';url.password='';
    url.hash=requestId({policy:m.settings.policyId,address:m.settings.address,merchant:m.account.marker,payment:m.intent.terms.marker});
    sessionStorage.setItem('ms:checkout-link',url.hash);
    try{await navigator.clipboard.writeText(url.href);status(t('copied'));}
    catch{window.prompt(t('copyFallback'),url.href);}
  });
}
