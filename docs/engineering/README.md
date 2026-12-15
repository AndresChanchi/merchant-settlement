# Engineering handoff

> Historical experiment. These instructions are outside the hosted release. [Hosting](../../docs/VERCEL.md) · [Decision record](../../docs/CONNECTIVITY.md)

[Hosted build, browser limitations and release history](../IRYS.md)

This is the project continuation entry point. Read it with `AGENTS.md`,
`spec/README.md`, the relevant feature specification, the current source and
Git history. The repository, not an earlier conversation or this checkpoint,
is authoritative. This page records the last observed checkpoint; verify HEAD
and working-tree status before changing anything.

## 2026-12-13 · Release checkpoint

The implementation checkpoint is `3f3c479dffdb6e966176d0e103f0641e5a8d3d9a`. See [release and verification](../RELEASE.md) for the exact test scope, current operations and CI/manual CD. Earlier entries are historical, not current acceptance claims. The hosted release must be verified separately.

## 2026-12-13 · Preprod onboarding

Start with [funding and release checks](../PREPROD.md). The signed source
checkpoint for the deployed sponsor is `c9f324ae59c465e8ac0c98b08fd73e5bb197cd92`.
Entries below describe earlier milestones. Verify current availability live.

## 2026-12-12 · Registry and sponsorship evidence

Baseline 91ec03a added the independent grant executor. See the
[registry runbook](../../off-chain/scripts/registry/README.md) and
[pool runbook](../../off-chain/scripts/sponsor/README.md). Keep build,
emulator, Yaci and actual Preprod results separate. Record observed script
addresses, policies and transaction hashes only after checking inclusion.
Prior merchant receipts do not demonstrate these deployments.

The public checkout has two user journeys, selling and paying. Relayers are
infrastructure. A funded participant can run one or execute manually.
A receipt from a relay now triggers a provider lookup for both unspent
outputs, 7 and 5 tADA at the current address. A spent or unindexed output
prevents this availability message. Check the transaction before retrying.
The two-grant cap applies to a payment credential, not a unique human.
The UI does not establish the provenance of a grant from its amount alone.

## 2026-12-12 · Autonomous sponsorship candidate

Read `spec/community.md` and `off-chain/scripts/sponsor/README.md`. The new
relay is optional and cannot sign arbitrary requests. It uses the same pool
validator and Mesh constructor. The UI pins the pool and calls the relay
after the user asks for funds; previous Drive accounts remain recoverable.
The previous owner reported 48/48 Vitest tests on `d0bb883`, including both
mandatory Yaci integrations, and successful browser checks. That is the
baseline, not evidence of the new adapter running on Preprod. Record exact
new SHA, fresh aggregate tests and actual grant receipts only after execution.
Next gates: real funded relay, first and second grant, third denial, provider
outage/restart recovery and resource measurements. Keep zkLogin, distributed
relay discovery, true Sybil resistance and Irys publication as separate gates.

## 2026-12-12 · Community fund and checkout

Read [account modes](../../off-chain/frontend/ACCESS.md) and [reserve rules](../../spec/community.md) first. This checkpoint supersedes earlier instructions for prepaid codes, mandatory passkeys and local operator funding. Legacy test helpers remain for regression tests. The live checkout uses the existing Merchant Settlement builders. Practice and historical receipts are separate judge tools. Sellers set up invoices and withdraw proceeds. Buyers inspect payment references and fund invoices. Relaying is a permissionless transaction function. The treasury is contract state.

