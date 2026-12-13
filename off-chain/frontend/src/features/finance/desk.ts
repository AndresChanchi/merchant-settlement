import {preview as simulate} from './preview.mjs';
import type {Plan,Position} from '../../../../src/merchant/finance.js';
import {money,parseAda} from './money.mjs';
import './desk.css';

import {phrase as t} from '../../shared/i18n/phrases';
type Tab='loan'|'credit'|'swap'|'pool'|'split';
const short=(s:string)=>s.slice(0,8)+'…'+s.slice(-5);
export function bindDesk(){
 const d=document.createElement('dialog');
 d.id='finance';d.setAttribute('aria-labelledby','finance-title');document.body.append(d);
 let tab:Tab='credit',epoch=0,working=false;
 const make=<K extends keyof HTMLElementTagNameMap>(tag:K,text='',root:HTMLElement=d)=>{
  const e=document.createElement(tag);e.textContent=text;root.append(e);return e;
 };
 function button(label:string,click:()=>void,parent:HTMLElement=d){
  const b=make('button',label,parent);b.onclick=click;return b;
 }
 const launch=document.getElementById('try-market')!;
 const label=()=>launch.textContent=t('Simular un cambio →','Try a swap →','Simular uma troca →','Попробовать обмен →');
 label();document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',label));
 function tour(back:boolean){
  epoch++;d.replaceChildren();
  if(!d.open)d.showModal();
  const header=make('header');
  make('small',t('DEMO · Sin firma','DEMO · No signing','DEMO · Sem assinatura','ДЕМО · Без подписи'),header);
  button(t('Cerrar','Close'),()=>d.close(),header);
  make('h2',t('Tu primer cambio','Your first swap','Sua primeira troca','Первый обмен')).id='finance-title';
  make('p',t('Imagina que tienes 5 tADA. Elige cuánto cambiar por tokens de una tienda.','Imagine you have 5 tADA. Choose how much to swap for store tokens.','Imagine que você tem 5 tADA. Escolha quanto trocar por tokens da loja.','У вас 5 tADA. Выберите сумму для обмена на токены магазина.'));
  const a=make('section');a.className='trade-card';
  make('small',t('Entregas','You pay','Você paga','Вы отдаёте'),a);
  const pay=make('strong','',a),picks=make('nav','',a);
  make('b','↓').className='trade-arrow';
  const b=make('section');b.className='trade-card';
  make('small',t('Recibes','You receive','Você recebe','Вы получаете'),b);
  const out=make('strong','',b);
  const choose=(n:number)=>{
   pay.textContent=n+' tADA';out.textContent=simulate(n).out+' MS-TEST';
   picks.querySelectorAll('button').forEach((x,i)=>x.setAttribute('aria-pressed',String(n===i+1)));
  };
  for(let n=1;n<=5;n++)button(String(n),()=>choose(n),picks);
  choose(2);
  make('p',t('Ejemplo con 10 tADA y 3.000 tokens. Cuanto más compras, menos tokens recibes por cada tADA. La reserva conserva un 0,3 %.','Example with 10 tADA and 3,000 tokens. Larger purchases get fewer tokens per tADA. The pool keeps 0.3%.','Exemplo com 10 tADA e 3.000 tokens. Compras maiores recebem menos tokens por tADA. A reserva retém 0,3%.','Пример с 10 tADA и 3000 токенов. Чем больше покупка, тем меньше токенов за tADA. В пуле остаётся 0,3%.'));
  button(back?t('Volver a Preprod','Back to Preprod','Voltar à Preprod','Вернуться в Preprod'):t('Terminar simulación','Finish simulation','Encerrar simulação','Завершить демо'),()=>back?void load():d.close()).className='primary';
 }
 launch.onclick=()=>tour(false);
 async function load(){
  if(working)return;
  const id=++epoch;
  d.replaceChildren();
  const head=make('header');
  make('small','PREPROD · DeFi',head);
  button(t('Cerrar','Close'),()=>d.close(),head);
  make('h2',t('Mi tesorería','My treasury')).id='finance-title';
  const balance=make('p',t('Consultando saldo…','Checking balance…'));balance.id='finance-summary';
  const refresh=button('↻ '+t('Actualizar','Refresh'),()=>void load(),head);
  try{
   const api=await import('../settlement/controller');
   const s=await api.financeSnapshot(tab==='loan');
   if(id!==epoch||!d.open)return;
   balance.textContent=s.user.name+' · '+money(s.ada)+' tADA · '+short(s.user.address);
   if(s.pending){
    make('p',t('Pendiente de verificar. Conserva esta referencia.','Awaiting verification. Keep this reference.')+' '+s.pending);
    setTimeout(()=>{if(d.open&&id===epoch)void load()},15000);return;
   }
   const tabs=make('nav');
   for(const [k,label] of Object.entries({credit:t('Vales','Credits'),swap:t('Cambiar','Swap'),pool:t('Liquidez','Liquidity'),split:t('Repartir','Split'),loan:t('Préstamo','Loan','Crédito','Заём')})){
    const b=button(label,()=>{tab=k as Tab;void load()},tabs);
    b.id='finance-'+k;b.setAttribute('aria-pressed',String(k===tab));
   }
   if(!s.available)make('p',t('No se pudieron consultar las posiciones. Vuelve a actualizar.','Positions unavailable. Try refreshing.'));
   d.dataset.tab=tab;
   const form=make('section');
   const captions={
    credit:t('Aparta saldo para después','Set funds aside','Reserve saldo para depois','Отложите средства'),
    swap:t('Cambia tus tokens','Swap tokens','Troque tokens','Обменяйте токены'),
    pool:t('Abre tu mercado','Start a market','Crie seu mercado','Создайте рынок'),
    split:t('Comparte tus ingresos','Share proceeds','Divida a receita','Разделите выручку'),
    loan:t('Préstamo de prueba · 24 h','Test loan · 24 h','Empréstimo de teste · 24 h','Пробный заём · 24 ч')};
   make('h3',captions[tab],form);
   const field=(label:string,v:string,key:string)=>{
    const l=make('label',label,form),e=make('input','',l);
    e.value=v;e.id='finance-'+key;e.autocomplete='off';return e;
   };
   function select(label:string,items:string[]){
    const l=make('label',label,form),e=make('select','',l);
    for(const item of items)e.add(new Option(item));
    return e;
   }
   const pools=s.rows.filter(r=>r.kind==='pool');
   const saved='ms:share:'+s.user.address;
   let read:()=>[Plan,string],save=()=>{};
   if(tab==='loan'){
    const due=s.now+86400000;
    make('small',t('Usa dos cuentas Google de prueba con direcciones addr_test1v…','Use two test Google accounts with addr_test1v… addresses','Use duas contas Google de teste com endereços addr_test1v…','Используйте два аккаунта Google с адресами addr_test1v…'),form);
    const terms=t('Bloqueas 15 tADA y pides 10. Si aceptan, devuelve 11 antes del vencimiento o el prestamista podrá quedarse con los 15. Puedes cancelar antes de la aceptación.','Lock 15 tADA and request 10. If funded, repay 11 before the deadline or the lender can take all 15. Cancel before acceptance.','Bloqueie 15 tADA e peça 10. Se aceito, devolva 11 antes do prazo ou o credor poderá receber os 15. Cancele antes da aceitação.','Внесите 15 tADA и запросите 10. После выдачи верните 11 до срока, иначе кредитор получит все 15. До выдачи можно отменить заявку.');
    make('p',terms,form);
    const to=field(t('Dirección de quien te presta','Lender address','Endereço do credor','Адрес кредитора'),'','to');
    make('small',t('Vence','Due','Vence','Срок')+' · '+new Date(due).toLocaleString(document.documentElement.lang),form);
    make('p',t('Comparte tu dirección con la otra persona. Los pagos usan la clave de pago sin delegación.','Share your address with the other party. Payments use the payment key without staking.','Compartilhe o endereço. Pagamentos usam a chave sem delegação.','Передайте адрес второй стороне. Платежи используют ключ без стейкинга.'),form);
    read=()=>{
     const lender=s.paymentKey(to.value.trim());
     if(!s.user.address.startsWith('addr_test1v')||!to.value.trim().startsWith('addr_test1v')||lender===s.owner||s.ada<=15000000n)throw Error();
     return [{kind:'borrow',due,lender},terms+' · '+new Date(due).toISOString()+' · '+lender];
    };
   }else if(tab==='credit'){
    make('p',t('Reserva tADA para ti o regala un vale. Solo el destinatario podrá canjearlo. Necesita saldo para la comisión y garantía.','Set aside tADA or gift a credit. Only the recipient can redeem it. They need funds for fees and collateral.'),form);
    const to=field(t('Destinatario · tu cuenta por defecto','Recipient · defaults to you'),s.user.address,'to');
    const own=button(t('Usar mi cuenta','Use my account','Usar minha conta','Мой аккаунт'),()=>{to.value=s.user.address;form.dispatchEvent(new Event('input'))},form);
    own.className='quick';
    const a=field(t('Importe · mínimo 3 tADA','Amount · minimum 3 tADA'),'6','amount');
    const choices=make('nav','',form);
    for(const n of [3,6,10])button(n+' tADA',()=>{a.value=String(n);form.dispatchEvent(new Event('input'))},choices);
    read=()=>{
     const ada=parseAda(a.value),addr=to.value.trim();s.paymentKey(addr);
     if(ada<3000000n||ada>=s.ada)throw Error();
     return [{kind:'credit',ada,to:addr},t('Reservar ','Reserve ')+money(ada)+' tADA → '+addr];
    };
   }else if(tab==='swap'){
    make('p',t('Mercado local de Preprod. Cada comercio emite un activo distinto. Verifica la política. El 0,3 % queda en la reserva.','Preprod market. Each merchant issues a different asset. Check the policy. The pool keeps 0.3%.'),form);
    button(t('Simular primero','Practice first','Simular primeiro','Сначала попробовать'),()=>tour(true),form);
    const external=make('details','',form);
    make('summary',t('Otros activos · Minswap V2','More assets · Minswap V2','Outros ativos · Minswap V2','Другие активы · Minswap V2'),external);
    make('p',t('Solo consulta. Estimación por 1 tADA en unidades mínimas, sin costes de ejecución.','Read only. Estimate for 1 tADA in base units before execution costs.','Só consulta. Estimativa para 1 tADA em unidades mínimas, sem custos de execução.','Только просмотр. Оценка за 1 tADA в минимальных единицах без стоимости исполнения.'),external);
    const market=make('div','',external);
    external.ontoggle=async()=>{
     if(!external.open)return;
     market.textContent='Koios · Preprod…';
     try{
      const list=await api.externalPools();
      market.replaceChildren();
      for(const p of list.slice(0,20)){
       try{
        const row=make('details','',market);
        make('summary',short(p.asset)+' · '+p.quote(1000000n).toString(),row);
        make('code',p.asset+' · '+p.ref,row);
       }catch{continue}
      }
      if(!market.querySelector('summary'))market.textContent=t('Sin reservas aptas','No eligible pools','Sem reservas compatíveis','Нет подходящих пулов');
     }catch{market.textContent=t('No se pudo consultar Koios','Koios unavailable','Koios indisponível','Koios недоступен')}
    };
    const pool=select(t('Reserva','Pool'),pools.map(p=>short(p.policy)+' · '+money(p.ada-3000000n)+' tADA / '+p.tokens+' MS-TEST · '+short(p.ref)));
    const side=select(t('Entregas','You pay'),['tADA','MS-TEST']);
    const a=field(t('Cantidad','Amount'),'2','amount');
    const receive=make('section','',form);receive.className='trade-card';
    make('small',t('Recibes','You receive','Você recebe','Вы получаете'),receive);
    const result=make('strong','—',receive);
    button('⇅ '+t('Invertir','Reverse','Inverter','Поменять'),()=>{
     side.selectedIndex=1-side.selectedIndex;
     a.value=side.selectedIndex?'500':'2';form.dispatchEvent(new Event('input'));
    },receive);
    read=()=>{
     result.textContent='—';
     const p=pools[pool.selectedIndex],buy=side.selectedIndex===0;
     if(!p)throw Error();
     const amount=buy?parseAda(a.value):s.units(a.value);
     const {out}=s.quote(p.ada,p.tokens,buy,amount);
     if(buy?amount+2000000n>=s.ada:out<1000000n||amount>(s.assets.get(p.policy)??0n))throw Error();
     result.textContent=buy?out+' MS-TEST':money(out)+' tADA';
     const line=buy?money(amount)+' tADA → '+out+' MS-TEST (+2 tADA '+t('a tu cuenta','back to you')+')':amount+' MS-TEST → '+money(out)+' tADA';
     return [{kind:'swap',ref:p.ref,buy,amount,expected:out,policy:p.policy},line+' · '+p.policy+' · '+p.ref];
    };
   }else{
    const ids=[...s.assets.keys()];
    const asset=select('MS-TEST · '+t('saldo y política','balance and policy'),ids.map(k=>s.assets.get(k)+' · '+short(k)));
    const tokens=field('MS-TEST',String((s.assets.get(ids[0])??0n)>3000n?3000:s.assets.get(ids[0])??0n),'tokens');
    const selected=()=>{
     const policy=ids[asset.selectedIndex],n=s.units(tokens.value);
     if(!policy||n>(s.assets.get(policy)??0n))throw Error();
     return {policy,n};
    };
    if(tab==='pool'){
     make('p',t('Tú fijas el precio inicial. Cualquiera puede intercambiar. Al cerrar recuperas las reservas restantes y el depósito de 3 tADA. Las cantidades pueden cambiar.','You set the initial price. Anyone can trade. Closing returns remaining reserves and the 3 tADA deposit. Amounts may change.'),form);
     const a=field('tADA','10','amount');
     read=()=>{
      const {policy,n}=selected(),ada=parseAda(a.value);
      if(ada+3000000n>=s.ada)throw Error();
      return [{kind:'pool',policy,tokens:n,ada},t('Abrir reserva','Open pool')+' · '+money(ada)+' + 3 tADA · '+n+' MS-TEST · '+policy];
     };
    }else{
     const to=field(t('Cuenta del colaborador','Partner address'),'','to');
     const pct=field(t('Porcentaje para el colaborador','Partner percentage'),localStorage.getItem(saved)||'30','pct');
     const check=field(t('Recordar porcentaje en este dispositivo','Remember percentage on this device'),'','save');check.type='checkbox';check.checked=!!localStorage.getItem(saved);
     save=()=>check.checked?localStorage.setItem(saved,pct.value):localStorage.removeItem(saved);
     read=()=>{
      const {policy,n}=selected(),bps=s.units(pct.value)*100n,addr=to.value.trim();
      const [out,keep]=s.splitIncome(n,bps);
      if(s.paymentKey(addr)===s.owner||s.ada<=4000000n)throw Error();
      return [{kind:'split',policy,to:addr,total:n,bps},out+' MS-TEST + 2 tADA → '+addr+' · '+keep+' MS-TEST + 2 tADA → '+t('tu cuenta','you')+' · '+policy];
     };
    }
   }
   const preview=make('output','',form);preview.id='finance-preview';preview.setAttribute('aria-live','polite');
   const msg=make('p');msg.setAttribute('role','status');
   async function submit(plan:Plan,label:string){
    if(working||id!==epoch)return;
    working=true;form.inert=true;tabs.inert=true;refresh.disabled=true;
    msg.textContent=t('Preparando…','Preparing…');
    try{
     const hash=await navigator.locks.request('ms:finance:'+s.user.address,()=>api.executeFinance(plan,label,s.user));
     if(hash&&plan.kind==='split')save();
     if(id!==epoch)return;
     msg.textContent=hash?t('Enviada · ','Submitted · ')+hash:t('Cancelada','Cancelled');
     if(hash)setTimeout(()=>{if(id===epoch)void load()},500);
    }catch(e){msg.textContent=t('Actualiza y revisa la operación. ','Refresh and check the transaction. ')+(e instanceof Error?e.message.slice(0,160):'')}
    finally{working=false;form.inert=false;tabs.inert=false;refresh.disabled=false}
   }
   const review=button(t('Revisar operación','Review transaction'),()=>void submit(...read()),form);
   review.id='finance-review';review.className='primary';
   form.oninput=()=>{
    try{preview.textContent=read()[1];review.disabled=false}
    catch{
     review.disabled=true;
     preview.textContent=tab==='swap'&&!pools.length?t('Sin reservas disponibles','No pools available'):
      (tab==='pool'||tab==='split')&&!s.assets.size?t('Retira primero tus ingresos en MS-TEST.','Withdraw your MS-TEST proceeds first.'):
      t('Revisa saldo, cantidades y dirección de Preprod.','Check amounts, balance and Preprod address.');
    }
   };
   form.dispatchEvent(new Event('input'));
   if(tab==='loan'){
    make('h3',t('Mis préstamos','My loans','Meus empréstimos','Мои займы'));
    if(!s.debts)make('p',t('No se pudieron leer las posiciones.','Positions unavailable. Try refreshing.'));
    for(const r of s.debts??[]){
     const mine=r.borrower===s.owner;
     const line=(mine?t('Deudor','Borrower','Devedor','Заёмщик'):t('Prestamista','Lender','Credor','Кредитор'))+' · '+(r.active?t('Activo','Active','Ativo','Активен'):t('Solicitud','Request','Pedido','Заявка'))+' · '+new Date(r.due).toISOString()+' · '+(mine?r.lender:r.borrower);
     make('p',line);
     const action=r.active?(mine?s.now+20000<r.due?'repay':null:s.now>r.due+2000?'claim':null):mine?'cancel':s.now+3800000<r.due?'accept':null;
     if(!action||!s.user.address.startsWith('addr_test1v'))continue;
     const title={repay:t('Devolver 11 y recuperar 15','Repay 11 and unlock 15','Devolver 11 e recuperar 15','Вернуть 11 и получить 15'),claim:t('Reclamar garantía · 15','Claim collateral · 15','Receber garantia · 15','Забрать залог · 15'),cancel:t('Cancelar y recuperar 15','Cancel and unlock 15','Cancelar e recuperar 15','Отменить и вернуть 15'),accept:t('Prestar 10 · deuda de 11 · garantía de 15','Lend 10 · 11 due · 15 locked','Emprestar 10 · dívida de 11 · garantia de 15','Выдать 10 · долг 11 · залог 15')}[action]+' tADA';
     button(title,()=>void submit({kind:'loan',ref:r.ref,action},title+' · '+line+' · '+r.ref));
    }
   }
   const owned=s.rows.filter((r:Position)=>r.owner===s.owner&&r.kind===tab);
   if(owned.length)make('h3',t('Mis posiciones','My positions'));
   for(const r of owned){
    const line=(r.policy?t('Cerrar reserva','Close pool'):t('Canjear vale','Redeem credit'))+' · '+money(r.ada)+' tADA'+(r.policy?' + '+r.tokens+' MS-TEST · '+r.policy:'');
    button(line,()=>void submit({kind:'exit',ref:r.ref},line+' · '+r.ref));
   }
  }catch{balance.textContent=t('Comprueba tu sesión y la conexión a Preprod.','Check your session and Preprod connection.')}
 }
 d.onclose=()=>{epoch++;d.replaceChildren()};
 window.addEventListener('merchant-logout',()=>d.close());
 document.querySelectorAll('[data-finance]').forEach(b=>b.addEventListener('click',()=>{
  if(working)return;
  d.showModal();void load();
 }));
}
