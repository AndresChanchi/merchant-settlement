import type {Plan,Position} from '../../../../src/merchant/finance.js';
import {money,parseAda} from './money.mjs';
import './desk.css';

const t=(es:string,en:string)=>document.documentElement.lang==='es'?es:en;
type Tab='credit'|'swap'|'pool'|'split';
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
 async function load(){
  if(working)return;
  const id=++epoch;
  d.replaceChildren();
  const head=make('header');
  make('small','PREPROD · DeFi',head);
  button(t('Cerrar','Close'),()=>d.close(),head);
  make('h2',t('Mi tesorería','My treasury')).id='finance-title';
  const balance=make('p',t('Consultando saldo…','Checking balance…'));balance.id='finance-summary';
  const refresh=button(t('Actualizar','Refresh'),()=>void load());
  try{
   const api=await import('../settlement/controller');
   const s=await api.financeSnapshot();
   if(id!==epoch||!d.open)return;
   balance.textContent=s.user.name+' · '+money(s.ada)+' tADA · '+short(s.user.address);
   if(s.pending){
    make('p',t('Pendiente de verificar. Conserva esta referencia.','Awaiting verification. Keep this reference.')+' '+s.pending);
    setTimeout(()=>{if(d.open&&id===epoch)void load()},15000);return;
   }
   const tabs=make('nav');
   for(const [k,label] of Object.entries({credit:t('Vales','Credits'),swap:t('Cambiar','Swap'),pool:t('Liquidez','Liquidity'),split:t('Repartir','Split')})){
    const b=button(label,()=>{tab=k as Tab;void load()},tabs);
    b.id='finance-'+k;b.setAttribute('aria-pressed',String(k===tab));
   }
   if(!s.available)make('p',t('No se pudieron consultar las posiciones. Vuelve a actualizar.','Positions unavailable. Try refreshing.'));
   const form=make('section');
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
   if(tab==='credit'){
    make('p',t('Reserva tADA para ti o regala un vale. Solo el destinatario podrá canjearlo. Necesita saldo para la comisión y garantía.','Set aside tADA or gift a credit. Only the recipient can redeem it. They need funds for fees and collateral.'),form);
    const to=field(t('Destinatario · tu cuenta por defecto','Recipient · defaults to you'),s.user.address,'to');
    const a=field(t('Importe · mínimo 3 tADA','Amount · minimum 3 tADA'),'6','amount');
    read=()=>{
     const ada=parseAda(a.value),addr=to.value.trim();s.paymentKey(addr);
     if(ada<3000000n||ada>=s.ada)throw Error();
     return [{kind:'credit',ada,to:addr},t('Reservar ','Reserve ')+money(ada)+' tADA → '+addr];
    };
   }else if(tab==='swap'){
    make('p',t('Mercado local de Preprod. Cada comercio emite un activo distinto. Verifica la política. El 0,3 % queda en la reserva.','Preprod market. Each merchant issues a different asset. Check the policy. The pool keeps 0.3%.'),form);
    const pool=select(t('Reserva','Pool'),pools.map(p=>short(p.policy)+' · '+money(p.ada-3000000n)+' tADA / '+p.tokens+' MS-TEST · '+short(p.ref)));
    const side=select(t('Entregas','You pay'),['tADA','MS-TEST']);
    const a=field(t('Cantidad','Amount'),'2','amount');
    read=()=>{
     const p=pools[pool.selectedIndex],buy=side.selectedIndex===0;
     if(!p)throw Error();
     const amount=buy?parseAda(a.value):s.units(a.value);
     const {out}=s.quote(p.ada,p.tokens,buy,amount);
     if(buy?amount+2000000n>=s.ada:out<1000000n||amount>(s.assets.get(p.policy)??0n))throw Error();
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