- Start with git status, git log and the signed HEAD tree. Avoid overwriting unrelated work. The external merchant_pool.py tool applies two signed conventional commits on main and never pushes. The external tool is optional for a checkout that already contains these changes.
- Run just build and just test from the root for full verification with Yaci. For browser regressions build with fixture credentials defined by scripts/role-demo/browser.py and run browser-test through the tool. The Google, Drive and ledger responses in this test are fixtures.
- The independent lab command uses temporary files, locked npm packages and two bundled Aiken source archives. The proof fixture authenticates knowledge of a secret and binds a signer and deadline. It does not prove Google JWT validity, issuer, audience or membership in an authenticated JWK snapshot. Two session witnesses spend at one Plutus address in an emulator. Google UI keys still control enterprise addresses.
- On Preprod use a funded wallet with collateral. Open Support the test fund, create the reserve, inspect outputs, sign and confirm inclusion. Copy the fund link. Use VITE_COMMUNITY_POOL with its pool query value to pin the seed at build time. Without a pin, URL selection precedes local selection. Treat links as untrusted. The user can copy a grant request under Get test funds. A funded executor opens the link and reviews it under the fund menu. Verify recipient, reserve and fee before signing. An empty user does not pay. Links pointing to localhost require another browser with the same local site available.
- No deployment, live OAuth success, real pool receipts or new Yaci run is implied by unit tests. Next verify the release tree on Yaci and a minimal Preprod pool, measure execution costs at the quota boundary, and verify real browser login from an unlisted account. Before public release address OAuth exposure, concurrency, relay discovery, identity abuse and ledger CORS. Preserve prior Google Drive accounts. Never derive spend keys from public subjects or emails.
- Future work includes a JWT proof bound to the pinned JWK deployment, nonce, audience, session and spending scope. Keep Irys publication and optional ROFL hosting separate from the core. No provider or always-on signer is required to validate historical receipts.

## Resume procedure

Repository: https://github.com/AndresChanchi/merchant-settlement

```sh
git status --short
git log -12 --oneline
git rev-parse HEAD
git ls-files
```

Use the GitHub connector if available. Otherwise use GitHub's raw content
endpoint or a read-only clone (pin the actual commit SHA for consistency):

- https://raw.githubusercontent.com/AndresChanchi/merchant-settlement/main/docs/engineering/README.md
- https://raw.githubusercontent.com/AndresChanchi/merchant-settlement/main/AGENTS.md
- https://raw.githubusercontent.com/AndresChanchi/merchant-settlement/main/spec/README.md
- https://api.github.com/repos/AndresChanchi/merchant-settlement/commits/main
- https://api.github.com/repos/AndresChanchi/merchant-settlement/git/trees/main?recursive=1

Never infer unpublished local changes from the remote. If an owner reports a
new SHA, verify it or request `git status`/`git diff` only when necessary. Do not
reset, force-push, rebase published history, overwrite user changes or claim
execution not observed. If network/DNS fails, use another supported read-only
route; never disable TLS. Do not expose keys or private witness material.

## Product and engineering decisions

Cardano-native B2B PayFi + DeFi infrastructure: merchant accounts, concurrent
native-asset treasury lots, authenticated checkout intents, segregated prepaid
credits, settlement/refunds, bounded fees, threshold authorization, revenue
allocation, liquidity, sponsorship and explicit versioned migration. Private
social login and account abstraction are target capabilities, not prerequisites
for conventional wallet use. No proprietary financial backend/database. No
unsecured credit, speculative token or fictitious fiat confirmation. Use real
ledger assets and distinguish test assets from redeemable stablecoins.

Lamport-inspired abstract state, preconditions, authorization, transition,
frame conditions, postconditions, safety and conditional liveness. eUTxO:
independent treasury lots; authenticated singleton account anchor; one-shot
intent marker; read-only shared reference inputs. No global writable balance.
Idempotency is per logical operation and exact UTxO; reconcile unknown outcomes,
rollbacks and stale state before rebuilding. Ledger guarantees do not replace
application-level output allocation or double-satisfaction checks.

Cardano is mandatory. Use Aiken/Plutus V3, MeshJS, CIP-57 as interface seam,
ContractsLibrary primitives when compatible, CIP-30 conventional wallets,
provider abstraction and a static client. Domain-oriented modules, exact Int
and bigint, decimal-string JSON, bounded input sizes. Do not introduce a
centralized backend or unnecessary dependencies. Never give operators implicit
spending rights. Preserve valid exits during pause. Measure script CPU/memory,
transaction size, fees and minimum ADA rather than claiming cost from unit tests.

## Verified checkpoint (2026-12-11)

Owner-provided terminal evidence: `4a8ad16` (signed locally),
`test(verification): detect financial and cryptographic regressions`.
Remote publication must be checked independently. Preceding commits include:

