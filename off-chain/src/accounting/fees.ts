export const MAX_AMOUNT = 9223372036854775807n;
export const MAX_FEE_BPS = 200n;
export const BASIS_POINTS = 10000n;

export type Settlement = Readonly<{ fee: bigint; net: bigint }>;

export function split(gross: bigint, rate: bigint): Settlement | null {
  if (typeof gross !== "bigint" || typeof rate !== "bigint" ||
      gross <= 0n || gross > MAX_AMOUNT || rate < 0n || rate > MAX_FEE_BPS) {
    return null;
  }
  const fee = gross * rate / BASIS_POINTS;
  return { fee, net: gross - fee };
}

export function parseAmount(value: string): bigint | null {
  if (typeof value !== "string" || !/^[1-9][0-9]{0,18}$/.test(value) || /[^0-9]/.test(value)) return null;
  const amount = BigInt(value);
  return amount <= MAX_AMOUNT ? amount : null;
}
