# Financial domain

Status: Proposed
Version: 0.2.0

## Purpose and scope

Merchant Settlement is Cardano-native programmable payment, settlement
and treasury infrastructure. PayFi is the payment lifecycle; DeFi adds
programmable custody, allocation and liquidity. The ledger is authoritative.
No proprietary backend or centralized financial database is required for
the core. Account abstraction and private authentication are target-release
capabilities, with independent acceptance tests. External fiat processing,
chargebacks, unsecured lending and cross-chain bridging are excluded.

## Actors and assets

A merchant controls an authenticated account and its authorization policy.
A customer funds an intent and establishes its refund address. A protocol
administrator changes prospective operational settings only. A sponsor
supplies ADA inputs, fees or collateral without gaining financial authority.
External liquidity venues enforce their own execution rules.

Asset identity is (policy ID, asset name), never ticker. Quantities use
smallest-unit integers (Aiken Int; TypeScript bigint; decimal-string JSON).
An account has one non-ADA settlement asset. Multiple accounts may choose
different assets. Test tokens do not establish fiat redemption or backing.
ADA reserves, fees and collateral are accounted for separately.

## Merchant account and treasury

The account anchor is an authenticated singleton UTxO carrying a unique
marker, asset identity, root authorization policy and protocol version.
The marker name derives from a consumed one-shot seed; minting authenticates
the creation output and initial policy. The marker is not money.

Ordinary operations reference the account without consuming it. Treasury
funds are independent UTxOs at the expected treasury validator, with an
inline owner datum identifying the account and the configured asset.
Valid direct deposits are allowed but are not payment receipts. Malformed
outputs or unrelated assets are not recognized as protocol funds; the UI
must not advertise recovery of arbitrary malformed deposits.

Balance is the sum of actual settlement assets at valid owned outputs.
There is no authoritative aggregate counter. Every successful settlement
creates a new treasury lot without consuming existing treasury funds.
Authorized withdrawals consume selected lots; bounded consolidation preserves
ownership and principal, including attached ADA except separately authorized
network costs. Full lot withdrawal is permitted. No operation must collect
every lot. A payment consumes only its own intent plus unrelated fee inputs.

Root authorization uses distinct verification keys and a valid M-of-N
threshold. A bounded account update preserves identity and asset; root
rotation requires both old and new thresholds. Delegation is opt-in, not
implicit in a successful login. Recovery is an explicitly configured policy.
The anchor cannot be removed in this version; its ADA remains reserved.
The anchor's ADA is not a user-spendable treasury balance.

## Payment intent and credit

An intent is an authenticated UTxO with a unique one-shot marker, merchant
identity, asset, exact gross amount, fee rate and recipient, expiration,
merchant reserve refund address and version. Issuance is merchant-authorized
and snapshots valid protocol settings. Terms never change after issuance.

Funding locks the exact gross asset and records an authenticated customer
refund address. The customer authorizes the final funding transaction.
This is a fully backed, non-transferable prepaid credit, not an unsecured
loan or general-purpose customer balance. Escrow is segregated from treasury.
No partial payment or overpayment is accepted by the initial payment flow.

## Transition relation

| Action | Input state | Output state | Authorization |
|---|---|---|---|
| Issue | None | Open | Merchant threshold |
| Fund | Open | Funded | Customer |
| Settle | Funded | Terminal receipt in ledger history | Permissionless, before expiry |
| Refund | Funded | Terminal refund in ledger history | Both parties before expiry; permissionless at/after expiry |
| Cancel | Open | Terminal cancellation in ledger history | Merchant before expiry; permissionless at/after expiry |

Issue and fund obey authenticated operational settings. A paused protocol
cannot disable settlement of funded intents, refunds, cancellation or
authorized treasury exits. A pause uses the Settings proposal/apply delay;
it is not an instantaneous emergency switch.

Issue supplies ADA sufficient for the larger funded output; the merchant
reserve is preserved through funding. Additional ADA for transaction fees,
collateral and new minimum-output requirements comes from an authorized payer.
Fund and settle require a finite validity interval wholly before expiry.
Expired exit requires a finite lower bound at or after expiry. Ambiguous
intervals fail closed. Exact interval representation is tested on-chain.

Settle consumes exactly one funded intent, authenticates its merchant anchor
by reference, creates a treasury output with exactly the net settlement
amount, pays the exact fee to the snapshotted recipient (no output for zero
fee), returns the intent ADA reserve, and burns the intent marker. Existing
treasury outputs are not consumed. Refund returns the entire gross asset to
the fixed customer address, returns the merchant reserve, and burns the
marker. Cancel returns only the merchant reserve and burns the marker.

Distinct validated output roles cannot reuse an output index to discharge
two obligations. Validators must constrain all relevant authenticated inputs,
own markers and continuations, not merely check that a matching output exists.
The same terminal intent cannot execute twice in canonical ledger history.

## Accounting

For gross G and rate b in basis points:

    0 < G <= 9223372036854775807
    0 <= b <= 200
    F = floor(G * b / 10000)
    N = G - F
    G = N + F
    escrow_backing = outstanding_obligation

The amount bound is an individual-operation design cap, not the Aiken Int
maximum or the ledger's aggregate supply limit. The fee ceiling is not a
default commercial fee. Validate bounds before arithmetic. Gross, fee and
net do not include ADA fees or reserves. A refund charges no settlement fee.
Ledger conservation alone does not prove correct application allocation.

## Concurrency and operational identity

Merchant ID and intent ID are logical identities; output reference identifies
an exact revision; transaction ID identifies the signed body. Independent
intents can settle concurrently, provided their input sets are independent.
A stale input conflicts; it must not cause a new charge. Reconcile unknown
submission outcomes and rollbacks before rebuilding. Rebuilt transactions
require new signatures. External invoice deduplication is not guaranteed by
on-chain intent uniqueness alone.

## Native deployment topology

Use shared multi-purpose mint/spend scripts for merchant and intent markers
where appropriate: the mint policy and spend credential can share one hash.
Merchant anchor -> treasury -> payment is an acyclic parameter dependency;
settings identity is established before payment deployment. A separately
authenticated JWK registry feeds the identity layer, not the financial core.
Exact datum/redeemer encodings, authorization scope, output indices and
marker derivation are specified and tested with each implementation slice.

## Target-release capabilities

- Checkout, funded credits, settlement, refunds and treasury operations.
- Threshold authorization, signer rotation, delegated spending policies.
- Explicit revenue allocation and sponsored transactions.
- DEX orders with exact assets, minimum received quantity, fixed authorized
  recipient, fee cap and cancellation path. Pending orders are not available
  treasury funds; submission and execution are different states.
- Versioned deployments and explicitly authorized migrations.
- Private social authentication with genuine proof verification and JWK
  rotation, plus conventional wallet access and independent recovery.
- Preprod frontend, reproducible build/test, deployment evidence and runbooks.

These are acceptance targets, not claims of implemented features. The
existing gift-card example is upstream reference code. Production funds
require independent review, measured resource limits and operational readiness.