- `c22aa28` original cardano-init 0.6.1 scaffold; `a4287e8` problem definition.
- `5f406d2` pinned toolchain; `b5b5977` mandatory devnet integration.
- `acb2786` financial domain and trust assumptions; `aec0f2b` concurrent model.
- `4274877` exact arithmetic; formatting-only scaffold commit (see git log).
- `e9d99a5` OpenID attestations; `f37f017` Aiken snapshot verification.
- Adversarial snapshot tests (see git log); `4a8ad16` mutation gate and report.

At that checkpoint: 38 Aiken scenarios (34 unit + 4 properties), 1,000
iterations per property; eight selected mutants killed, none survived;
21 off-chain unit tests and six local oracle tests passed in earlier runs.
See `evidence/verification/accounting-identity-mutations.json`. The original
Yaci gift-card E2E passed twice with an intervening transient faucet failure;
it is scaffold evidence only, not a merchant protocol integration test.
No genuine zkLogin, Lit live execution, JWK registry validator, merchant
validator, production frontend or Preprod deployment was demonstrated at
this checkpoint. Check later commits and actual evidence for updates.


## Merchant ledger checkpoint (2026-12-11)

Source commit: `904e93282e8f05263fbc8c91a85e2efaca010455`.

- Aiken: 150 scenarios, 7,143 checks, zero errors or warnings.
- TypeScript: 36 unit tests passed.
- Oracle: six local tests passed.
- Mutation testing: eight selected mutants killed.
- Lean 4.36.0: 15 abstract mathematical theorems.
- Merchant E2E: ten confirmed transactions, PASS.
- Observed isolated E2E duration: 272.90 seconds.

Evidence: `evidence/verification/merchant-devnet.json`.

Three independent wallets demonstrated merchant account creation,
customer funding, permissionless settlement, authorized treasury
withdrawal and permissionless refund after expiration.

The CBOR normalization regression was reproduced with three failing
tests and corrected with all six script identity tests passing.
Devnet test files execute sequentially to avoid faucet contention.

Remaining acceptance gates:

- Full mandatory aggregate test on an ephemeral devnet.
- Public Preprod deployment and transaction evidence.
- Static frontend with conventional wallet authorization.
- Independent ledger tests for rotation, consolidation and cancellation.
- Live Lit, authenticated JWK registry and corrected zkLogin.
- Formal Aiken/UPLC refinement beyond the abstract Lean model.

Do not claim production readiness or stablecoin backing for test assets.

## Reproducible toolchain

Use `mise.toml`, `on-chain/aiken.lock` and `off-chain/bun.lock`. Versions at
checkpoint: Aiken 1.1.24, stdlib v4.0.0, ContractsLibrary Aiken v0.1.0,
MeshJS 2.0.1, ContractsLibrary MeshJS 0.2.0, fuzz v3.0.0, Bun 1.4.5,
Node 26.14.0, just 1.59.0, Yaci DevKit 0.12.0. Node must be native Node,
not a Bun alias. Python 3, Git, jq, curl and Linux/WSL2 available locally.
Use `mise exec --` to select pinned tools. The repo-local Bun release-age
exceptions are intentional; do not change the global security policy.

```sh
mise exec -- just build
mise exec -- just test-on-chain
mise exec -- just test-off-chain
mise exec -- just test-oracle
(cd on-chain && mise exec -- aiken check --deny --seed 3182733106 --max-success=1000)
mise exec -- just test-mutations
mise exec -- just test
```

The last command includes mandatory real Yaci integration; do not make it
optional. Fast checks during TDD are not release acceptance. Aiken's `-m`
filter can select zero scenarios and exit successfully; prefer full tests,
`--deny` and JSON reports with explicit scenario counts. The `via` grammar
in v1.1.24 does not accept arbitrary arithmetic; calculate bounds in ordinary
fuzzer helper functions. `aiken fmt` formats the whole project; review diffs.

