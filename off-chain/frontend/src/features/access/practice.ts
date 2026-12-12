import {begin,advance,attest} from './jury.mjs';
import {social} from './access';
import {t} from '../../shared/i18n';
import {element as el} from '../../app/view';

export async function practice(role:string,gross:number){
 const dialog=el('practice') as HTMLDialogElement;
 const action=el('practice-act') as HTMLButtonElement;
 const player=social();
 const pair=player?.practice??await crypto.subtle.generateKey('Ed25519',false,['sign','verify']) as CryptoKeyPair;
 let s=begin(role,gross);
 const stages=['roleIssue','roleFund','roleSettle','roleWithdraw'] as const;
 const names={merchant:'roleMerchant',customer:'roleCustomerShort',relayer:'roleRelayer'} as const;
 el('practice-role').textContent=t(names[role as keyof typeof names]);
 el('practice-signer').textContent=player?player.address:t('temporary');
 el('practice-proof').textContent='';
 let done=0;
 function draw(){
  const values=[s.gross,s.step>=2?s.gross:0,s.step>=3?s.fee:0,s.step>=3?s.net:0];
  el('practice-totals').textContent=(['invoice','paid','protocolCost','netReceived'] as const).map((name,i)=>t(name)+' '+values[i]).join(' · ');
  el('practice-steps').replaceChildren(...stages.map((name,i)=>{
   const li=document.createElement('li');
   li.textContent=(i<s.step?'✓ ':i===s.step?'→ ':'')+t(name);
   if(i===s.step)li.setAttribute('aria-current','step');
   return li;
  }));
  action.hidden=s.step===4;
  action.textContent=s.step===4?'':t(stages[s.step])+' · '+t('approvePractice');
  el('practice-state').textContent=s.step===4?t('practiceDone'):t('otherPlayers');
 }
 action.onclick=async()=>{
  if(action.disabled||s.step>=4)return;
  action.disabled=true;
  try{
   if(player!==social())throw Error();
   const sig=await attest(s,pair);
   const updated=await advance(s,sig,pair.publicKey);
   if(player!==social()||!dialog.open)return;
   s=updated;done++;draw();
   el('practice-proof').textContent=t('verifiedPractice')+' '+done+' · '+Array.from(new Uint8Array(sig).slice(0,8),n=>n.toString(16).padStart(2,'0')).join('')+'…';
  }catch{el('practice-state').textContent=t('restartPractice')}
  finally{action.disabled=false}
 };
 dialog.onclose=()=>{action.onclick=null};
 el('practice-close').onclick=()=>dialog.close();
 draw();dialog.showModal();
}
