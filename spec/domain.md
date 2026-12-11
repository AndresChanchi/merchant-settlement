# Financial domain

Status: Proposed
Version: 0.1.0

## 1. Purpose

The protocol provides programmable merchant treasury
and settlement infrastructure on Cardano.

Payment acceptance is the entry point. Financial
accounting, asset custody, authorization, settlement
and treasury management constitute the core protocol.

The application operates without a proprietary backend
or centralized financial database.

The ledger is the authoritative source of financial
state.

## 2. Scope

The initial protocol supports:

- Merchant account creation.
- Merchant treasury deposits and withdrawals.
- Merchant-authenticated payment intents.
- Fully collateralized, non-transferable payment credits.
- Stablecoin-compatible settlement.
- Refunds and expiration.
- Threshold-based authorization.
- Bounded settlement fees.
- Protocol-level operational settings.

Subsequent extensions may support:

- Transaction fee sponsorship.
- Revenue distribution.
- Decentralized exchange integration.
- Spending limits and delegated authorization.
- Explicit protocol migrations.
- Multiple settlement assets.

External fiat payment processing, banking integrations,
card chargebacks, unsecured credit, lending and
cross-chain bridging are outside the initial scope.

## 3. Actors

### Merchant

The controller of a programmable treasury.

A merchant is represented by an authenticated on-chain
account identity and an authorization policy.

An account identity does not establish legal identity,
business registration or regulatory compliance.

### Merchant signer

A verification key authorized to participate in a
merchant's threshold authorization policy.

A signer may authorize an operation only when the
required number of distinct merchant members approve.

### Customer

An actor funding a payment intent.

The customer controls the refund credential recorded
when funding the intent.

The customer authorizes the settlement terms by
signing the funding transaction.

### Protocol administrator

An actor authorized to update protocol-level settings
through the ContractsLibrary Settings protocol.

This role does not grant authority to withdraw merchant
funds or redirect customer refunds.

### Transaction sponsor

An optional actor providing ADA inputs for network fees,
minimum-output requirements or collateral.

Sponsorship does not grant spending authority over
the financial principal.

### Liquidity provider

An external decentralized exchange or liquidity protocol.

Liquidity integration is an extension, not a dependency
of the initial settlement mechanism.

## 4. Assets and units

An economic asset is identified by its complete ledger
identity:

    AssetId = (PolicyId, AssetName)

A display ticker is not an asset identifier.

All quantities are expressed as non-negative integers
in the asset's smallest unit.

Decimals are presentation metadata, not part of
financial arithmetic.

The initial version supports one non-ADA settlement
asset per merchant treasury.

ADA required for fees, collateral and minimum-output
requirements is accounted for separately.

Test assets must be explicitly identified as test
assets and must not be represented as redeemable fiat
or production stablecoins without supporting evidence.

## 5. Merchant account

A merchant account contains:

- Authenticated account identity.
- Settlement asset.
- Authorized member verification key hashes.
- Required signing threshold.
- Protocol version.

The account identity is represented by a unique
state marker minted under an authenticated policy.

The marker is not an economic or governance token.

An arbitrary UTxO carrying a matching datum is not
an authenticated merchant account.

The initial authorization configuration is immutable.
Signer rotation and account migration require a
separately specified transition.

Authorization policies must satisfy:

    1 <= threshold <= distinct_member_count

The initial implementation may impose a bounded maximum
member count to control transaction size and execution cost.

## 6. Treasury

A treasury is an authenticated UTxO holding the account
marker, its configured settlement asset and the ADA
required to maintain its ledger representation.

Treasury balances are derived from authenticated
ledger values, not independently trusted datum counters.

A deposit increases the treasury balance without
changing its identity, authorization policy or asset.

A withdrawal decreases its available balance and
requires merchant threshold authorization.

A deposit must not remove existing treasury assets.

A withdrawal must preserve the account marker, the
authorization configuration and required ADA reserve.

Direct transfers to the validator address without
a valid state marker are not recognized treasury deposits.

The initial implementation uses one live treasury
state per account.

Independent merchant accounts can progress independently.
Operations against the same treasury may contend for
its current UTxO.

## 7. Payment intent

A payment intent represents a merchant-authenticated
request for an exact payment.

An intent contains:

- Unique intent identity.
- Merchant account identity.
- Settlement asset.
- Gross amount.
- Settlement fee rate.
- Fee recipient.
- Expiration.
- Merchant reserve refund address.
- Protocol version.

The merchant authorizes issuance.

Issuance authenticates the referenced merchant account
and snapshots the applicable settlement terms.

An intent cannot change its amount, asset, merchant,
fee rate or fee recipient after issuance.

A unique state marker authenticates each intent and
prevents recreation after a terminal transition.

Partial payments, overpayments and transferable
credits are excluded from the initial version.

## 8. Funded credit

Funding an open intent locks its exact gross amount
in an authenticated escrow UTxO.

The customer signs the funding transaction and
establishes the refund credential.

The resulting funded credit represents a fully
backed settlement obligation.

It is not unsecured credit, a loan, a transferable
claim token or a balance available for treasury spending.

Escrow assets remain segregated from merchant funds
until settlement.