Yaci runtime binaries are outside the repo. Cardano Node 11.0.1, Yano
0.1.0-pre17, Yaci Store 2.0.7 N2C/All and Ogmios 7.0.0 were installed. Aiken
uses `${XDG_CACHE_HOME:-$HOME/.cache}/aiken/packages/owner-repo-tag.zip`.
WSL2 intermittently failed GitHub DNS; `curl -4` with verified current host
addresses via `--resolve` and normal TLS solved archive downloads. Do not
hardcode transient IPs in project files. Inspect initial devnet logs rather
than repeated `Cluster not found` messages. Local faucet HTTP 500 is not the
public Preprod faucet rate limit. E2E duration is dominated by Settings
proposal windows. Use bounded reconciliation/retry only for transient
infrastructure errors, never to conceal validator rejection. Never commit
runtime logs or generated wallet keys.

## Identity / Lit boundary

`tools/openid-oracle` produces bounded, canonical, SHA-256/secp256k1 signed
Google JWKS snapshots; `on-chain/lib/identity/jwk_snapshot.ak` verifies
encoding/signature/freshness as pure functions. Fixed vector and selected
mutations are verified. The registry UTxO, oracle key authorization and live
Lit action remain separate acceptance targets. Do not treat bootstrap
self-consistency as trusted oracle identity. Use an operator-funded scoped
Lit v3 Chipotle action/trigger; no end-user Lit BYOK or Base wallet. Pin the
action identity and independently authorize the public key. A publisher can
be untrusted; a signed snapshot is not independent proof of Google's HTTPS
response. Full automation requires funding and submitting Cardano updates.

Reference: https://github.com/eryxcoop/zklogin-aiken/tree/315893c64eb782634906992d47191489eb0f01c8
Static review found missing apparent bindings between RSA key and trusted
JWKS, parsed payload and signed bytes, extracted nonce and derived nonce,
and complete issuer/audience/JWT expiry validation. These are review findings,
not a completed audit or exploit demonstration. Do not reuse its proof as
financial authorization until the constraints and adversarial tests are
verified. Changing circuit public inputs/constraints requires new proving
and verification artifacts. Keep JWTs, salts and personal identifiers private.
Conventional root keys and recovery remain independent of Google/Lit. Use
https://github.com/LIT-Protocol/chipotle and https://developer.litprotocol.com/
for current API/runtime evidence; never assume a prover fits a TEE.

## Work order and acceptance

1. Merchant root authorization and persistent account marker mint/rotate,
   using ContractsLibrary `members_signed`. Authenticate actual inputs,
   outputs, markers and inline datum; both old and new thresholds rotate.
2. Independent treasury lots: authorized withdrawals, bounded consolidation,
   exact value/ADA allocation, merchant isolation and double-satisfaction tests.
3. Payment issue/fund/settle/refund/cancel. Settings snapshots, exact escrow,
   marker burn, time bounds and pause-safe exits. Use the accounting helper.
4. MeshJS API, CIP-57 bindings, ledger reconciliation, real devnet transactions
   and Preprod smoke; replace gift-card example when real coverage replaces it.
5. Delegation, sponsorship, revenue allocation, DEX adapter, migration, JWK
   registry, corrected zkLogin and Lit integration. Deliver working evidence,
   not feature labels. Keep independent capabilities from blocking core.
6. Static frontend, documented one-command launch, configurable provider,
   Preprod addresses/policy IDs and transactions, deployment manifests,
   economic model, runbooks and final `just build` / `just test`.

Every increment: specification -> RED with actual assertion failure -> GREEN
-> refactor -> boundary/adversarial/property tests -> mutation where useful
-> resource measurements -> signed conventional commit. Keep RED local unless
explicitly recording a test-only branch; do not break the public main branch.
Do not claim RED was observed for the original accounting phase; it was not.
Do not claim mainnet readiness before independent review and operational gates.
Update this handoff with current SHA, commands, evidence and next step at each
meaningful checkpoint. Avoid replacing historical evidence with fabricated logs.

## Preprod release candidate

Start with [closed release scope](../SCOPE.md). The public reference
records are pinned in `off-chain/src/merchant/receipt.json`. Rebuild the
blueprint before verifying. The checkout, wallet, managed actors and
historical replay have distinct trust boundaries. Local private configuration
and actor journals are intentionally absent from a fresh checkout. A green
unit suite is insufficient for release. Keep the identity registry on a
separate branch until its own public deployment evidence exists.


