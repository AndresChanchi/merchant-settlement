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
