import {setToken,currentToken} from './grant-read.mjs';
import {poolV2,canRefill} from './refill.mjs';
import {tickets,room} from './capacity.mjs';
import {observe} from './tracking.mjs';
import {status} from '../../app/view';
import {providers} from './account.mjs';
import {element as el} from '../../app/view';
import {currentUser,place,currentBalance} from './access';
import {endpoint,request} from './sponsor.mjs';
import {phrase as text} from '../../shared/i18n/phrases';
const query=new URLSearchParams(location.search);
const ic=!!import.meta.env.VITE_GRANT_CANISTER?.trim();
const direct=ic||!!import.meta.env.VITE_GRANT_OGMIOS?.trim();
const pinned=import.meta.env.VITE_COMMUNITY_POOL?.trim();
const contract=(import.meta.env.VITE_SAPPHIRE_CONTRACT||'').trim();
const pub=(import.meta.env.VITE_SAPPHIRE_PUBKEY||'').trim();
const configured=/^0x[0-9a-fA-F]{40}$/.test(contract)&&/^[a-f0-9]{64}$/.test(pub);
const relay=endpoint(import.meta.env.VITE_SPONSOR_URL?.trim(),location.origin);
const original=poolV2;
let ref=query.get('pool')||pinned||original;
if(query.has('pool')&&!query.has('grant')&&query.get('pool')===(pinned||original)){
 const clean=new URL(location.href);clean.searchParams.delete('pool');history.replaceState(null,'',clean);
}
const target=query.get('grant')||'';
let working=false;
let pollGeneration=0;
const sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
const automatic=()=>!configured&&!!pinned&&!!relay&&ref===pinned;
export function bindFunding(){
 const panel=el('funding') as HTMLDialogElement;
 const result=el('fund-result');
 const auto=el('sponsor-claim') as HTMLButtonElement;
 const refresh=el('sponsor-status') as HTMLButtonElement;
 const link=el('sponsor-tx') as HTMLAnchorElement;
 let next:number|null=null;
 let limit=0;
 const make=el('v2') as HTMLInputElement;
 const newer=()=>ref.startsWith('v2-');
 const cap=()=>newer()?4:2;
 const size=()=>newer()||make.checked?25:13;
 const grant=()=>newer()?24:12;
 const capacity=()=>make.checked?40:limit;
 make.onchange=()=>{give.value=String(size());render()};
 const give=el('give') as HTMLInputElement;
 const contribution=el('pool-fund') as HTMLButtonElement;
 give.value=String(size());
 give.oninput=()=>render();
 function amount(){
  try{return tickets(give.value,capacity(),size())}catch{return 0}
 }
 let supporting=false,version=0;
 const write=(s:string)=>{result.textContent=s};
 const announce=(s:string)=>{write(s);status(s)};
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('ms-preprod-balance'):null;
 const changed=()=>window.dispatchEvent(new Event('merchant-funds-updated'));
 if(channel)channel.onmessage=changed;
 function confirmed(message:string){
  announce(message);changed();channel?.postMessage('refresh');
 }
 const reserve=el('reserve-status');
 const explorer=el('reserve-link') as HTMLAnchorElement;
 const fallback=el('direct-wallet');
 const hint=el('pool-copy');
 const publicPool=el('pool-summary');
 async function update(quiet=false){
  if(!panel.open)return;
  const id=++version;
  const user=currentUser();
  explorer.hidden=true;fallback.replaceChildren();
  if(!ref){reserve.textContent=text('Aún no hay un fondo seleccionado.','No fund selected yet.');return}
  const started=Date.now();
  const say=(m:string)=>{reserve.textContent=m;publicPool.textContent=m;publicPool.hidden=false};
  const tick=()=>{
   const sec=Math.floor((Date.now()-started)/1000);
   if(id!==version)return;
   reserve.classList.toggle('late',sec>=8);
   say((sec<8?text('Consultando fondo','Reading pool'):text('La red está tardando','Network is slow'))+' · '+sec+' s');
  };
  if(!quiet)tick();const timer=quiet?0:window.setInterval(tick,1000);
  try{
   const {inspectPool}=await import('../settlement/controller');
   const x=await inspectPool(ref,user?.address);
   if(id!==version)return;
   limit=room(x.tickets,x.used);render();
   const label=text('Fondo comunitario','Community fund')+' · '+x.total+' tADA · '+x.tickets+(x.tickets===1?text(' ayuda disponible',' grant available'):text(' ayudas disponibles',' grants available'));
   say(label);reserve.classList.remove('late');
   if(ref){
    const copy=document.createElement('button');
    copy.type='button';copy.textContent=text('Copiar referencia del fondo','Copy fund reference');
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(ref);copy.textContent='✓'}catch{copy.textContent=ref}};
    reserve.append(' ',copy);
   }
   if(x.left!==null)reserve.append(text(' · Te quedan ',' · Remaining for you ')+x.left+'/'+cap());
   explorer.href='https://preprod.cardanoscan.io/address/'+x.address;
   explorer.textContent=text('Ver fondo en Cardano','View fund on Cardano');explorer.hidden=false;
   if(!panel.open||!user||supporting||!x.tickets||!x.left)return;
   const wallets=providers((window as any).cardano);
   if(user.id==='google'&&canRefill(currentBalance()))wallets.unshift(['',text('mi cuenta Google','my Google account')]);
   for(const [wallet,name] of wallets){
    if(wallet===user.id)continue;
    const button=document.createElement('button');
    button.textContent=text('Recibir ','Get ')+grant()+text(' tADA con ',' tADA via ')+name;
    button.onclick=async()=>{
     if(working||currentUser()!==user||id!==version)return;
     working=true;button.disabled=true;render();
     write(!wallet?text('Revisa la ayuda. Tu cuenta aporta la garantía.','Review your grant. Your account supplies collateral.'):text('Revisa y firma con la wallet que aporta el colateral.','Review and sign with the wallet providing collateral.'));
     try{
      const api=await import('../settlement/controller');
      const tx=await api.poolTransaction(ref,user,user.address,wallet||undefined,cap()+1-x.left!);
      if(!tx){write('');return}
      write(text('Enviada. Verificando en Cardano…','Submitted. Checking Cardano…')+' '+tx.hash);
      link.hidden=false;link.href='https://preprod.cardanoscan.io/transaction/'+tx.hash;link.textContent=text('Ver transacción','View transaction');
      status(result.textContent!);
      if(await observe(()=>api.checkCredit(user.address,tx.hash,newer()),sleep)){
       localStorage.removeItem('ms:track:'+tx.hash);
       confirmed(text('Cardano confirmó ','Cardano confirmed ')+grant()+' tADA');
      }else announce(text('Pendiente. Comprueba antes de repetir. ','Pending. Check before retrying. ')+tx.hash);
     }catch(e){
   const msg=e instanceof Error?e.message:'Preprod';
   announce(/declined|user cancel/i.test(msg)?text('Firma rechazada. Revisa las ventanas de tu wallet.','Signature declined. Check your wallet windows.'):
    /collateral/i.test(msg)?text('Prepara 5 tADA en tu cuenta y espera la confirmación.','Prepare 5 tADA in your account and wait for confirmation.'):msg);
  }
     finally{working=false;button.disabled=false;render()}
    };
    fallback.append(button);
   }
   if(!configured&&!automatic()&&!fallback.children.length)hint.textContent=text('Usa una invitación privada, el faucet o una wallet con fondos.','Use a private invitation, the faucet or a funded wallet.');
  }catch{
   if(id===version){limit=0;render()}
   if(id===version)say(text('Fondo sin verificar · revisa la red y la referencia ','Unverified pool · check network and reference ')+ref.slice(0,10)+'…');
  }finally{clearInterval(timer)}
 }
 el('invite').hidden=['gateway.irys.xyz','testnet-gateway.irys.xyz'].includes(location.hostname);
 const code=el('invite-code') as HTMLInputElement;
 const generate=el('invite-new') as HTMLButtonElement;
 const act=el('invite-act') as HTMLButtonElement;
 const resetInvite=()=>{code.value='';(el('invite') as HTMLDetailsElement).open=false};
 panel.addEventListener('close',resetInvite);
 generate.onclick=async()=>{
  const {encode,random}=await import('./identity.mjs');
  code.value='INV1.'+encode(random(32));code.select();render();
 };
 act.onclick=async()=>{
  const user=currentUser(),value=code.value.trim(),giving=supporting;
  if(!user||working||!/^INV1[.][A-Za-z0-9_-]{43}$/.test(value)){
   write(text('Revisa tu invitación privada.','Check your private invitation.'));return;
  }
  working=true;render();
  try{
   const api=await import('../settlement/controller');
   const {voucher}=await import('./voucher.mjs');
   const raw=value.slice(5);
   const recipient=giving?(await voucher(raw)).address:'';
   if(!panel.open||user!==currentUser()||code.value.trim()!==value)return;
   const tx=giving?await api.poolTransaction(ref,user,undefined,undefined,undefined,1,false,false,recipient,true):await api.redeemStarter(raw,user);
   if(!tx)return;
   code.value='';
   announce(text('Esperando confirmación · ','Waiting for confirmation · ')+tx.hash);
   if(await observe(()=>api.included(tx.hash),sleep)){
    localStorage.removeItem('ms:track:'+tx.hash);
    confirmed(giving?text('Invitación financiada. Compártela en privado.','Invitation funded. Share privately.'):text('Invitación confirmada. Ya puedes pedir la ayuda del fondo.','Invitation confirmed. You can now request a grant.'));
   }else announce(text('Pendiente. No repitas el envío. ','Pending. Do not resend. ')+tx.hash);
  }catch(e){
   const m=e instanceof Error?e.message:'';
   announce(m.startsWith('Check ')?m:text('No se pudo completar la invitación. Verifica el código, el saldo y las confirmaciones.','Check invitation, balance and confirmations.'));
  }finally{working=false;render()}
 };
 const hundred=el('oasis-action') as HTMLButtonElement;
 const stock=el('oasis-stock');
 const last=el('oasis-last');
 const settings=document.createElement('details');
 const label=document.createElement('summary'),help=document.createElement('p');
 const entry=document.createElement('input'),apply=document.createElement('button'),forget=document.createElement('button');
 const planLink=document.createElement('a'),feedback=document.createElement('small');
 const lang=(...s:string[])=>s[({es:1,pt:2,ru:3} as Record<string,number>)[document.documentElement.lang]??0];
 entry.type='password';entry.autocomplete='off';entry.spellcheck=false;entry.id='koios-personal';entry.placeholder='Koios API token';
 entry.setAttribute('aria-label','Koios API token');
 apply.type=forget.type='button';apply.id='koios-apply';forget.id='koios-forget';
 planLink.href='https://koios.rest/Profile.html?plan=1';planLink.rel='noopener noreferrer';planLink.target='_blank';
 feedback.role='status';settings.id='koios-access';
 settings.append(label,help,planLink,entry,apply,forget,feedback);hundred.after(settings);
 function describeAccess(){
  settings.hidden=direct||(el('provider-mode') as HTMLSelectElement).value!=='koios'||(import.meta.env.VITE_LOCAL_KOIOS==='1'&&['localhost','127.0.0.1','[::1]'].includes(location.hostname));
  label.textContent=lang('Network access · Koios','Acceso a la red · Koios','Acesso à rede · Koios','Доступ к сети · Koios')+(currentToken()?' ✓':'');
  help.textContent=lang('Anonymous requests may be blocked. Use a personal Koios token for this tab only. Never paste an MS1 code or wallet key.','La red puede bloquear consultas anónimas. Usa tu token personal de Koios solo en esta pestaña. Nunca pegues tu MS1 ni claves de billetera.','Consultas anônimas podem ser bloqueadas. Use seu token pessoal Koios só nesta aba. Nunca cole o MS1 nem chaves da carteira.','Анонимные запросы могут блокироваться. Используйте личный токен Koios только в этой вкладке. Не вводите MS1 или ключи кошелька.');
  link.textContent=lang('Free Koios plan','Plan gratuito de Koios','Plano gratuito Koios','Бесплатный тариф Koios');
  apply.textContent=lang('Use token','Usar token','Usar token','Использовать токен');
  forget.textContent=lang('Remove token','Quitar token','Remover token','Удалить токен');
  apply.disabled=forget.disabled=working||reading;forget.hidden=!currentToken();
 }
 function changeToken(value:string){
  entry.value='';feedback.textContent='';
  try{setToken(value)}catch{feedback.textContent=lang('Invalid token','Token inválido','Token inválido','Неверный токен');return}
  resetStock();render();void checkStock();
 }
 apply.onclick=()=>{if(entry.value.trim())changeToken(entry.value.trim())};
 forget.onclick=()=>changeToken('');
 panel.addEventListener('close',()=>{entry.value=''});
 window.addEventListener('merchant-logout',()=>{entry.value='';setToken('');resetStock()});
 let checked='',checks=0;
 let stockError="";
 let inventory:number|null=null, epoch=0, reading=false;
 function resetStock(){epoch++;reading=false;inventory=null;checked='';checks=0}
 async function checkStock(){
  if(!configured||!panel.open||document.hidden||reading||working||el('oasis').hidden)return;
  const token=++epoch;
  stockError="";reading=true;render();
  try{
   const {readHundred}=await import('../settlement/controller');
   const {inputs}=await readHundred(pub);
   if(token===epoch)inventory=inputs.length;
   }catch(e){
   if(token===epoch){
    inventory=null;
    if(!direct&&!currentToken())settings.open=true;
    stockError=ic?'ICP · Preprod':direct?'Ogmios · Preprod':e instanceof Error&&/^Koios · (genesis|address_info|address_utxos) · (HTTP [0-9]{3}|network|timeout|invalid|JSON)$/.test(e.message)?e.message:'Preprod';
   }
  }
  finally{if(token===epoch){reading=false;checked=new Date().toLocaleTimeString();checks++;render()}}
 }
 panel.addEventListener('close',()=>{resetStock();version++;publicPool.hidden=true});
 document.addEventListener('visibilitychange',()=>void checkStock());
 el('provider-mode').addEventListener('change',()=>{resetStock();void checkStock()});
 window.addEventListener('merchant-funds-updated',()=>void checkStock());
 if(!ic)window.setInterval(()=>void checkStock(),20000);
 hundred.onclick=async()=>{
  const user=currentUser(),give=supporting;
  if(!configured||!user||working||(!give&&reading))return;
  if(!give&&!inventory){
   const attempt=epoch+1;
   await checkStock();
   if(attempt!==epoch||!panel.open||supporting||!inventory||user!==currentUser()||working)return;
  }
  resetStock();
  working=true;render();write(text('Verificando la red…','Checking network…'));
  try{
   const api=await import('../settlement/controller');
   const address=await (await import('./sapphire.mjs')).sourceAddress(pub);
   if(!panel.open||user!==currentUser()||give!==supporting)return;
   const tx=give?await api.poolTransaction(ref,user,undefined,undefined,undefined,1,false,false,address,false,true):await api.requestHundred(user,contract,pub);
   if(!tx){write('');return}
   announce(text('Esperando confirmación · ','Awaiting confirmation · ')+tx.hash);
   if(await observe(()=>give?api.included(tx.hash):api.verifyGrant(user.address,tx.hash),sleep)&&currentUser()===user){
    if(give||!direct)localStorage.removeItem('ms:track:'+tx.hash);
    confirmed(give?text('Ayuda pública financiada · 100 tADA','Public grant funded · 100 tADA'):text('Recibiste 100 tADA','Received 100 tADA'));
   }else announce(text('Pendiente. No repitas la solicitud. ','Pending. Do not request again. ')+tx.hash);
  }catch(e){announce(e instanceof Error?e.message:'Sapphire')}
  finally{working=false;render();void checkStock()}
 };
 function render(){
  el('oasis').hidden=!configured||!supporting&&currentUser()?.id!=='google';
  describeAccess();
  hundred.disabled=working||(!supporting&&reading);
  el('oasis-title').textContent=supporting
   ? text('Financia los primeros pasos de alguien','Give someone a head start')
   : text('Empieza con 100 tADA','Start with 100 tADA');
  stock.textContent=reading?text('Consultando ayudas…','Checking grants…')
   : inventory===null?(working?text('Operación en curso','Action in progress'):text('No pudimos consultar las ayudas.','We could not check grants.'))
   : inventory===0?text('No quedan ayudas. Esta vista se actualiza sola.','No grants left. This view updates automatically.')
   : text('Ayudas de 100 tADA disponibles · ','Available 100 tADA grants · ')+inventory;
  last.textContent=checked&&!reading?text('Consulta ','Check ')+checks+' · '+checked+(stockError?' · '+stockError:''):'';
  hundred.textContent=supporting?text('Revisar aporte de 100,3 tADA','Review 100.3 tADA contribution')
   : reading?text('Consultando…','Checking…'):!inventory?text('Volver a buscar 100 tADA','Check again for 100 tADA'):text('Recibir 100 tADA','Receive 100 tADA');
  el('oasis-copy').textContent=supporting
   ? text('Ayuda a alguien a probar la app con Google sin instalar una billetera. Tu aporte cubre 100 tADA y 0,3 de comisión. El envío tiene su propia comisión. Cualquiera puede reclamar varias ayudas.','Help someone try the app with Google without installing a wallet. You cover 100 tADA plus a 0.3 fee. Sending costs extra. Anyone can claim multiple grants.')
   : text('Solo necesitas Google. Recibes 95 tADA de prueba para usar y 5 de garantía. Este fondo es independiente del V2.','Just sign in with Google. Get 95 tADA to use and 5 for collateral. This fund is separate from V2.');
  el('invite-title').textContent=supporting?text('Invitar a alguien sin saldo','Invite someone with no funds'):text('Tengo una invitación privada','I have a private invitation');
  el('invite-help').textContent=supporting?text('Guarda el código antes de firmar. Envías 7 tADA de tu saldo. Quien tenga el código puede gastarlos. Compártelo solo después de la confirmación.','Save the code before signing. You send 7 tADA of your own funds. Anyone with the code can spend them. Share privately after confirmation.'):text('La invitación cubre la comisión y deja 5 tADA de garantía. Después solicita la ayuda con tu cuenta. Nunca pegues tu código de recuperación.','Your invitation covers the fee and sets aside 5 tADA as collateral. Then request a grant. Never enter your recovery code.');
  generate.hidden=!supporting;generate.disabled=working;code.readOnly=supporting;code.type=supporting?'text':'password';
  generate.textContent=text('Generar código privado','Generate private code');
  act.disabled=working||supporting&&!code.value;
  act.textContent=supporting?text('Ya guardé el código · Revisar 7 tADA','Code saved · Review 7 tADA'):text('Revisar invitación','Review invitation');

  el('sponsor-ui').hidden=!automatic()||supporting;
  el('fund-back').textContent=text('Volver a mi cuenta','Back to account');
  el('pool-execute').hidden=!supporting||!ref||!/^addr_test1[a-z0-9]{50,115}$/.test(target)||query.get('pool')!==ref;
  el('pool-fund').hidden=!supporting;
  el('giving').hidden=!supporting;
  el('operator-tools').hidden=!supporting;
  el('operator-label').textContent=text('Financiar a un ejecutor','Fund an operator');
  el('operator-note').textContent=text('Pega la dirección de tu ejecutor de Preprod. El titular controla estos fondos. No es una donación al contrato.','Enter your Preprod operator address. Its owner controls these funds. This is separate from the pool.');
  el('operator-send').textContent=text('Revisar envío de 20 + 5 tADA','Review 20 + 5 tADA transfer');
  el('create-option').hidden=!supporting;
  el('v2-copy').textContent=text('Crear otro fondo V2 · 24 tADA por ayuda · hasta 4 por cuenta','Create a new V2 pool · 24 tADA per grant · up to 4 per account');
  make.disabled=working;give.disabled=working;
  give.max=String(size()*capacity());give.min=give.step=String(size());
  el('giving-label').textContent=text('Aporte en tADA · múltiplos de ','Contribution in tADA · multiples of ')+size()+text(' · máximo ',' · max ')+size()*capacity();
  contribution.textContent=(make.checked?text('Crear fondo · ','Create pool · '):text('Aportar ','Contribute '))+(amount()?Number(give.value)+(make.checked?10:0)+' tADA':'');
  contribution.disabled=working||!amount();
  el('split-ada').hidden=!supporting;
  el('split-ada').textContent=text('Preparar 5 tADA en mi cuenta','Prepare 5 tADA in my account');
  el('faucet').hidden=supporting;
  hint.textContent=supporting?(make.checked?text('La creación bloquea 10 tADA adicionales. Guarda la referencia del nuevo fondo. El fondo anterior sigue intacto.','Creation locks an additional 10 tADA. Save the new reference. The original fund stays intact.'):
   text('Cada aporte cubre una ayuda y 1 tADA para ejecutarla. Si falta garantía, separa 5 tADA en tu cuenta.','Each ticket covers a grant and 1 tADA for execution. If collateral is missing, set aside 5 tADA in your account.')):
   canRefill(currentBalance())&&currentUser()?.id==='google'?text('Puedes solicitar la ayuda con Google si tienes 5 tADA separados como garantía.','You can use Google with 5 tADA set aside as collateral.'):automatic()?'':text('Otra cuenta con fondos puede firmar la ayuda sin cambiar tu sesión.','A funded account can sign the grant without switching your session.');
  const info=el('sponsor-ui').querySelector('p')!;
  info.removeAttribute('data-i18n');info.textContent=grant()+text(' tADA de prueba · 5 quedan separados como garantía.',' test ADA · 5 set aside for collateral.');
  if(!el('pool-execute').hidden)hint.append(' · '+target);
  auto.textContent=newer()?text('Solicitar 24 tADA','Request 24 tADA')+(next?' · '+next+'/4':''):next===2?text('Solicitar segunda ayuda de 12 tADA','Request second 12 tADA grant'):text('Recibir 12 tADA de prueba','Get 12 test ADA');
  auto.disabled=working||next===null;
  refresh.disabled=working;
 }
 async function showReceipt(r:any,id:number,address:string){
  if(id!==pollGeneration||currentUser()?.address!==address)return;
  next=r.next??null;
  link.hidden=!r.hash;
  if(r.hash){link.href='https://preprod.cardanoscan.io/transaction/'+r.hash;link.textContent=text('Ver transacción','View transaction');}
  if(r.state==='ready')write(text('No necesitas ADA para solicitar la ayuda.','You do not need ADA to request a grant.'));
  if(r.state==='pending')announce(text('Enviada o pendiente de reconciliación. No se repetirá automáticamente.','Submitted or awaiting reconciliation. It will not repeat automatically.'));
  if(r.state==='confirmed'){
   next=null;
   write(text('El ejecutor respondió. Comprobando los fondos en Cardano…','Relay responded. Checking funds on Cardano…'));
   const {checkCredit,historicalCredit}=await import('../settlement/controller');
   let found=false;
   for(let attempt=0;attempt<4;attempt++){
    if(attempt)await sleep(2500);
    if(id!==pollGeneration||currentUser()?.address!==address)return;
    found=await checkCredit(address,r.hash,newer());
    if(id!==pollGeneration||currentUser()?.address!==address)return;
    if(found)break;
   }
   if(!found){
    const past=await historicalCredit(address,r.hash,newer());
    if(id!==pollGeneration||currentUser()?.address!==address)return;
    if(past){
     next=r.next;
     announce(text('La ayuda llegó. Parte del saldo pudo haberse utilizado.','The grant arrived. Some funds may have been spent.'));
     window.dispatchEvent(new Event('merchant-funds-updated'));
     return;
    }
    announce(text('No se ven ambas salidas disponibles. Pueden estar gastadas o pendientes de indexación. Revisa la transacción.','Both outputs are not available. They may be spent or still indexing. Check the transaction.'));
    return;
   }
   next=r.next;
   confirmed(text('Cardano confirmó ','Cardano confirmed ')+grant()+text(' tADA. Puedes continuar.',' tADA. You can continue.'));
  }
  if(r.state==='external'){write(text('El ledger registra '+r.count+' ayuda(s), incluso desde otros ejecutores.','The ledger records '+r.count+' grant(s), including from other executors.'));window.dispatchEvent(new Event('merchant-funds-updated'));}
  if(r.state==='failed')announce(text('La ejecución falló. Consulta el recibo; no se reenviará automáticamente.','Execution failed. Check the receipt; it will not be retried automatically.'));
  if(r.state==='other_address')write(text('Esta clave ya solicitó ayuda en otra dirección.','This key already requested a grant at another address.'));
 }
 async function interact(slot?:number,first=false){
  const user=currentUser();if(working||!automatic()||!user||!relay||!pinned)return;
  const id=++pollGeneration;working=true;render();
  try{
   if(slot)announce(text('Solicitando ayuda…','Requesting grant…'));else write(text('Consultando fondo…','Checking fund…'));
   let r=await request(relay,pinned,user.address,slot);
   if(id!==pollGeneration||currentUser()?.address!==user.address)return;
   if(first&&r.state==='ready'&&panel.open&&!supporting){
    announce(text('Solicitando ayuda…','Requesting grant…'));
    r=await request(relay,pinned,user.address,1);
    if(id!==pollGeneration||currentUser()?.address!==user.address)return;
   }
   await showReceipt(r,id,user.address);
   for(let i=0;i<20&&r.state==='pending';i++){
    await sleep(4000);if(id!==pollGeneration||currentUser()?.address!==user.address)return;
    r=await request(relay,pinned,user.address,undefined);
    if(id!==pollGeneration||currentUser()?.address!==user.address)return;
    await showReceipt(r,id,user.address);
   }
  }catch(e){if(id===pollGeneration){next=null;announce(text('No se pudo confirmar. Consulta el estado antes de solicitar otra ayuda. ','Could not confirm. Check status before requesting another grant. ')+(e instanceof Error?e.message:''));}}
  finally{if(id===pollGeneration){working=false;render();}}
 }
 function open(support=false){
  (el('account-box') as HTMLDialogElement).close();if(!working){next=null;link.hidden=true;write('')}
  resetInvite();supporting=support;if(!working){make.checked=false;give.value=String(size())}render();panel.show();place(panel);void update();void checkStock();
  if(automatic()&&!support&&!working)void interact(undefined,true);
 }
 el('top-up').onclick=()=>open();
 el('pool-support').onclick=()=>open(true);
 auto.onclick=()=>{if(next!==null)void interact(next)};
 refresh.onclick=()=>void interact();
 panel.addEventListener('close',()=>{if(!working)next=null});
 window.addEventListener('merchant-logout',()=>{version++;pollGeneration++;working=false;next=null;if(panel.open)panel.close();});
 el('faucet').onclick=async()=>{
  try{await navigator.clipboard.writeText(currentUser()!.address)}
  catch{write(currentUser()!.address)}
 };
 el('fund-back').onclick=()=>{panel.close();el('account-access').click()};
 window.addEventListener('merchant-active',async()=>{
  const user=currentUser();if(!user)return;
  const api=await import('../settlement/controller');
  const pending=direct&&user.id==='google'&&localStorage.getItem('ms:ogmios-grant:'+user.address);
  if(pending&&/^[0-9a-f]{64}$/.test(pending)){
   void observe(()=>currentUser()===user?api.verifyGrant(user.address,pending):Promise.resolve(false),sleep).then(ok=>{
    if(currentUser()===user){
     if(ok)confirmed(text('Recibiste 100 tADA','Received 100 tADA'));
     else announce(text('Pendiente. No repitas la solicitud. ','Pending. Do not request again. ')+pending);
    }
   });
  }
  for(const key of Object.keys(localStorage).filter(k=>/^ms:track:[a-f0-9]{64}$/.test(k)&&localStorage.getItem(k)===user.address)){
   const hash=key.slice(9);
   if(await observe(()=>api.included(hash),sleep)&&currentUser()===user){
    localStorage.removeItem(key);confirmed(text('Transacción confirmada · ','Transaction confirmed · ')+(localStorage.getItem('ms:created:'+hash)||hash.slice(0,12)));
   }
  }
 });
 document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>{if(ref&&!working)void update()}));
 window.setInterval(()=>{if(ref&&!working&&!document.hidden&&panel.open)void update(true)},45000);
 window.addEventListener('merchant-funds-updated',()=>void update());
 window.addEventListener('merchant-balance-ready',()=>void update(true));
 el('provider-mode').addEventListener('change',()=>{if(ref)void update()});
 for(const id of ['pool-fund','pool-execute','split-ada','operator-send'])el(id).onclick=async()=>{
  if(working||!currentUser())return;
  working=true;
  write(text('Preparando la transacción…','Building transaction…'));
  try{
   const {poolTransaction,included}=await import('../settlement/controller');
   const creating=id==='pool-fund'&&make.checked;render();
   const receipt=await poolTransaction(ref,currentUser()!,id==='pool-execute'?target:undefined,undefined,undefined,id==='pool-fund'?tickets(give.value,capacity(),size()):1,id==='split-ada',creating,id==='operator-send'?(el('operator-address') as HTMLInputElement).value.trim():undefined);
   if(!receipt){write('');return}
   if(creating){
    localStorage.setItem('ms:created:'+receipt.hash,receipt.ref);
    make.checked=false;give.value=String(size());
   }
   render();

   announce(text('Enviada. Verificando en Cardano… ','Submitted. Checking Cardano… ')+receipt.hash);
   if(await observe(()=>included(receipt.hash),sleep)){
    localStorage.removeItem('ms:track:'+receipt.hash);
    if(creating){
     const url=new URL(location.href);url.search='';url.hash='overview';url.searchParams.set('pool',receipt.ref);
     confirmed(text('Fondo V2 creado. Copia su referencia · ','V2 pool created. Copy its reference · ')+receipt.ref);
     const a=document.createElement('a');a.href=url.href;a.textContent=text('Abrir el fondo V2','Open V2 pool');result.append(a);
    }else confirmed(id==='operator-send'?text('Ejecutor financiado · 25 tADA','Operator funded · 25 tADA'):id==='split-ada'?text('5 tADA separados. Ya puedes aportar.','5 tADA set aside. You can contribute.'):text('Transacción confirmada · fondo actualizado','Transaction confirmed · fund updated'));
   }else announce(text('Verificación pendiente · ','Verification pending · ')+receipt.hash);
  }catch(e){
   const msg=e instanceof Error?e.message:'Preprod';
   announce(/declined|user cancel/i.test(msg)?text('Firma rechazada. Revisa las ventanas de tu wallet.','Signature declined. Check your wallet windows.'):
    /collateral/i.test(msg)?text('Prepara 5 tADA en tu cuenta y espera la confirmación.','Prepare 5 tADA in your account and wait for confirmation.'):msg);
  }
  finally{working=false;render()}
 };
 if(target)el('pool-open').textContent=text('Revisar solicitud de fondos','Review grant request');
}
