# Preprod treasury

Open **DeFi · Preprod** in the account menu. After a withdrawal, select the exact MS-TEST policy. Use a funded second account to trade. All four actions require explicit review and a network fee. Keep a separate 5 tADA output for Google collateral. This experiment has no production assets, external price oracle or guaranteed return.

## Credit

Each voucher is an independent script output containing only lovelace and an inline list with the 28-byte beneficiary payment key hash. The entire face value is locked at creation. Only a transaction authorized by that key can consume the output. Redemption in the app returns the full value to the active account, which pays the fee separately. The beneficiary can authorize another destination outside the app. There is no issuer clawback, maturity, interest, transferable token or unsecured debt. A wrong key can lock funds permanently. Preprod and Preview share a test address prefix. Confirm the recipient on Preprod.

## Exchange and liquidity

Each provider creates a distinct position with an inline list containing owner payment key hash and policy ID. Pricing excludes a fixed 3 tADA deposit. Reserves are positive and contain only ADA and MS-TEST under the specified policy. A quote names one immutable input reference and an exact integer output. The pool retains the fee and rounding remainder.

For input q, input reserve x and output reserve y, the output is floor(997 q y / (1000 x + 997 q)). Apply the same formula in reverse by exchanging x and y. Trade requires one script input, no mint or burn and a continuation at the same address with the same datum. The transaction signer determines the destination. A competing fill consumes the quoted input, so refresh and approve a new quote. Only the owner can exit directly. Closing returns the current reserves and deposit in the app. There are no shared LP shares. MS-TEST can be issued again by the merchant. Verify policy and price before trading. Providers can lose one side of their initial inventory.

## Distribution

After withdrawal, choose an integer percentage from 1 to 99. The partner receives floor(total × percentage / 100) and the merchant keeps the remainder. Both outputs must be positive and each carries 2 tADA. Only the percentage may be remembered locally per address. The wallet signs each distribution separately. The rule applies to selected wallet holdings, with no enforced link to an invoice.

## Verification

Run the finance Aiken suite, the role-demo Node tests and the isolated Lucid emulator. Then try a 6 tADA voucher and redeem it. Open a 10 tADA pool with 3000 MS-TEST, buy with 2 tADA from a second account, refresh and close as owner. For 9900 tokens at 30%, verify 2970 and 6930 before signing. Check the receipt on Preprod before repeating an uncertain submission. A pending transaction stays blocked until indexed. An expired transaction that was never indexed needs manual reconciliation. Shared address discovery depends on the indexer and does not establish issuer identity.

## Bilateral advance (separate validator)

Preprod experiment only. A borrower locks 15 tADA for a named lender and a fixed deadline 24 hours after the quote. The borrower can cancel an unfunded offer. Until one hour before expiry, that lender can pay 10 tADA to the borrower and recreate the locked output with the same terms marked active. Before expiry the borrower releases collateral by paying exactly 11 tADA to the lender. After expiry only the lender can seize the 15 tADA. The terms are deliberately fixed for testing. Borrowing the same asset as collateral reduces available cash and carries a cost. It is unsuitable as working capital. No oracle, automatic liquidation or off-chain credit assessment is involved.

Only one script input is permitted. The signatory and validity interval determine the transition. New UI offers use advance_base with both payment hashes and both optional stake key hashes. An empty stake field encodes an enterprise address. A base address must round-trip exactly. The original advance script remains readable and spendable under its original enterprise payout rules. Use the exact active payment account throughout. Refresh before the deadline and leave time for inclusion.

## Invoice proceeds

The optional partner rule is applied in the signed withdrawal of one settlement lot. Verify its hash, the net units, the partner address, the integer percentage and both outputs. The partner gets 2 additional tADA from the wallet. The merchant retains all lot lovelace. The rule is a transaction builder feature. It does not restrict other withdrawals authorized by the merchant root. No unattended signing or persistent allowance is granted.

## External markets

Minswap V2 is read-only. The optional Koios query uses the Preprod authentication asset and pool script from [Minswap SDK](https://github.com/minswap/sdk/tree/main/src/types). It inspects up to 1,000 entries from one response and displays up to 20 eligible static-fee ADA pools. Datum reserves, output value and fee direction determine the estimate in raw token units. Data depends on the indexer. Network failures are separate from empty results. Batch fees, execution, routing and cancellations are outside this preview.
