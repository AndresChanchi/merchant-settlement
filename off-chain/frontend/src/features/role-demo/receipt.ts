import receipt from '../../../../src/merchant/receipt.json';
import { split, parseAmount } from '../../../../src/accounting/fees.js';

const labels = {
  pt:{
   title:'Pagamento na Preprod',back:'Fechar',next:'Próximo recibo',reset:'Recomeçar',
   names:['Emitir','Pagar','Liquidar','Retirar'],actors:['Loja','Cliente','Operador','Loja'],
   notes:['A loja reservou 6 tADA. O cliente ainda não pagou.','O cliente reservou 10.000 MS-TEST para o pedido.','O operador pagou a taxa de rede. A loja recebeu 9.900 unidades e o protocolo recebeu 100. A reserva foi devolvida.','A loja retirou 9.900 unidades.'],
   view:'Abrir transação',fee:'Taxa de rede',sum:'Quatro operações',history:'Exemplo histórico sem assinatura ou pagamento.',estimate:'Testar outro valor',rate:'Taxa em pontos base (0–200)',gross:'Unidades de teste',invalid:'Digite inteiros válidos.',net:'Tesouraria',cost:'Taxa do protocolo'
  },
  ru:{
   title:'Платёж в Preprod',back:'Закрыть',next:'Следующий чек',reset:'Сначала',
   names:['Счёт','Оплата','Расчёт','Вывод'],actors:['Магазин','Покупатель','Оператор','Магазин'],
   notes:['Магазин зарезервировал 6 tADA. Покупатель ещё не платил.','Покупатель внёс 10 000 MS-TEST по счёту.','Оператор оплатил сеть. Магазин получил 9900 единиц, протокол получил 100. Резерв возвращён.','Магазин вывел 9900 единиц.'],
   view:'Открыть транзакцию',fee:'Комиссия сети',sum:'Четыре операции',history:'Платёж из истории. Подпись и оплата не нужны.',estimate:'Изменить сумму',rate:'Базисные пункты (0–200)',gross:'Тестовые единицы',invalid:'Введите целые числа.',net:'Казна',cost:'Комиссия протокола'
  },
  en: {
    title:'Recorded Preprod payment',back:'Close',next:'Next receipt',reset:'Start again',
    names:['Issue','Fund','Settle','Withdraw'], actors:['Merchant','Customer','Relayer','Merchant'],
    notes:['The merchant locked 6 tADA as a refundable reserve. No customer funds moved.',
      'The customer locked 10,000 MS-TEST against the exact order.',
      'The relayer paid the network fee. The validator directed 9,900 units to the treasury and 100 to the fee address. The reserve returned separately.',
      'The merchant spent the treasury lot and received 9,900 units.'],
    view:'Open transaction',fee:'Network fee',sum:'Four operations',history:'Historical example. No signature or new payment.',
    estimate:'Try another amount',rate:'Fee in basis points (0–200)',gross:'Test units',invalid:'Enter valid whole numbers.',net:'Treasury',cost:'Protocol fee'
  },
  es: {
    title:'Pago registrado en Preprod',back:'Cerrar',next:'Siguiente recibo',reset:'Volver al inicio',
    names:['Emitir','Pagar','Liquidar','Retirar'],actors:['Comercio','Cliente','Ejecutor','Comercio'],
    notes:['El comercio bloqueó 6 tADA de reserva reembolsable. El cliente aún no pagó.',
      'El cliente bloqueó 10.000 MS-TEST para esta orden.',
      'El ejecutor pagó la tarifa de red. El validador dirigió 9.900 unidades a tesorería y 100 a la dirección de comisión. La reserva se devolvió por separado.',
      'El comercio gastó el lote de tesorería y recibió 9.900 unidades.'],
    view:'Abrir transacción',fee:'Tarifa de red',sum:'Cuatro operaciones',history:'Ejemplo histórico. No se firma ni se hace otro pago.',
    estimate:'Probar otro monto',rate:'Comisión en puntos básicos (0–200)',gross:'Unidades de prueba',invalid:'Ingresa números enteros válidos.',net:'Tesorería',cost:'Comisión del protocolo'
  }
};
const steps=['issue','fund','settle','withdraw'] as const;
const dialog=document.createElement('dialog');
dialog.id='receipts';
dialog.setAttribute('aria-labelledby','receipt-title');
document.body.append(dialog);
export function replay(role:string){
  const l=labels[document.documentElement.lang as keyof typeof labels]??labels.en;
  let index=role==='customer'?1:role==='relayer'?2:0;
  dialog.innerHTML=`<div class="section-head"><h2 id="receipt-title">${l.title}</h2><button id="close-proof">${l.back}</button></div>
    <p>${l.history}</p><div class="steps"></div><article aria-live="polite"><h3></h3><p></p><a target="_blank" rel="noopener noreferrer"></a><p></p></article>
    <button class="primary" id="next-proof"></button><details><summary>${l.estimate}</summary>
    <label>${l.gross}<input inputmode="numeric" maxlength="19" value="10000"></label>
    <label>${l.rate}<input inputmode="numeric" maxlength="3" value="100"></label><output aria-live="polite"></output></details>`;
  const next=dialog.querySelector('button#next-proof')!;
  const render=()=>{
    const tx=receipt.tx[steps[index]!];
    dialog.querySelector('h3')!.textContent=l.actors[index]+' · '+l.names[index];
    dialog.querySelector('article p')!.textContent=l.notes[index]!;
    const a=dialog.querySelector('a')!;
    a.href='https://preprod.cardanoscan.io/transaction/'+tx.id;
    a.textContent=l.view+' ↗  '+tx.id.slice(0,12)+'…'+tx.id.slice(-8);
    dialog.querySelector('article p:last-child')!.textContent=l.fee+' · '+tx.fee+' lovelace · '+l.sum+' · '+steps.reduce((s,k)=>s+BigInt(receipt.tx[k].fee),0n)+' lovelace';
    next.textContent=index===3?l.reset:l.next;
    dialog.querySelectorAll('.steps button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  };
  l.names.forEach((name,i)=>{
    const b=document.createElement('button');b.textContent=name;
    b.onclick=()=>{index=i;render();};dialog.querySelector('.steps')!.append(b);
  });
  next.addEventListener('click',()=>{index=(index+1)%4;render();});
  dialog.querySelector('#close-proof')!.addEventListener('click',()=>dialog.close());
  const inputs=dialog.querySelectorAll('input');
  function update(){
    const gross=parseAmount(inputs[0]!.value),rate=inputs[1]!.value;
    const result=gross!==null&&/^\d{1,3}$/.test(rate)?split(gross,BigInt(rate)):null;
    dialog.querySelector('output')!.textContent=result?l.net+' · '+result.net+' / '+l.cost+' · '+result.fee:l.invalid;
  }
  inputs.forEach(input=>input.oninput=update);update();render();dialog.showModal();
}
