# Merchant Settlement

**A note for the judges.** I submitted late while trying to give you a live, fully static demo. The [complete deadline tree](https://github.com/AndresChanchi/merchant-settlement/tree/a0c7cec1cfec86b276f5835b082666ad8496cd08) preserves the financial implementation. Hosting was optional. The last Irys build served all 58 verified assets and Google sign-in worked. The browser could not read the sponsor’s live Cardano Preprod outputs anonymously, so a new user could not reliably claim the first 100 tADA.

**Developer feedback.** In my own work with QoreChain, Arbitrum, other Ethereum L2s and Solana, I had an easier time finding browser access. For this project the missing piece was a public Cardano Preprod service we could verify from an isolated browser origin for reads, evaluation, submission and confirmation without visitor credentials. Our evidence points to that access gap. It does not implicate eUTxO, signing, Irys storage or the frontend architecture in the final failure. A documented, stable browser profile with test endpoints, explicit origin policies and published quotas would make a substantial difference to builders.

**Hosting decision.** This Preprod demo targets [Vercel with a same-origin Demeter function](docs/VERCEL.md). ICP was a pragmatic workaround for the infrastructure gap. We chose to avoid a permanent dependency on it. Mainnet [cycles and outbound HTTPS requests have real costs](https://docs.internetcomputer.org/references/cycle-costs/), and [free development environments have limits](https://docs.internetcomputer.org/developer-tools/). The [investigation and decision record](docs/CONNECTIVITY.md) distinguishes deployed evidence from experiments.

[![Cardano release checks](https://github.com/AndresChanchi/merchant-settlement/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AndresChanchi/merchant-settlement/actions/workflows/ci.yml)

[Try on Preprod](#try-it-on-cardano-preprod) · [On-chain evidence](#reproducible-preprod-deployment) · [Reproduce & test](docs/RELEASE.md) · [Architecture & specifications](spec/README.md) · [Release scope](docs/SCOPE.md)

Programmable, non-custodial merchant treasury and
settlement infrastructure.

## Hackathon submission provenance

[Browse the full deadline snapshot at a0c7cec](https://github.com/AndresChanchi/merchant-settlement/tree/a0c7cec1cfec86b276f5835b082666ad8496cd08).
The commit was recorded locally on December 13, 2026, at 12:55:33 COT,
before the 13:00 deadline. This timestamp does not prove when the commit reached GitHub.

Submission was delayed while experimenting with decentralized
frontend distribution on Irys Devnet. Although a live URL was
optional, I wanted to provide judges with direct access to
the application without relying on conventional hosting.

Subsequent packaging, deployment and CI corrections are
separate from the deadline implementation.

Judges can reproduce the original implementation by checking
out the exact snapshot and following the
[release runbook](docs/RELEASE.md).

[Compare subsequent changes](https://github.com/AndresChanchi/merchant-settlement/compare/a0c7cec1cfec86b276f5835b082666ad8496cd08...main).

## Try it on Cardano Preprod

Use the [Vercel deployment and acceptance guide](docs/VERCEL.md) or the [local instructions](#preprod-application). A verified public Vercel URL has not been recorded.

[Archived Irys Devnet build · connectivity experiment](https://z2u6z42fvqz3p3odb7yon5glhuowpszttlhucirtuhffj4jxb4ma.devnet-1.datasprite-cdn.com/EujGbD3JLAthUZshMTRPWzxjEYTNH16ytsVpq9PcKWQF/)

Create an invoice, share its link and split the proceeds when you withdraw.
Explore backed vouchers, swaps and secured advances in the treasury.
Use disposable Cardano Preprod accounts and test assets only.

**Hosted build ec805da** · The [gateway report](evidence/verification/irys-ec805da.json)
covers all 58 assets. The maintainer completed Google sign-in. The hosted grant check failed
when Chromium blocked an anonymous Koios read under CORS. The static hosting experiment ended there. This archived build predates the recovery export and token controls.
[Wallet and ledger access](docs/WALLET-ACCESS.md) explains which operations can run without an app provider and how to reproduce the isolated browser checks.

[Read the engineering journey](docs/IRYS.md) from Lit and Oasis Sapphire
to the Irys incident and the limits of the zero-knowledge experiment.
[Original deadline publication](evidence/verification/irys-publication.json)

Start with the [release runbook](docs/PREPROD.md).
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
reservation per enrolled key. Availability depends on fresh donations. See [release scope and evidence](docs/SCOPE.md).

## Application

![Merchant Settlement home, local Preprod preview](docs/media/hero.webp)

![Treasury and funding, local Preprod preview](docs/media/treasury.webp)

These screenshots show the maintainer’s local interface, not independent proof of chain inclusion or public hosting.

## Protocol overview

Merchant Settlement combines checkout, exact settlement, merchant treasury and test DeFi operations with browser signing and on-chain settlement. Vercel forwards ledger requests and introduces an availability and data dependency. See the [full design and economic model](docs/DESIGN.md).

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

Merchant identity is separate from independent treasury UTxOs. The original design explored private social authentication, programmable authorization
and sponsored transactions, while retaining conventional wallet access.
See [financial invariants](spec/invariants.md) and
[account abstraction](spec/account-abstraction.md). These are specifications,
not claims of deployed functionality.

## Engineering continuity

See [engineering handoff](docs/engineering/README.md) for the verified
checkpoint, reproduction commands and historical design decisions.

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

[Release and verification](docs/RELEASE.md) · [Closed scope](docs/SCOPE.md)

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

Open **DeFi · Preprod** from your account for fully funded credits, a native two-way MS-TEST market, individual liquidity positions and percentage distributions. See the [rules and walkthrough](spec/finance.md). The finance emulator and browser fixture cover these paths. Public transaction evidence for every finance operation is not yet recorded. See [public verification and sample accounts](docs/VERIFICATION.md).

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

[GitHub Actions](.github/workflows/ci.yml) checks the repository. The [Vercel Git integration](docs/VERCEL.md) builds from the repository root. [Release evidence](docs/VERIFICATION.md) records which revisions actually passed. The [Irys publisher](tools/irys-publisher/README.md) is retained for historical reproduction.
