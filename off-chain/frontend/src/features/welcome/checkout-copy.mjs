export function paymentHint(phase, demo, language) {
  if(language==='pt'||language==='ru'){
    const pt=language==='pt';
    if(phase==='open')return demo?(pt?'O cliente de teste paga automaticamente.':'Учебный покупатель заплатит автоматически.'):(pt?'Envie a fatura. O cliente aprova na própria conta.':'Передайте счёт. Покупатель подтверждает платёж сам.');
    if(phase!=='funded')return '';
    return (demo?(pt?'O cliente de teste já pagou.':'Учебный покупатель уже заплатил.'):(pt?'O cliente já pagou.':'Покупатель уже заплатил.'))+(pt?' A liquidação credita sua loja sem nova cobrança.':' Зачислите выручку в казну. Повторной оплаты не будет.');
  }
  const es = language === 'es';
  if (phase === 'open') return demo
    ? (es ? 'El avatar pagará automáticamente desde su cuenta de prueba.' : 'The avatar will pay automatically from its test account.')
    : (es ? 'Comparte la factura. El cliente debe aprobar el pago en su propia cuenta.' : 'Share the invoice. The customer must approve payment in their own account.');
  if (phase !== 'funded') return '';
  const payer = demo
    ? (es ? 'El avatar ya pagó desde su cuenta de prueba.' : 'The avatar has paid from its test account.')
    : (es ? 'El cliente ya pagó.' : 'The customer has paid.');
  return payer + (es
    ? ' Al liquidar, el importe neto pasa al saldo de tu comercio. El cliente no vuelve a pagar.'
    : ' Settlement moves the net amount to your store balance. The customer is not charged again.');
}
