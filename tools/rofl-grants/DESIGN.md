# Decision record · confidential access for a static dApp

> Historical experiment. These instructions are outside the hosted release. [Hosting](../../docs/VERCEL.md) · [Decision record](../../docs/CONNECTIVITY.md)

Status is experimental. The unit of success is a fresh, independently verified zero-balance grant. This document distinguishes the proposed operating model from measurements.

## Why local success was misleading

The Vite development and preview plugin in off-chain/frontend/relay.ts could use a private local key. The public Irys builder intentionally emptied DEMETER_API_KEY and VITE_PUBLIC_PREPROD_ENDPOINT. In that mode the app selected Koios. Both connect and the grant lookup depend on the Preprod genesis check. A transport failure can occur before the CIP-30 wallet opens or Sapphire signs. A failed grant query cannot be treated as an empty fund.

The observed WSL curl 6 and Chromium CORS failures can coexist. Public Koios GET and POST data can be returned to a server while the browser denies script access. In the December 2026 experiment Demeter allowed cross-origin calls but returned HTTP 401 without a key. Sapphire returned the deployed public key. The WSL laboratory eventually read three eligible UTxOs using its local adapter. That snapshot says nothing about inventory now.

## Separate the responsibilities

| Component | Receives | Can do | Cannot establish alone |
|---|---|---|---|
| Irys static frontend | Public identifiers, URL, signed release metadata | Render, derive locally, request approval | Keep a shared API secret from a visitor |
| Embedded Google account | Local identity binding and private recovery material | Derive the existing address, control payments | Guarantee one unique human per account |
| Sapphire contract | Selected input and payment credential | Produce a constrained witness | Read Cardano UTxOs or prove inclusion |
| ROFL adapter | Public route, request bytes, confidential port key | Enforce transport policy and call Demeter | Guarantee upstream availability, correct ledger data or fair allocation |
| Demeter | Port key, requested addresses and submitted bytes | Provide Blockfrost-compatible data and submission | Conceal public transactions |
| Cardano | Signed transaction | Validate the spend and prevent double spending | Guarantee an indexer is current |

Google OIDC is not a zero-knowledge login system. Membership and nullifier prototypes remain separate. A valid witness does not prove who requested it. App management uses Oasis even if the clients use unrelated chains. This introduces a compute dependency in addition to static distribution. A single TDX machine and a single indexer remain availability dependencies. Neither storage replication nor encryption fixes a missing transport.

## Options reviewed

