import {phrase} from '../shared/i18n/phrases';
import {renderRule} from '../features/finance/rule';
import {journal,current} from '../features/deployment/journal';
import {t,type TranslationKey} from '../shared/i18n';
export const element=(id:string)=>document.getElementById(id)!;
export const field=(id:string)=>(element(id) as HTMLInputElement).value.trim();
const show=(id:string,value:string)=>{element(id).textContent=value;};
const json=(v:unknown)=>JSON.stringify(v,(_,x)=>typeof x==='bigint'?x.toString():x,2);
const views=['overview','stores','journey','setup','checkout','treasury','activity'] as const;
export function showView(view:string){if(!views.some(x=>x===view))view='overview';document.body.dataset.view=view;for(const v of views)element('view-'+v).hidden=v!==view;document.querySelectorAll<HTMLElement>('nav [data-view]').forEach(b=>{if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});if(location.hash!==`#${view}`)history.replaceState(null,'',`#${view}`);window.scrollTo({top:0,behavior:'instant'});}
export type UIState={connected:boolean;key:string;busy:boolean;chainTime?:number;address?:string;balance?:bigint;customerKey?:string};
let started=0;
let last:UIState={connected:false,key:'',busy:false};
export function status(message:string,error=false){show('status',message);element('statusbar').hidden=false;element('statusbar').dataset.error=String(error);}
function button(id:string,enabled:boolean,visible=true){const b=element(id) as HTMLButtonElement;b.disabled=!enabled;b.hidden=!visible;}
const ada=(n:bigint)=>`${n/1000000n}.${(n%1000000n).toString().padStart(6,'0')}`;
export function renderView(state:UIState=last){
 if(state.busy&&!last.busy)started=Date.now();
 document.body.toggleAttribute('data-working',state.busy);
 element('elapsed-op').hidden=!state.busy;
 renderRule(current().lotTx,current().lotAmount);
 last=state;const m=current(),p=journal.pending;const merchant=state.connected&&state.key===m.merchantKey;const ready=state.connected&&!state.busy&&!p;const customer=state.connected&&!merchant&&(!state.customerKey||state.key===state.customerKey);const ended=!m.phase||['settled','refunded','cancelled'].includes(m.phase);const expiry=m.intent?.terms.expiresAt;const elapsed=expiry!==undefined&&state.chainTime!==undefined&&BigInt(state.chainTime)>=expiry;
 element('buyers').hidden=!m.settings||!!m.asset;
 const idx=!m.settings?0:!m.asset?1:!m.account?2:3;const setup=['settings','mint','merchant','ready'];setup.forEach((id,i)=>{element('setup-'+id).hidden=i!==idx;const step=element('step-'+id);step.dataset.state=i<idx?'done':i===idx?'active':'waiting';if(i===idx)step.setAttribute('aria-current','step');else step.removeAttribute('aria-current');});
 button('connect',!state.busy,!state.connected);element('connected-wallet').hidden=!state.connected;button('disconnect',!state.busy,state.connected);show('wallet-short',state.address?`${state.address.slice(0,14)}…${state.address.slice(-6)}`:'');element('copy-address').dataset.address=state.address??'';element('copy-address').title=state.address??'';show('wallet-balance',state.balance===undefined?'—':ada(state.balance));
 button('settings',ready&&!m.settings);button('use-deployment',ready&&!m.settings);button('mint',ready&&merchant&&!!m.settings&&!m.asset);button('merchant',ready&&merchant&&!!m.asset&&!m.account);button('issue',ready&&merchant&&!!m.account&&ended&&!m.lot,ended&&!m.lot);button('fund',ready&&customer&&m.phase==='open'&&!elapsed,m.phase==='open'&&!elapsed);button('settle',ready&&m.phase==='funded'&&!m.lot&&!elapsed,m.phase==='funded'&&!elapsed);button('refund',ready&&m.phase==='funded'&&elapsed,m.phase==='funded'&&elapsed);button('cancel',ready&&m.phase==='open'&&elapsed,m.phase==='open'&&elapsed);button('withdraw',ready&&merchant&&!!m.lot,!!m.lot);button('reconcile',!state.busy&&!!p,!!p);button('dismiss-status',!p&&!state.busy,!p);button('export',!state.busy);button('check-chain',!state.busy);button('recover',!state.busy&&!p&&!m.settings);
 button('share-payment',!state.busy&&!p,m.phase==='open'&&m.avatar===undefined);
 button('refresh-payment',!state.busy&&!p,m.phase==='open'||m.phase==='funded');
 show('request-identity',m.intent?[t('merchantMarker')+' · '+m.intent.terms.merchant,t('asset')+' · '+m.intent.terms.asset.policy+m.intent.terms.asset.name].join(' / '):'');button('restore',!state.busy&&!p&&!m.settings&&!m.history.length);
 (element('provider-mode') as HTMLSelectElement).disabled=state.busy;(element('provider-key') as HTMLInputElement).disabled=state.busy;
 show('role',!state.connected&&document.body.dataset.signed?element('account-name').textContent||'Google':state.connected?t(!m.merchantKey?'roleOther':merchant?'roleMerchant':state.customerKey===state.key?'roleCustomer':'roleOther'):t('noSession'));show('tx-count',String(m.history.length));show('phase',m.phase?t(m.phase):t('none'));show('asset',m.asset?m.asset.name.slice(0,16)+'…':t('none'));show('lot',m.lotTx??'');show('expiry',expiry===undefined?'':`${t('expiry')}: ${new Date(Number(expiry)).toLocaleString(document.documentElement.lang)}${elapsed?' · '+t('expired'):''}`);
 for(const id of ['workspace-connect','checkout-connect','treasury-connect'])button(id,!state.busy&&!p,!state.connected&&!document.body.dataset.signed);
 const baseHint=p?t('pendingNext'):!state.connected?(document.body.dataset.signed?t('loading'):t('walletNeeded')):state.busy?t('busy'):'';show('setup-hint',baseHint||((idx===1||idx===2)&&!merchant?t('walletSwitch'):''));
 element('issue-fields').hidden=!ended||!!m.lot;let next:TranslationKey=m.lot?'nextWithdraw':m.phase==='open'?(elapsed?'nextCancel':'nextFund'):m.phase==='funded'?(elapsed?'nextRefund':'nextSettle'):'nextIssue';
 const buying=document.body.dataset.audience==='buyer';
 show('checkout-heading',p?(phrase('Comprobando la transacción','Checking transaction','Verificando transação','Проверка транзакции')):!m.account?(phrase('Primero abre tu comercio','Open your store first','Abra sua loja primeiro','Сначала откройте магазин')):buying?(m.phase==='open'?(phrase('Revisa tu compra','Review your purchase','Confira a compra','Проверьте покупку')):(phrase('Estado de la compra','Purchase status','Estado da compra','Статус покупки'))):m.phase==='open'&&!elapsed?(m.avatar===undefined?(phrase('Comparte la factura','Share the invoice','Envie a fatura','Отправьте счёт')):(phrase('Pago de prueba','Test payment','Pagamento de teste','Учебный платёж'))):t(next));
 if(buying){element('settle').hidden=true;element('issue-fields').hidden=true;element('issue').hidden=true}
 if(merchant)element('fund').hidden=true;show('checkout-hint',baseHint||(!m.account?t('nextMerchant'):ended&&!merchant?t('walletSwitch'):m.phase==='open'&&!elapsed&&!customer&&!merchant?t('walletSwitch'):''));
 const gross=m.intent?.terms.gross;const fee=gross===undefined?undefined:gross*m.intent!.terms.feeBps/10000n;show('payment-amount',gross?.toString()??'—');show('net-amount',gross!==undefined&&fee!==undefined?(gross-fee).toString():'—');show('fee-amount',fee?.toString()??'—');show('treasury-amount',m.lot?(m.lotAmount?.toString()??(gross!==undefined&&fee!==undefined?(gross-fee).toString():'—'))+' MS-TEST':'—');show('treasury-hint',baseHint||(!m.lot?t('treasuryEmpty'):!merchant?t('walletSwitch'):''));
 show('deployment',json({settings:m.settings,merchant:m.account?.marker,asset:m.asset,phase:m.phase,payment:m.intent?.terms.marker}));show('history',json({confirmed:m.history,pending:p?.txId}));const a=element('pending-link') as HTMLAnchorElement;a.hidden=!p;if(p){a.href=`https://preprod.cardanoscan.io/transaction/${p.txId}`;a.textContent=p.txId;element('statusbar').hidden=false;if(!element('status').textContent)status(t('pendingNext'));}
}
export async function reviewTransaction(summary:string):Promise<boolean>{const d=element('review-dialog') as HTMLDialogElement;const data=JSON.parse(summary) as {feeLovelace:string;outputs:unknown[]};show('review-fee',ada(BigInt(data.feeLovelace)));show('review-count',String(data.outputs.length));show('review-body',summary);element('review-body').hidden=true;show('review-toggle',t('reviewData'));d.returnValue='cancel';return new Promise(resolve=>{d.addEventListener('close',()=>resolve(d.returnValue==='approve'),{once:true});d.showModal();});}

window.setInterval(()=>{
 if(!last.busy)return;
 const seconds=Math.floor((Date.now()-started)/1000);
 show('elapsed-op',seconds+' s');
 if(seconds>=20&&journal.pending)show('status',phrase('Esperando confirmación de Cardano. Puedes navegar sin volver a firmar.','Waiting for Cardano. You can navigate without signing again.','Aguardando a Cardano. Pode navegar sem assinar de novo.','Ожидаем Cardano. Повторная подпись не нужна.'));
},1000);
