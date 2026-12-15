# From a merchant invoice to a static Cardano app

> Historical experiment. These instructions are outside the hosted release. [Hosting](../docs/VERCEL.md) · [Decision record](../docs/CONNECTIVITY.md)

## What judges can reproduce

[Browse the entire deadline tree](https://github.com/AndresChanchi/merchant-settlement/tree/a0c7cec1cfec86b276f5835b082666ad8496cd08).
The commit records 12:55:33 COT on December 13, 2026. The deadline was 13:00 COT.
That local timestamp does not establish when GitHub received the push. Submission
was delayed during optional hosting work. Keep the original checkout for judging
the finance implementation. Later changes address packaging, access, CI and documentation.

## Payments and treasury

An invoice records the payment terms. A customer opens its link and checks them
before signing. A merchant can withdraw settled funds and split the selected
invoice's proceeds between two recipients in one transaction. That split creates
no debt. A secured advance has a separate borrower, lender, collateral and deadline.
[Finance](../spec/finance.md) also describes backed vouchers, local liquidity,
swaps and external Minswap V2 quotes. A quote alone executes no trade.

## How signing and sponsorship evolved

1. CIP-30 keeps the wallet responsible for approvals. We also explored passkeys
   and a legacy Google Drive recovery path. The public build uses OpenID Connect
   and a browser Ed25519 key. Google authenticates an identity. The browser signs
   the approved Cardano body. A new Irys origin has different browser storage.
2. We explored [Lit Protocol](../tools/openid-oracle/README.md) for fetching,
   normalizing and signing expiring snapshots of Google's public signing keys.
   Local oracle tests do not establish a live Lit deployment or scheduled updates.
   A JWK snapshot alone cannot prove possession of a private Google identity.
3. Community pools and private invitations helped fund new accounts. A user
   with no spendable outputs still needed someone to cover the first transaction.
   [Oasis Sapphire Testnet](../tools/sapphire/README.md) holds the experimental
   signing policy. A donor funds a dedicated 100.3 tADA Cardano Preprod output.
   The browser verifies the witness for exactly 95 + 5 tADA and a 0.3 tADA fee,
   then submits to Cardano. Sapphire TEST pays EVM costs and cannot fund that output.
   The signer, test network, RPC and indexer remain trust and availability dependencies.
4. Ristretto membership proofs and campaign nullifiers were exercised in a lab.
   The deployed faucet does not enforce one claim per Google identity. It can run out.
   [Zero-knowledge authorization](../spec/account-abstraction.md), issuer-backed
   enrollment, key rotation and on-chain session limits remain research work.
   This release uses conventional OIDC, with no zkLogin claim.

## What broke on Irys

The [deadline manifest](../evidence/verification/irys-publication.json) recorded
31 accepted files. A signing dependency returned 404. Splitting the frontend,
changing upload and MIME handling, and isolating Cardano packages still left
an inaccessible item. In one attempt a 583,681-byte dependency failed while
a 2,544,224-byte Scalus asset worked. A receipt or GraphQL record did not
guarantee HTTP retrieval. The gateway's internal cause remains unknown.

The first application chunk weighed 4,574,090 bytes. A later split left a
1,237,091-byte item unavailable. We tried individual uploads, chunked transfers,
a replacement manifest entry, SDK folder uploads and a bundle experiment.
The bundle receipt handling was inconclusive. No provider-side classification
or fixed size threshold was established.

Revision [ec805da](https://github.com/AndresChanchi/merchant-settlement/tree/ec805daf4c2a18c9b41d54e68f4d7af64f7f4708)
narrowed the browser crypto adapter. Tests compare synchronous PBKDF2 to Node,
exercise secure random fills, recover MS1 across browser contexts and sign a
Mesh transaction. Synthetic CIP-30 transport tests still need real extensions.

The maintainer's [gateway report](../evidence/verification/irys-ec805da.json)
records manifest `EujGbD3JLAthUZshMTRPWzxjEYTNH16ytsVpq9PcKWQF`,
58 files and 6,414,432 bytes. The maintainer completed Google sign-in.
The browser could not check grants. Anonymous Koios access has
[restricted CORS](https://koios.rest/tiers.html). Chromium reported CORS
at genesis, while WSL curl timed out separately. Neither establishes an empty fund.

## Historical source and release checks

- The hosted ec805da version predates the copy, download and personal Koios token
  controls. In a build containing them, open the funding panel and expand
  **Network access · Koios**. Use only your own [registered token](https://koios.rest/Profile.html?plan=1)
  on a trusted isolated origin. Remove it after the test. It consumes your quota.
  Anyone running code in that tab could access it. Keep it out of the static build.
  A token for one operator cannot provide anonymous access to every visitor.
- The alternative read uses address_utxos when address_info is unavailable.
  Both routes require the same origin permissions. Network failures preserve
  unknown status. Never replay a transaction after an ambiguous submission.
- Follow the [release steps](RELEASE.md) and [publisher](../tools/irys-publisher/README.md).
  Use a clean checkout, real public client ID, pinned Sapphire pair and Preprod pool.
  Keep Demeter, OAuth secrets and keystores out of Vite. Review storage credit
  and cost before signing. Preserve each funding and upload journal.
- Run `python3 -B tools/irys-publisher/verify_release.py "$IRYS_BUILD_DIR"`.
  Verify every file by size, SHA-256 and MIME. Use the report's googleOrigin
  and googleCallback exactly. Retain old origins until account recovery is tested.
- In fresh profiles test Google sign-in, same-address MS1 restoration, grant
  lookup, a confirmed payout and real Brave and Eternl connections. Record a
  separate acceptance report. Keep the original gateway evidence unchanged.

[Reproduction, serverless decision and mainnet release gates](STATIC-OPERATIONS.md)
