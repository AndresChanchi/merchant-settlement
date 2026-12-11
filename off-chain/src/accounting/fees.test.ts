import { describe, expect, it } from "vitest";
import { MAX_AMOUNT, split, parseAmount } from "./fees.js";

describe("settlement accounting (INV-001/002/005)", () => {
  it.each([
    [100000000n, 100n, 1000000n, 99000000n],
    [100000000n, 0n, 0n, 100000000n],
    [9999n, 1n, 0n, 9999n],
    [19999n, 1n, 1n, 19998n],
    [MAX_AMOUNT, 200n, 184467440737095516n, 9038904596117680291n],
  ])("matches shared boundary vectors", (gross, rate, fee, net) => {
    expect(split(gross, rate)).toEqual({ fee, net });
  });
  it.each([[0n, 100n], [-1n, 100n], [MAX_AMOUNT + 1n, 100n], [1n, -1n], [1n, 201n]])(
    "rejects invalid bounds", (gross, rate) => expect(split(gross, rate)).toBeNull(),
  );
  it("conserves principal and rounds down over a deterministic grid", () => {
    for (const gross of [1n, 9999n, 10000n, 10001n, MAX_AMOUNT]) {
      for (let rate = 0n; rate <= 200n; rate++) {
        const result = split(gross, rate)!;
        expect(result.fee + result.net).toBe(gross);
        expect(result.net > 0n).toBe(true);
        expect(result.fee * 10000n <= gross * rate).toBe(true);
        expect(gross * rate < (result.fee + 1n) * 10000n).toBe(true);
      }
    }
  });
  it("parses only canonical bounded integer strings", () => {
    expect(parseAmount(MAX_AMOUNT.toString())).toBe(MAX_AMOUNT);
    for (const value of ["", "0", "01", "-1", "1.1", "1e6", " 1", "1\n", (MAX_AMOUNT + 1n).toString()]) {
      expect(parseAmount(value)).toBeNull();
    }
  });
});