**Permissionless execution checkpoint.** The pool has no key or administrator. Any
funded participant can execute a grant, with or without the optional HTTP adapter.
The adapter uses an existing dedicated testnet signer supplied via stdin, never
creates or stores a wallet, and keeps only a local public-reference journal.
The ledger quota is read across independent executors; the exact consumed state
must match the requested slot. Public HTTPS endpoint configuration is still needed
for automatic execution from a static public site; no discovery registry exists.

## 2026-12-12 · Account continuity and funded checkout

Baseline a5c9df3. Local Yaci results supplied by the maintainer show 50/50,
including two registry publications. These are devnet results. The browser
suite intercepts OAuth and the grant service. Record Preprod evidence separately.

Use localhost:5173 consistently. The Google device account restores a pointer
to the existing non-exportable key in IndexedDB for the remaining Google session
(up to 15 minutes). Local storage contains an account reference, client,
address and expiry, never a bearer token or signing key. This is a convenience
on a trusted origin, not an authentication boundary against local code. The
legacy Drive flow requires sign-in again. Never clear site data on a funded
device account without a recovery plan. The Google account is still device-bound.

Use a Preprod-only DEMETER_API_KEY in the shell for the local preview when
Koios is unavailable. The loopback proxy uses the same port hostname as the
executor. Never publish the key in VITE variables. For static builds provide
a public compatible endpoint or verify Koios CORS from the deployed origin.
A successful provider read does not demonstrate transaction submission.

Define SPONSOR_POOL as the consumed seed txHash.index. Verify the marked
reserve before funding. The displayed total includes the 10 tADA floor.
Each available grant consumes 13 tADA, split into 7 and 5 for the recipient
plus 1 for execution including fees. A quota counts payment credentials.
A pool URL does not grant funds or sign anything. Never transfer directly
to the script address. Use the contribution action and review the transaction.

For a Google-only visitor, set VITE_SPONSOR_URL to an independently funded
executor for the same pool and exact origin. Without that service the visitor
can explicitly choose a separate funded CIP-30 test wallet to execute a grant
to the currently selected address. The UI checks the slot from the observed
ledger state again during construction. Review collateral, destination, fee
and change. Check the hash after any ambiguous outcome before another attempt.
The faucet is independent. A faucet payout may need splitting for collateral.

Release exercise: inspect the pool and tip, sign in with a fresh profile,
record the first grant and both recipient outputs, reload, check the original
address, request a second grant, verify the quota across executors. Test
checkout with a separate customer. A grant provides fee liquidity, not
MS-TEST tokens. The merchant still reviews the customer address before mint.

## Treasury regression

See [finance](../../spec/finance.md). Build Aiken and bundle the blueprint before compiling Mesh. Run the finance, desk and desk-copy Node suites. The finance emulator takes the absolute path to the pinned Lucid entrypoint as its first argument. It exercises the compiled validator with two independent signers. The Irys fixture covers the Google entry point without an extension.

Keep DEMETER_API_KEY on the local development host. Hosted Koios access depends on CORS and the selected plan. Never prefix provider credentials with VITE_ or put them into published URLs.

Run the advance Aiken suite and the terms, desk and journey Node tests after rebuilding the blueprint. The finance emulator covers repayment and post-deadline seizure. The browser fixture checks four languages and the unsigned swap practice. Keep the fixed-term loan validator separate from existing deposits. See [finance](../../spec/finance.md) for the threat model and scope.

## Checkout and static release

The merchant copies the open invoice link to the original token recipient. A customer opens the link with the funded account and checks the merchant and amount before signing. The link encodes public references. The original token recipient is a local hint. The funded datum records the actual payer key. Compare all terms via the canonical ABI. On the merchant account refresh the funded invoice, settle it, then select Treasury. Withdrawing can split that invoice. Split in the wallet panel makes a separate final payment.

The inline desk reuses account data during navigation and checks fresh inputs before signing. Legacy advances and new base-address advances have distinct scripts. Run the advance_base suite, both emulator paths and the browser fixture. Automatic receipt checks stop after bounded attempts. Preserve uncertain transaction hashes and reconcile the existing transaction manually. Never clear an unresolved journal to repeat a payment.

See [the release operator](../../tools/irys-publisher/README.md) for the static build and publication checks.