The amount, asset, refund credential and settlement
terms remain immutable while the credit is funded.

## 9. Payment lifecycle

The conceptual state machine is:

    Open -> Funded -> Settled
    Open -> Funded -> Refunded
    Open -> Cancelled

### Issue

Create an authenticated open intent with merchant
threshold authorization and a valid expiration.

The merchant provides the ADA reserve for the intent.

### Fund

Consume the open intent and recreate it as funded.

The customer authorizes the exact payment before
expiration.

The intent marker and previously agreed financial
terms must be preserved.

The initial implementation requires the intent's ADA
reserve to remain unchanged during funding.

Issuance must therefore provide enough ADA for the
funded output. If it does not, the intent cannot
be funded and must be cancelled or replaced.

### Settle

Consume the funded intent before expiration.

Transfer the net amount into the authenticated merchant
treasury and the fee amount to the agreed recipient.

Burn the intent marker.

Return the intent's ADA reserve to the merchant reserve
refund address.

Settlement is atomic and may be submitted by any actor
because the customer already authorized the immutable
payment terms during funding.

The submitter cannot redirect the payment or alter
its accounting.

Settlement must not consume or redirect existing
treasury funds.

### Refund

Consume the funded intent and return the entire gross
amount to the authenticated customer refund address.

Return the intent's ADA reserve to its designated
merchant reserve refund address.

Burn the intent marker.

An early refund requires both customer and merchant
authorization.

After expiration, no merchant or protocol administrator
approval is required.

No settlement fee is charged for a refund.

### Cancel

Consume an unfunded intent and return its ADA reserve
to the designated merchant address.

Burn the intent marker.

Before expiration, cancellation requires merchant
threshold authorization.

After expiration, cancellation may be submitted by
any actor, with the reserve returned unchanged.

Cancellation is not allowed for funded intents.

## 10. Financial accounting

For a funded intent:

    G = gross amount
    b = fee rate in basis points
    F = floor(G * b / 10000)
    N = G - F

A successful settlement must satisfy:

    G = N + F

    treasury_after = treasury_before + N

    fee_payment = F

The configured fee rate must be non-negative and
must not exceed the protocol's immutable fee ceiling.

A zero calculated fee requires no fee output.

No floating-point arithmetic is permitted in the
financial domain.

The ledger's general value conservation rules do not
replace application-level accounting constraints.

The settlement validator must verify the allocation
of value to the intended recipients.

## 11. Solvency model

For each funded intent and its settlement asset:

    escrow_assets = outstanding_obligation

The initial protocol does not pool customer liabilities.

Each funded intent carries its own backing assets.

Treasury funds are distinct from unsettled obligations.

A successful settlement extinguishes the corresponding
obligation and transfers its backing assets.

A refund extinguishes the obligation and returns
the backing assets to the customer.

No obligation can be settled or refunded twice.

## 12. Operational settings

Protocol settings are stored in an authenticated
ContractsLibrary Settings UTxO.

Settings may define:

- Whether issuance and funding are enabled.
- Maximum fee rate within the immutable ceiling.
- Recipient of fees for newly issued intents.

Changes to fee settings apply prospectively.

Existing payment intents retain their original terms.

A paused protocol must not prevent:

- Settlement of existing funded intents.
- Refunds.
- Cancellation.
- Authorized treasury withdrawals.

The exact Settings datum encoding and authorization
mechanism are defined in the validator specification.

## 13. Transaction constraints

The initial implementation deliberately avoids
batched merchant settlement.

A transaction may consume at most one authenticated
payment intent and at most one authenticated treasury.

Settlement must consume exactly one funded intent and
its corresponding merchant treasury.

The treasury continuation must preserve its authenticated
identity and increase its settlement asset by the
required net amount.

Terminal intent transitions must destroy their marker.

Required payments must be associated with distinct
validated output roles, preventing one output from
satisfying incompatible obligations.

Protocol state transitions must not rely on mutable
off-chain identifiers, UI labels or transaction ordering
chosen without validation.

Exact datum encodings, minting rules and output
constraints belong to the implementation specifications.

## 14. Future liquidity integration

Treasury assets may be allocated to an external
decentralized exchange through an authorized operation.

A swap order must bind:

- Input asset and amount.
- Expected output asset.
- Minimum acceptable output.
- Authorized recipient.
- Maximum permitted fees.
- Cancellation conditions.

Order submission and order execution are distinct
states when the external DEX uses asynchronous matching.

Pending orders must not be counted as settled treasury
balances.

The integration must not deposit swap proceeds into
an unauthenticated treasury output.

No DEX execution or slippage guarantee is claimed
until the selected adapter has been implemented and
tested against the target network.

## 15. Economic model

The proposed revenue mechanism is a bounded fee
on successful settlement.

The fee is disclosed before funding and enforced
by the ledger.

The initial design requires no speculative protocol
token, inflationary reward or unbacked credit issuance.

Actual fee rates and commercial profitability remain
subject to validation.

## 16. Implementation status

This document describes intended behavior.

The merchant financial protocol is not implemented
at the time of this specification.

The existing gift-card example remains upstream
reference functionality until it is replaced.

No production readiness, audit or formal verification
claim is made.