| Option | Evidence and reason for the choice |
|---|---|
| [Koios](https://koios.rest/tiers.html) | Public tier has restricted CORS. Authenticated direct calls worked from operator curl. A personal token adds an onboarding step. Keep public server reads for independent receipts. A future translation adapter must preserve semantics and rate limits. |
| [Demeter](https://demeter.run/docs/blockfrost) | Best fit for the existing Mesh Blockfrost mode and prior local success. The secret stays in the workload. Requires a port, healthy DNS, quota, and trust in upstream responses. |
| [MPFS](https://cardano-foundation.github.io/mpfs/manual/signingless/) | Read a known transaction by hash. Browser access was restricted in tests. The observed API did not cover a general address-indexed UTxO listing. No live submission attempted. |
| [Oasis ROFL](https://docs.oasis.io/build/rofl/quickstart/) | Selected runtime. Provides measured execution, encrypted secrets and an HTTPS ingress. Registration, rental, provider availability and TEE trust remain material. |
| [Sapphire](https://docs.oasis.io/build/sapphire/) | Retains the existing confidential sponsor. Giving a browser a decrypted service credential defeats secrecy. Keep outbound HTTP in a constrained workload. |
| [Redshift](https://redshiftapp.com/docs) | Useful for developer-managed encrypted relay synchronization and injection into trusted processes. Reviewed CLI 0.15.0 help only. No Nostr login or publication. A separate trusted runtime is still required for anonymous visitors. |
| [Orbis](https://docs.source.network/orbis/next/) | Threshold proxy re-encryption can delegate secret access. Choosing the visitor as the decrypting party leaks the shared credential. Delegating to an attested workload could support multi-party governance later. Documentation and repository review only. |
| [Lit](https://spark.litprotocol.com/introducing-lit-protocol-v3-chipotle/) | Candidate for programmable private actions. Requires a separate evaluation of authentication, payer delegation, runtime limits, retry semantics, outbound access and price. No live Lit benchmark. |
| Local Vite or hosted HTTP functions | A useful control. Traditional server credentials solve the browser problem but require a trusted operator or hosting service. No change to the Irys-only distribution requirement. |
| Irys, Arweave, IPFS | Storage transports for a future independent product. None supplies confidential execution merely by serving a static JSON file. IPFS needs retention and pinning. Multi-provider deployment was deferred. |
| [4EVERLAND](https://docs.4everland.org/hositng/what-is-hosting) and [Aleph Cloud](https://docs.aleph.cloud/devhub/compute-resources/) | Existing deployment and compute alternatives to benchmark. No claim that a combined service is unique or cheaper. |

## Transport policy and abuse boundaries

The gateway uses a fixed TLS host and a project_id header. No URL, header or API key supplied by a visitor is forwarded. Redirects are rejected. Origin checks constrain browser callers, but scripts can forge Origin. There is no reliance on IP identity behind the ROFL proxy. Endpoints for this experiment are below.

| Operation | Constraints |
|---|---|
| GET /api/v0/genesis | network_magic must equal 1 |
| GET /api/v0/blocks/latest | No parameters |
| GET /api/v0/addresses/{test-address}/utxos[/{unit}] | Address syntax filter, optional page 1–20. The provider validates address checksums. The optional unit matters for the V2 status refresh. |
| GET /api/v0/txs/{64 lowercase hex} | Response hash must match. Frontend checks valid_contract. |
| POST /api/v0/tx/submit | application/cbor up to 512 bytes. Canonical sponsor payment with a single input, 95 + 5 to one Preprod enterprise credential, fee 300000 lovelace, pinned key and valid signature over BLAKE2b-256 of body. Returned hash must match. |
| OPTIONS | Exact supported method, route, origin and header scope. No upstream use. |

The preflight test must be followed by an actual browser read. Automatic write fallback could duplicate a spend attempt. A persisted attempt is recorded before submission even on timeout. A duplicate hash or exhausted budget returns 429. Never rebuild an ambiguous payment automatically. Reconcile by hash and input. A competing grant can consume the input. The historical receipt test validates bytes and signature but does not prove current stock. The contract signs the body. The gateway checks the witness and structure, not unspent status. The ledger makes that decision.

The budget is global on one named SQLite volume. Fixed UTC windows allow a burst across boundaries. Limits are 120 calls per minute, 10,000 daily, including up to four valid submissions per minute and 40 per day. A maximum of 12 concurrent handlers, 10-second incoming socket timeout, 15-second upstream socket timeout and 2 MiB cap reduce exposure. Attackers can still consume reads or valid requests. Failed upstream attempts count locally. Replica scaling, disk rollback or machine replacement can break a machine-local quota. Set independent limits at the provider, use a dedicated free or capped port, and test durable counters under actual ROFL restarts. The Python HTTP service is a bounded demonstration behind TLS ingress. It has not been stress-audited for internet production.

Before expanding the scope, add a distinct sponsorship adapter to avoid routing arbitrary payment submissions through this service. Never enable a generic authenticated upstream proxy. Separate normalization, authorization, quotas, validation and receipts by operation. Keep the old public runtime usable for unrelated functions. Revisit private data retention, log redaction, signed image provenance, audited dependencies, key rotation, instance rollback, attested TLS, authorized admin upgrades and revocation. Review the administrator's power to authorize new code before trusting any secret.

## Economics

These are dated observations and scenario estimates. Refresh quotations before each operation.

| Item | Model |
|---|---|
| Oasis | Quickstart suggests roughly 150 test tokens available for onboarding. This is not a quoted registration fee. Check the actual deposit, any recoverable stake, gas and available Sapphire balance separately. |
| OPF Testnet | Offer 0000000000000003 was 5 TEST per hour with 2 vCPU, 4096 MiB and 20000 MiB disk. At an unchanged rate 6 hours cost 30 TEST, 24 cost 120, seven days cost 840. This does not establish a long rental or mainnet price. |
| Demeter | The published Free tier lists 5 requests/second, about 430k/day. Flexible lists USD 0.30 per 100k requests. At the adapter ceiling, 30 days of 10,000 calls/day would be USD 0.90 at that marginal rate, excluding plan changes, rounding and additional traffic. Evaluation costs 10 units and is denied. |
| Sponsor | Each eligible output is exactly 100.3 tADA. 95 + 5 reach the user and 0.3 covers the fixed fee. Three outputs represent 300.9 tADA. Forty submissions per day is a ceiling, not an inventory promise. |
| Irys | Previous storage estimate was 142668403006955 wei on the development payment chain. Credit already existed. The recorded deposit of 88449698416999 wei was a top-up, not proof of the eventual storage charge. New manifests require fresh quotes and separate authorization. |
| Additional costs | OCI storage and egress, RPC access, monitoring, operator effort, redundancy, image updates and future production attestation audits. Never price TEST or tADA as USD revenue. |

Track paid hours, effective billing units per successful grant, time to inclusion, 429s, failed attempts, subscription minimums and support overhead. At 20-second refresh intervals, one visible panel could initiate 180 checks/hour. With genesis and two UTxO pages that is 540 reads/hour before any API caching. Ten continuously open tabs could exhaust 10,000 calls in under two hours. This matters more than transaction throughput during a public demo. Before scaling, measure and coalesce identical in-flight public reads. Recheck the selected input before approval.

## Reusable post-hackathon design

1. A signed, versioned public manifest carries chain identifiers, contract and key pins, public client IDs, operation URLs, content digests, schema, expiry and previous version. A verification key must be anchored independently. A hash stored next to replaceable content is insufficient. Reject rollback and expired data. A first-time client needs an external freshness reference. Separate content IDs, gateway availability and mutable naming.
2. Secret references identify operators and authorized workloads, never secret values. Encrypted configuration may be distributed publicly only under a reviewed key model. Bind release policy to measured code, restrict upgrades, remove unused keys and test rotation. Never grant plaintext retrieval to an anonymous frontend.
3. An operation API accepts typed parameters for a single purpose. Enforce chain and contract pins, data minimization, fixed destinations, budget, idempotency and output verification. For Arbitrum Sepolia the browser already read chain 421614 and ArbWasm stylusVersion 3. Keep public calls direct when possible. Private EVM RPC access needs separate chain, selector and method policies. Cardano grant validation cannot validate EVM submissions.
4. Test tampered manifests, downgrade, compromised gateway, stale data, credential leaks in build assets and source maps, private API rotation, partial outages, ambiguous sends, cold starts and operator loss. These are future tests unless listed in the runbook. Avoid claiming universal support.

## Release evidence checklist

Record immutable source commit, OCI digest, ORC digest and identity, app ID, network, policy, replica and expiry, effective TLS URL, quota settings, build inventory, browser versions, redacted cost evidence, public grant hash and observed block. Do not store credentials, MS1, ID tokens or private local manifests. Independently verify Google, MS1 recovery, Brave and Eternl after publication. Preserve the original deadline tree and previous Irys evidence.

References: [secrets](https://docs.oasis.io/build/rofl/features/secrets/), [public variables](https://docs.oasis.io/build/rofl/features/public-variables/), [TLS ingress](https://docs.oasis.io/build/rofl/features/proxy/), [Oasis CLI](https://docs.oasis.io/build/tools/cli/rofl/), [Vite public exposure](https://vite.dev/guide/env-and-mode), [IPFS persistence](https://docs.ipfs.tech/concepts/persistence/), [Arbitrum precompiles](https://docs.arbitrum.io/arbitrum-essentials/precompiles).
