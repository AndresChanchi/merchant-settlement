import test from 'node:test';
import assert from 'node:assert/strict';
import {paymentHint} from '../../frontend/src/features/welcome/checkout-copy.mjs';

test('seller distinguishes automatic demo payment, customer approval and settlement', () => {
  assert.match(paymentHint('open', true, 'es'), /automáticamente/);
  assert.match(paymentHint('open', false, 'es'), /aprobar/);
  assert.match(paymentHint('funded', true, 'es'), /avatar ya pagó.*no vuelve a pagar/);
  assert.doesNotMatch(paymentHint('funded', false, 'en'), /avatar/);
  assert.match(paymentHint('funded', false, 'en'), /not charged again/);
  assert.equal(paymentHint('settled', true, 'es'), '');
});
