# Trust model

Status: Proposed
Version: 0.1.0

## 1. Security objective

No application operator, infrastructure provider,
merchant, customer or transaction submitter may move
protocol-controlled assets outside the explicitly
authorized financial state transitions.

Correctness must be enforced by ledger validation.

Off-chain software constructs transactions but is
not trusted to enforce financial security.

## 2. Trusted foundations

The protocol assumes:

- Correct operation of the Cardano ledger rules.
- Security of the cryptographic primitives used.
- Correct verification of transaction signatures.
- Correct execution of Plutus validators.
- Integrity of the selected compiler and build artifacts.

The implementation additionally depends on the
correctness of imported ContractsLibrary primitives.

ContractsLibrary is currently pre-release and unaudited.

Its use is not a substitute for reviewing integration
assumptions and testing protocol-specific behavior.

## 3. Untrusted components

The following components are untrusted with respect
to financial authorization:

- Static frontend.
- Transaction construction library.
- Browser execution environment.
- Indexer and provider responses.
- Transaction submitters.
- External transaction sponsors.
- User-supplied datums and redeemers.
- Arbitrary UTxOs at protocol script addresses.
- Token display names and metadata.
- External liquidity quotes.

These components may provide malformed, stale,
incomplete or misleading information.

Validators must reject any resulting transaction
that violates the financial specification.

Clients must display the actual transaction contents
and obtain wallet authorization before submission.

A compromised client can still mislead a user into
authorizing an otherwise valid transaction.

## 4. Merchant authority

Merchant authorization is based on a threshold
of distinct permitted verification key hashes.

A signature from an unrelated key must not contribute
to the authorization threshold.

Duplicate keys or signatures must not increase
authorization power.

The merchant's configured authorization policy
controls treasury withdrawals.

The protocol administrator has no implicit merchant
spending privileges.

A compromised merchant signing threshold can authorize
otherwise valid merchant withdrawals.

The initial version does not guarantee recovery
after permanent loss of the required signing keys.

## 5. Customer authority

Funding a payment intent constitutes authorization
of its immutable settlement terms.

The customer refund credential must be authenticated
during the funding transaction.

No subsequent transaction may substitute it.

After expiration, a valid refund must not require
merchant or protocol administrator approval.

A customer cannot refund an already settled intent.

A merchant cannot confiscate an expired funded credit.

## 6. Administrative authority

Protocol administration is limited to explicitly
defined operational settings.

The Settings identity must be anchored by trusted
validator parameters.

A datum or redeemer must not select an alternative
Settings identity.

An administrator may restrict new issuance and funding.

An administrator must not:

- Withdraw merchant treasury funds.
- Redirect existing funded payments.
- Increase previously agreed fees.
- Replace customer refund credentials.
- Disable valid refunds.
- Disable authorized treasury withdrawals.

A compromised administrator may disrupt new business
activity within its authorized settings powers.

It must not acquire authority over existing financial
principal.

## 7. State authentication

Anyone can create an output at a public script address.

The address alone does not establish that an output
is a valid protocol state.

A valid state must carry an authenticated marker under
the expected protocol minting policy and satisfy
the relevant datum and value constraints.

Marker creation must be unique and constrained by
the minting policy.

State markers must not be freely transferable to
arbitrary outputs.

Validators must identify and verify their actual
consumed input using its output reference.

A terminal state transition must prevent marker reuse
and obligation replay.

## 8. Adversarial transactions

The implementation must explicitly account for:

- Fabricated treasury and payment states.
- Counterfeit state markers.
- Asset substitution.
- Unauthorized withdrawal.
- Duplicate payment settlement.
- Double satisfaction.
- Incorrect continuation outputs.
- Fee manipulation.
- Refund recipient substitution.
- Cross-merchant fund movement.
- Unexpected minting or burning.
- Datum and redeemer manipulation.
- Invalid or ambiguous transaction validity ranges.
- Invalid settings references.
- Unauthorized configuration changes.
- Unbounded datum or transaction complexity.
- Stale UTxO references and transaction contention.

Application-level constraints must be checked even
when the ledger itself conserves total transaction value.

## 9. Time and expiration

On-chain time constraints must be derived from the
transaction validity interval.

Local client time is not authoritative.

Funding and settlement require a bounded interval
entirely before expiration.

Unilateral refund requires an interval that cannot
begin before expiration.

An interval overlapping both sides of the deadline
must not satisfy either time-dependent branch.

The exact boundary semantics are part of the
validator specification and property tests.

## 10. Infrastructure and availability

The application may use external providers for:

- Reading ledger state.
- Obtaining protocol parameters.
- Evaluating transactions.
- Submitting transactions.
- Observing transaction inclusion.

An unavailable provider may interrupt the application
but must not grant authority over protocol-controlled
assets.

Provider abstraction is intended to reduce operational
dependency on any single service.

A user-supplied API key must not be embedded in the
public application bundle or committed to Git.

Serverless deployment does not imply the absence of
external infrastructure or availability assumptions.

## 11. Transaction sponsorship

A sponsor may provide ADA inputs, network fees or
collateral for an authorized transaction.

Sponsorship requires explicit authorization by the
sponsor and must not grant authority over customer
or merchant assets.

The final transaction body must be agreed before
collecting signatures.

Collateral exposure, change outputs, transaction fees
and sponsor authorization require dedicated tests.

Sponsorship is not implemented in the initial protocol.

## 12. Asset issuer and external systems

The protocol can validate asset identities and
on-chain quantities.

It cannot independently guarantee:

- Stablecoin redemption.
- Fiat reserve backing.
- Maintenance of a fiat exchange-rate peg.
- Bank payment finality.
- Card payment authorization or chargeback outcomes.
- External compliance or legal identity.

Any future integration must state its external
trust assumptions and failure modes.

## 13. Privacy

The Cardano ledger is publicly observable.

Merchant identities, payment amounts and transaction
relationships may be publicly visible.

A hash commitment is not sufficient to guarantee
the confidentiality of predictable data.

Customer personal information, invoice descriptions,
legal identities and other sensitive business records
must not be published on-chain.

## 14. Upgrade and recovery

Validator code is not silently replaced in place.

Protocol evolution requires an explicit versioned
deployment and migration mechanism.

A migration must preserve authenticated ownership,
financial balances and outstanding obligations.

Migration must be authorized under the affected
account's existing security policy.

Rollback cannot reverse transactions already finalized
on-chain.

Recovery must use explicitly authorized transitions.

Full account closure, release of its reserved ADA,
signer rotation and migration require further
specification before implementation.

## 15. Verification strategy

Financial guarantees must be mapped to testable
properties and explicit adversarial cases.

Verification includes:

- Deterministic unit tests.
- Property-based and invariant tests.
- Negative authorization tests.
- Devnet transaction execution.
- Preprod deployment validation.
- Reproducible build and deployment evidence.

Formal proofs, when provided, must clearly distinguish
an abstract model from verified implementation code.

A passing test suite does not establish the absence
of vulnerabilities.

The protocol must not hold production funds before
appropriate independent review and operational
readiness.
