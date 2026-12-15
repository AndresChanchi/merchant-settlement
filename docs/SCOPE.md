# Closed release scope

The hackathon submission is frozen at the [December 13 tree](https://github.com/AndresChanchi/merchant-settlement/tree/a0c7cec1cfec86b276f5835b082666ad8496cd08). See [the comparison](https://github.com/AndresChanchi/merchant-settlement/compare/a0c7cec1cfec86b276f5835b082666ad8496cd08...main) for subsequent work. The maintainer recorded the snapshot locally at 12:55:33 COT. The Git timestamp cannot establish publication before 13:00.

| Area | Disposition |
| --- | --- |
| Checkout | Merchant registration, invoices, funding, settlement, withdrawal and expired refunds. [Recorded Preprod evidence](VERIFICATION.md) and local ledger coverage have different scopes. |
| Treasury | Backed vouchers, native markets, liquidity, named bilateral advances and invoice splits. [Finance specification](../spec/finance.md). External Minswap quotations do not establish external order execution. |
| Identity | Google ID tokens, browser signing and MS1 recovery. CIP-30 is an independent option. Anonymous membership, issuer attestation and a zero-knowledge login remained experiments. |
| Sponsorship | Dedicated 100.3 tADA donor outputs, Sapphire Testnet and [the recorded payout](PREPROD.md#verified-payout). V2 is separate. Availability and per-human fairness are not guaranteed. |
| Hosting | Vercel with Demeter selected. [Operational acceptance](VERCEL.md) is separate from implementation status. [Irys, ROFL, Lit, Ogmios and ICP](CONNECTIVITY.md) are historical research. |
| Excluded | Mainnet operation, audited production custody, universal network availability, production credit and anti-Sybil guarantees. |

This closes the implementation scope. Archived design notes preserve proposals and commands as historical context. Outstanding operational checks are evidence requirements, not feature commitments.
