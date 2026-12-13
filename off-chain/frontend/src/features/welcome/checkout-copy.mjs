export function paymentHint(phase, demo, language) {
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
