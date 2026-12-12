# Merchant Settlement

Programmable, non-custodial merchant treasury and
settlement infrastructure.

## Problem

Accepting digital payments is only the beginning of
a merchant's financial operations.

Businesses must also account for incoming funds,
manage treasury balances, enforce spending policies,
settle financial obligations, distribute revenue,
and access liquidity.

Conventional payment infrastructure often delegates
these operations to centralized processors and
proprietary accounting systems, introducing
counterparty risk, fragmented financial state,
and limited independent verifiability.

## Proposed solution

Merchant Settlement is a decentralized finance
protocol designed to provide programmable business
accounts backed by on-chain assets.

The protocol aims to integrate payment acceptance,
treasury management, financial accounting, and
settlement under explicitly defined authorization
policies and accounting invariants.

Merchants retain control over their assets without
granting unilateral spending authority to the
application operator.

## Objectives

- Programmable merchant accounts and treasury vaults.
- Verifiable payment and purchase intents.
- Asset-backed financial credits.
- Stablecoin settlement.
- Policy-based spending authorization.
- Bounded protocol fees.
- Programmable revenue distribution.
- Integration with decentralized liquidity.
- Sponsored transactions.
- Controlled protocol evolution and migration.

## Design principles

- Financial correctness before feature complexity.
- Explicit accounting invariants.
- Least-privilege authorization.
- Non-custodial asset management.
- Deterministic transaction validation.
- Serverless application architecture.
- Reproducible development and deployment.
- Test-driven development.
- Explicit trust assumptions and limitations.

## Why Cardano?

Cardano's extended UTxO model enables financial
operations to be expressed as explicit transactions
over independently verifiable assets and state.

The protocol uses Aiken validators to enforce
financial constraints and MeshJS to construct
transactions off-chain.

Reusable authorization and configuration primitives
are provided by ContractsLibrary where their
specifications satisfy the protocol's requirements.

## Architecture

The application is designed to operate without
a proprietary backend or centralized database.

Transaction construction takes place client-side.
Users authorize transactions through their wallets.
The blockchain is the authoritative financial state.

External providers supply chain data and transaction
submission capabilities but must not hold unilateral
authority over merchant funds.

## Repository

- `on-chain/`: Aiken validators and on-chain logic.
- `off-chain/`: Transaction construction and submission.
- `blueprint/`: CIP-57 compiled contract interface.
- `devnet/`: Local ledger integration tests.
- `spec/`: Human-readable protocol specifications.

## Economic model

A potential revenue model is a transparent,
bounded fee on successfully settled transactions.

The fee policy must be explicitly authorized,
independently verifiable, and compatible with
the protocol's accounting guarantees.

No speculative governance token is required.

## Development

The engineering baseline is verified locally. Merchant protocol
implementation is in progress; see the engineering handoff.

The following commands originate from the
generated scaffold:

    just build
    just test
    just test-integration

Toolchain configuration and reproducible setup
instructions will be documented as they are verified.

## Development status

The financial core has completed its first real Cardano
ledger integration on a local Yaci devnet.

Implemented and ledger-tested capabilities include merchant accounts,
payment issuance, customer funding, exact settlement, authorized treasury
withdrawals and permissionless refunds after expiration.

The implementation includes Aiken tests, property-based testing,
mutation testing, cross-language ABI vectors and an abstract
machine-checked financial model in Lean 4.

See [ledger evidence](evidence/verification/merchant-devnet.json).

Preprod deployment, the public frontend and live private social
authentication remain separate acceptance targets.

ContractsLibrary is currently pre-release
and unaudited.

This project is not intended for production funds.

## Provenance

The initial project was generated using
cardano-init v0.6.1 with Aiken, MeshJS,
ContractsLibrary, and Yaci DevKit.

The generated gift-card example is upstream
reference code, not original protocol functionality.

## Contributors

- Andres Chanchi

## Protocol specifications

- [Financial domain](spec/domain.md)
- [Trust model](spec/trust-model.md)
- [Specification index](spec/README.md)

These documents define the intended protocol behavior.
Implemented guarantees are tracked through the
corresponding tests and deployment evidence.

## Concurrent settlement and private authentication

Merchant identity is separate from independent treasury UTxOs. The target
release includes private social authentication, programmable authorization
and sponsored transactions, while retaining conventional wallet access.
See [financial invariants](spec/invariants.md) and
[account abstraction](spec/account-abstraction.md). These are specifications,
not claims of deployed functionality.

## Engineering continuity

See [engineering handoff](docs/engineering/README.md) for the verified
checkpoint, reproduction commands and next implementation steps.

## Preprod application

Run `mise exec -- just frontend` from the repository root. Open
http://127.0.0.1:5173 in a clean browser profile. Use a Preprod CIP-30 wallet
with separate ADA collateral, and test funds only. In Developers select an
external Preprod provider. See [environment template](off-chain/frontend/.env.example)
and [local actors](off-chain/scripts/role-demo/README.md). The wallet flow
and the three managed actors use separate journals. Reconcile uncertain
transactions before continuing. Never enter wallet words in this application.

Loopback defaults to public Koios. The local actor funding shortcut needs
the local Demeter option. Public static hosts must use an accessible
CORS-enabled provider. [Provider constraints](spec/preprod.md).
