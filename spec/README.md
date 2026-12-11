# Protocol specification

This directory defines the intended financial behavior,
authorization rules and security properties of the
protocol.

Specifications are written before implementation.

If implementation and specification disagree, the
discrepancy must be explicitly reviewed.

## Documents

| Document | Purpose | Status |
|---|---|---|
| [Financial domain](domain.md) | Actors, assets, accounts, credits, settlement and accounting | Proposed |
| [Trust model](trust-model.md) | Security boundaries, authority and external assumptions | Proposed |
| [Invariants](invariants.md) | Financial safety and operational properties | Proposed |
| [Account abstraction](account-abstraction.md) | OpenID, JWK oracle, sessions and sponsorship | Proposed |
| [Gift-card reference](giftcard.md) | Original generated example | Upstream reference |

## Specification conventions

Feature specifications should describe:

- Actors and authorized operations.
- Assets and state identities.
- State transitions.
- Validator parameters, datums and redeemers.
- Transaction inputs, outputs and minting constraints.
- Financial and security invariants.
- Adversarial cases.
- Implementation and test traceability.

Specifications must distinguish intended behavior
from implemented and verified behavior.

The gift-card reference will be removed when the
generated example has been replaced.

## Verification

Human-readable specifications belong in this
directory.

Machine-checked formal models belong in a separate
formal-methods component when introduced.

Tests must establish traceability to the relevant
financial or security properties.

## Merchant implementation

- [Root authorization](merchant-authorization.md)

- [Merchant account anchor](merchant-account.md)
- [Independent treasury](treasury.md)
- [Payment intent lifecycle](payment-intent.md)

- [Off-chain merchant ABI and ledger integration](off-chain-abi.md)
