# Merchant Settlement

Programmable, non-custodial merchant treasury and
settlement infrastructure.

## Try it on Cardano Preprod

Use only disposable accounts and test assets. Start with the [release runbook](docs/PREPROD.md).
Google unlocks a browser signer. Eternl remains an independent option.
Select a demo buyer for automatic payment of the approved invoice, or share
the invoice with a real customer. Settlement credits the merchant treasury.
Withdrawal spends that lot in a separate transaction.

| Funding path | What pays | Recipient |
| --- | --- | --- |
| Sapphire Testnet | One dedicated 100.3 tADA output on Preprod | 95 + 5 tADA, can start empty |
| Community V2 | 25 tADA from the marked reserve | 19 + 5 tADA, execution requires funded inputs |
| Legacy V1 | 13 tADA from its own reserve | 7 + 5 tADA |

The [Sapphire deployment](tools/sapphire/README.md) has passed a runtime and
signature check. The [first 100 tADA payout](docs/PREPROD.md#verified-payout)
spent one donor output and supplied the input for the recipient's next mint.
The current faucet remains open. A separate test contract exercises one
reservation per enrolled key. Availability depends on fresh donations. The [Irys publisher](tools/irys-publisher/README.md)
packages the static frontend. See [remaining release checks](docs/ROADMAP.md).

## Application

![Merchant Settlement home, local Preprod preview](docs/media/hero.webp)

![Treasury and funding, local Preprod preview](docs/media/treasury.webp)

These screenshots show the maintainer’s local interface, not independent proof of chain inclusion or public hosting.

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

The December 13 release candidate extends the previously ledger-tested merchant core. See [release and verification](docs/RELEASE.md) for the exact test boundaries and clean-clone instructions.

The following commands originate from the
generated scaffold:

    just build
    just test
    just test-integration

Install the pinned tools with `mise install`, then use `mise exec -- just build` and `mise exec -- just test`. See the [release runbook](docs/RELEASE.md) for Yaci runtime setup and mandatory E2E checks.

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

The reference Preprod merchant lifecycle and a Sapphire-sponsored payout are documented below and in [Preprod operations](docs/PREPROD.md). Public hosting, live OAuth acceptance and on-chain private authentication are separate gates.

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

Select Collect a payment to manage invoices or Pay an invoice to inspect a store link. Test receipts and practice live in the judge tools. A relayer submits transactions. The treasury holds proceeds under script rules. Read [account modes and Google consent](off-chain/frontend/ACCESS.md) before funding an account. The [community reserve](spec/community.md) has V1 and V2 variants. V2 is pinned to the seed in [Preprod operations](docs/PREPROD.md). The optional HTTP executor is independent; the separate Sapphire test faucet can sponsor an empty account without it.

Run `mise exec -- just frontend` from the repository root. Open
http://localhost:5173 in a clean browser profile. Use a Preprod CIP-30 wallet
with separate ADA collateral, and test funds only. In Developers select an
external Preprod provider. See [environment template](off-chain/frontend/.env.example)
and [local actors](off-chain/scripts/role-demo/README.md). The wallet flow
and the three managed actors use separate journals. Reconcile uncertain
transactions before continuing. Never enter wallet words in this application.

Loopback defaults to public Koios. The local actor funding shortcut needs
the local Demeter option. Public static hosts must use an accessible
CORS-enabled provider. [Provider constraints](spec/preprod.md).

## Reproducible Preprod deployment

Single MS-TEST example. Quantities are integer test units. The generated gift card is a separate scaffold.

| Component | Policy or script hash | Script address |
|---|---|---|
| ContractsLibrary Settings | `79a27b3a483c70b4d816f9ed1fcbe7a7fb5be1c0ea4bd4a16e06bada` | `addr_test1wpu6y7e6fq78pdxczmu7687tu7nlkklpcr4yh49pdcrt4ks5tt75w` |
| Merchant | `f44b778f0d4bbf772dd8273d9801d1c8a20f1f62147f4a1143b2f67c` | `addr_test1wr6ykau0p49m7aedmqnnmxqp68y2yrclvg287js3gwe0vlqln7zq8` |
| Payment | `9dc2c4ecfe825daaed9546b50bf2e5c8bd0ce181a9ddd6646ea2d076` | `addr_test1wzwu938vl6p9m2hdj4rt2zljuhyt6r8psx5am4nyd63dqashlndem` |
| Treasury | `3062c48baaab1955dad34ed771315973adf0906435ab54325ced8554` | `addr_test1wqcx93yt4243j4w66d8dwuf3t9e6muysvs66k4pjtnkc24quykp2e` |

Test asset unit: `54fb98cb4bd0c05eb8eabf130ac9fe5ad52c3af1f027218974cb9d9f4d532d54455354`.

| Step | Transaction | Network fee (lovelace) |
|---|---|---:|
| settings | [bad2edd16a2186cd0281a8b350f3ef2c2784e0901379c1258751d0cf6b27476a](https://preprod.cardanoscan.io/transaction/bad2edd16a2186cd0281a8b350f3ef2c2784e0901379c1258751d0cf6b27476a) | 311689 |
| merchant | [06e921aa8faa566a24234a89a75e0c1784cb7488e36fffc653da6b10add9fe11](https://preprod.cardanoscan.io/transaction/06e921aa8faa566a24234a89a75e0c1784cb7488e36fffc653da6b10add9fe11) | 338464 |
| issue | [ae73842db3c5ceea0ff33b936dc0add942089c5d6c15156170ba067cc5bffbc0](https://preprod.cardanoscan.io/transaction/ae73842db3c5ceea0ff33b936dc0add942089c5d6c15156170ba067cc5bffbc0) | 589820 |
| fund | [a3c71f3801334f6457f2eb907964642282a8d61bf23ad20abf4f273341443cc5](https://preprod.cardanoscan.io/transaction/a3c71f3801334f6457f2eb907964642282a8d61bf23ad20abf4f273341443cc5) | 582317 |
| settle | [4e6e63e049c7ec9be09d8e1eac30b7a4df53b701025a8aae1c5a8ba3b060b49b](https://preprod.cardanoscan.io/transaction/4e6e63e049c7ec9be09d8e1eac30b7a4df53b701025a8aae1c5a8ba3b060b49b) | 623886 |
| withdraw | [af1a87f3b4f0f42911b1f8326060c2e3f9840fba179255370078379cc9d91650](https://preprod.cardanoscan.io/transaction/af1a87f3b4f0f42911b1f8326060c2e3f9840fba179255370078379cc9d91650) | 364760 |

Run `mise exec -- just verify-preprod` for a fresh read. The four checkout operations moved 10,000 units, with 100 to the fee key and 9,900 withdrawn after settlement. The reserve of 6 tADA returned separately. Network fees exclude asset creation and other wallet preparation. The fee recipient and withdrawal key coincide in this example. The provider remains a trust assumption.

### Two-device checkout

1. Issue a payment in the merchant workspace. Copy the link.
2. On a separate browser profile open the link, confirm the merchant and
   provider, and recover the live invoice. Verify the asset policy, name,
   quantity and expiration. Pay using the funded customer wallet.
3. Refresh the invoice on the first device. Settle before expiry or refund
   a funded payment after expiry. Withdraw the lot using the merchant key.
   Key rotation and multiple concurrent lots require the protocol API.

[Release and verification](docs/RELEASE.md) · [Acceptance and roadmap](docs/ROADMAP.md)

## Optional HTTP executor for community pools

An optional, independently operated Preprod executor can process grants from
the pinned community pool without manual recipient links. See the
[operator runbook](off-chain/scripts/sponsor/README.md). This is a release
candidate until actual ledger receipts and the new test gates are recorded.


**Permissionless execution checkpoint.** The pool has no key or administrator. Any
funded participant can execute a grant, with or without the optional HTTP adapter.
The adapter uses an existing dedicated testnet signer supplied via stdin, never
creates or stores a wallet, and keeps only a local public-reference journal.
The ledger quota is read across independent executors; the exact consumed state
must match the requested slot. Only this optional HTTP adapter needs an operator URL. Sapphire grants use a separate funding source and RPC.

## Preprod treasury experiment

Open **DeFi · Preprod** from your account for fully funded credits, a native two-way MS-TEST market, individual liquidity positions and percentage distributions. See the [rules and walkthrough](spec/finance.md). The finance emulator and browser fixture cover these paths. Public transaction evidence for every finance operation is not yet recorded.

The home screen offers a wallet-free swap simulation in English, Spanish, Portuguese and Russian. The treasury also supports fixed-term test loans and a read-only Minswap V2 market preview. Select the partner option on a settled invoice to divide the proceeds in one approved withdrawal.

### Additional compiled Preprod script identities

The following identities are derived from the release blueprint, not a claim that every script has a confirmed Preprod output. The V2 seed is documented in the [Preprod runbook](docs/PREPROD.md). Independently check live or historical use before claiming deployment.

| Component | Script hash / policy | Preprod address |
|---|---|---|
| Community V2 | `c085bb8c0e89614e3cd708ccce08df04b80f1a9a43539fd29cd64be9` | `addr_test1wrqgtwuvp6ykzn3u6uyvensgmuztsrc6nfp4887jnntyh6ghmurk3` |
| Finance | `1ed5caed7523058ebc2a985e242dfbf8b349712e10a815ae2a52952f` | `addr_test1wq0dtjhdw53str4u92v9ufpdl0utxjt39cg2s9dw9fff2tc75n74c` |
| Advance (legacy) | `6d88c1f611ed3cbe6afdfeda4a7583d3734b9f070d11bdd9444b3b7b` | `addr_test1wpkc3s0kz8kne0n2lhld5jn4s0fhxjulqux3r0weg39nk7chq9c5f` |
| Advance (base address) | `f7fdf07900928c6e4757f0bd4f1e00359f6016056b92505192ef11b8` | `addr_test1wrmlmureqzfgcmj82lct6nc7qq6e7cqkq44ey5z3jth3rwqc0duxy` |

## Release automation

[CI workflow](.github/workflows/ci.yml) · [Manual Irys CD](tools/irys-publisher/README.md) · [Release evidence](docs/RELEASE.md). The hosted URL is pending independent gateway and live browser verification.
