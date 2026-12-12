import {
  TxBuilder,
  mint,
  mConStr0,
  deserializeAddress,
} from '@meshsdk/core';
import { describe, expect, it } from 'vitest';
import { bundledBlueprint } from '../contract.js';
import { deriveScripts } from './protocol.js';

describe('Protocol script identity', () => {
  const builder = new TxBuilder({ network: 'preprod' });

  const settings = {
    policyId: '11'.repeat(28),
    tokenName: '73657474696e6773',
    address: '',
  };

  const scripts = deriveScripts(builder, settings);

  it('merchant policy matches the actual minting policy', () => {
    const part = mint.plutus({
      script: scripts.merchant,
      assets: { '00': 1n },
      redeemer: { data: mConStr0([]) },
    });

    expect(scripts.merchantPolicy).toBe(part.policyId);
  });

  it('merchant policy matches the script address', () => {
    expect(scripts.merchantPolicy).toBe(
      deserializeAddress(scripts.merchantAddress).scriptHash,
    );
  });

  it('merchant policy matches the original Aiken blueprint', () => {
    const validator = bundledBlueprint?.validators.find(
      v => v.title === 'merchant.merchant.mint',
    );

    expect(validator?.hash).toMatch(/^[0-9a-f]{56}$/);
    expect(scripts.merchantPolicy).toBe(validator?.hash);
  });

  it('treasury hash matches the script address', () => {
    expect(scripts.treasuryHash).toBe(
      deserializeAddress(scripts.treasuryAddress).scriptHash,
    );
  });

  it('payment policy matches the actual minting policy', () => {
    const part = mint.plutus({
      script: scripts.payment,
      assets: { '00': 1n },
      redeemer: { data: mConStr0([]) },
    });

    expect(scripts.paymentPolicy).toBe(part.policyId);
  });

  it('payment policy matches the script address', () => {
    expect(scripts.paymentPolicy).toBe(
      deserializeAddress(scripts.paymentAddress).scriptHash,
    );
  });
});
