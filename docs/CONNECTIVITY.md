# Browser access to Cardano Preprod

**Decision, December 2026.** Keep Vite, Cardano Preprod and the existing Sapphire sponsor. Use [Vercel](VERCEL.md) for static files and a same-origin function calling Demeter. Retire Irys as the active distribution target for this application. This is a deployment decision for one demo.

## What stalled the submission

The deadline snapshot records a working local application and an incomplete optional publication. The local Vite process could attach a Demeter credential behind loopback. Static storage cannot perform that job. The delay covers both packaging and hosted acceptance. The two incidents have separate evidence.

1. Irys accepted uploads, yet individual JavaScript dependencies returned 404 even by item ID. In one later split, a 583,681-byte file was missing while a 2,544,224-byte Scalus control was available. A receipt or GraphQL record was insufficient. We did not establish the gateway's internal cause. [Original inventory](../evidence/verification/irys-publication.json) and [incident history](IRYS.md).
2. Narrower browser crypto imports preserved synchronous derivation, secure randomness and signing. [Build ec805da](../evidence/verification/irys-ec805da.json) passed all 58 asset checks. Google login worked according to the maintainer. The hosted grant read still failed. On Windows an anonymous Koios request could return HTTP 200 without usable CORS headers. Authenticated requests worked, but asking a visitor to obtain a token defeated onboarding. Linux DNS timeouts under WSL2 were an independent issue.
3. The maintainer's later diagnostic ran on the actual Datasprite origin. IC status and Sapphire were reachable. An anonymous SDK query returned ICP as the ledger symbol. Direct Koios raised TypeError. The legacy Dandelion WebSocket failed before network magic or slot was read. A failure at open cannot distinguish DNS, TLS, availability or origin policy. It says nothing about whether the page itself loaded. Static isolation also booted the UI from dist without local application services. Neither test established a working anonymous Cardano endpoint.

## What a browser needs

The [Cardano networking design](https://docs.cardano.org/about-cardano/explore-more/cardano-network/networking-protocol) separates peer networking from local clients. Ordinary web pages cannot open arbitrary raw TCP connections to Cardano peers. [Direct Sockets](https://developer.chrome.com/docs/iwa/direct-sockets) require a different application model. WASM shares the browser's networking permissions.

A browser can use a web-facing service. [Ogmios](https://ogmios.dev/) bridges node queries and submission. [Cardano RPC changes](https://github.com/IntersectMBO/cardano-api/blob/master/cardano-rpc/CHANGELOG.md) include HTTP/2 and TLS. Protocol support alone does not supply a maintained Preprod endpoint with a compatible browser transport and origin policy. [CIP-30](https://cips.cardano.org/cip/CIP-0030) serves a connected wallet. A Google user starts without one and needs another address's outputs. [Mithril inclusion proofs](https://mithril.network/rust-doc/src/mithril_common/messages/proof_v2/cardano_transactions_proof.rs.html) address verification. A proof still needs transport. A signed static list can supply candidate inputs but cannot establish that a donor output is still unspent.

A qualifying provider must allow a clean browser to verify magic 1 and recent chain state, read the sponsor and recipient, evaluate scripts for commerce when needed, submit signed CBOR once and check ledger inclusion and execution. No tested anonymous service met all those conditions from this origin. A working public endpoint would change this decision. The comparison with other ecosystems in the README is the maintainer's experience, not a comparative benchmark.

## Alternatives and trust

| Approach | Evidence and decision |
| --- | --- |
| [Public Koios](https://koios.rest/tiers.html) | The public tier lists restricted CORS. A successful OPTIONS response did not establish access to GET or POST. Personal tokens were an opt-in diagnostic. |
| [Dandelion](https://dandelion.link/) and [Ogmios](GRANT-TRANSPORT.md) | The simulated WebSocket scenario verified a single 95 + 5 payout. The advertised testnet name alone cannot identify Preprod. Public access remained unverified. |
| [Sapphire](../tools/sapphire/README.md) | Retained for confidential authorization. Cardano holds the donor outputs and settles transactions. Sapphire does not count live UTxOs. A public RPC response is not a settlement receipt. |
| [ROFL](https://docs.oasis.io/build/rofl/features/marketplace/) | A confidential VM can hold a credential and execute restricted requests. The observed OPF Testnet offer was 5 TEST per hour plus registration and gas. The examined deployment required an active lease even between visits. The [rehearsal](../tools/rofl-grants/README.md) passed local policy tests. The operator stopped before deployment. |
| [Lit and other compute options](STATIC-OPERATIONS.md) | The action and policy tests were local. A bounded anonymous invocation path with sponsorship was not established. Encrypted storage alone would still need an authorized executor. |
| [ICP](../tools/grant-canister/README.md) | A Rust inventory-only pilot compiled and the exported methods excluded broadcast. Flexible reads requested three responses from one upstream and required two matches. They share one source of truth. The full experimental design uses one non-replicated POST. No funded deployment or IC-to-Koios grant was verified. |
| [Demeter](https://demeter.run/docs/blockfrost) and Vercel | The local Blockfrost-compatible route worked. Vercel adds a centralized operator and a private header. This keeps the credential off visitors' devices. The provider and hosting operator can observe requests, withhold data or return stale information. A compromised frontend can change what the user sees. |

[ICP cycles](https://docs.internetcomputer.org/references/cycle-costs/) pay for creation, execution, storage, base fees and [outbound HTTPS](https://docs.internetcomputer.org/guides/backends/https-outcalls/). Free [developer environments](https://docs.internetcomputer.org/developer-tools/) have limits. ICP was a pragmatic option for a specific gap. It is disabled in this deployment. Vercel and Demeter also have quotas and possible costs. A short-lived function avoids operating a dedicated VM. It cannot guarantee free or decentralized execution.

## Reusable finding

Treat public configuration, transport, signing, verification and execution as separate responsibilities. Public addresses, IDs and digests can travel with immutable assets. A remote credential should authorize a bounded operation at a trusted runtime. Never send a user the decrypted credential. Preserve a pending transaction hash before submission, reconcile ambiguous results and verify the intended outputs. Reuse this separation across chains while keeping network-specific address formats, finality and fee policies explicit.

This record summarizes the maintainer's December browser connectivity investigation and the earlier hosting investigation. It pairs their conclusions with primary references and project records. It does not treat AI-generated research, synthetic browsers or a compile as proof of public availability.

[Spanish research appendix](research/BROWSER-PREPROD.es.md) contains the transport verdict, observed failures and the conditions that would overturn this decision.
