# How much network access does a static checkout need?

> The hosted release targets Vercel and Cardano Preprod. Historical Irys instructions describe a separate build. [Hosting](../docs/VERCEL.md) · [Decision record](../docs/CONNECTIVITY.md)

Post-deadline client packaging experiment. The [deadline tree](https://github.com/AndresChanchi/merchant-settlement/tree/a0c7cec1cfec86b276f5835b082666ad8496cd08) is unchanged. This describes a candidate build. The previously published Irys bytes remain immutable.

## Reproduce the difference

A local Vite process can add a Demeter credential when forwarding a request. Irys delivers files. It does not run that process or install its routes. A successful local test may therefore include services absent at the public origin. The browser also enforces CORS independently of Linux DNS, the HTTP status and the provider's authorization decision.

| Operation | What supplies it | What happens without a ledger endpoint |
| --- | --- | --- |
| Load application and practice a swap | Irys manifest and relative JS/CSS files | Works once assets load. No promise of cold offline startup. |
| Open an extension account, read change address and balance | [CIP-30](https://cips.cardano.org/cip/CIP-0030) connector | Works without an app provider. The extension may use its own service. A failed read is unknown, never zero. |
| Inspect a local book | Browser storage scoped to owner and origin | History can be stale. A new origin has separate storage. |
| Google onboarding and MS1 recovery | Google identity endpoints, browser cryptography and user-held material | Local account can open even if the background Preprod balance fails. Google itself still needs connectivity. |
| Verify a store, invoice or treasury position | Preprod data for addresses outside the wallet | Stop pending verification. Cached state cannot authorize a spend. |
| Claim 100 tADA | Cardano index, Sapphire witness, Cardano submission and inclusion | Unavailable until a suitable read and submission path works. No extension or recipient input required. |

CIP-30 network ID 0 means testnet. Request [CIP-142](https://cips.cardano.org/cip/CIP-0142) when advertised. Accept numeric magic 1 for Preprod. Reject Preview (2), mainnet, malformed responses or a missing advertised method. Plain CIP-30 remains usable with a testnet label. Before building a merchant transaction, recheck the account, genesis, a wallet UTxO against Preprod and ledger time. A changed address requires reconnection. A denied permission does not trigger an automatic retry.

The account screen reads the extension balance directly. The V2 community pool is checked when the funding panel opens, with periodic refresh limited to an open panel in a visible document. A pending transaction, a live checkout, a balance refresh or an explicit operation may still do network work.

## Who counts the grants?

The client derives the Cardano enterprise address from the public signing key. See [sourceAddress and eligible](../off-chain/frontend/src/features/access/sapphire.mjs), [Koios validation](../off-chain/frontend/src/features/access/grant-read.mjs) and [requestHundred](../off-chain/frontend/src/features/settlement/controller.ts). Count unique unspent outputs of exactly 100,300,000 lovelace, without tokens, datum or reference script, with a supported index. A balance divided by 100.3 gives the wrong answer for fragmented funds. V2 has separate rules.

A read-only check on 14 December 2026 returned the pinned public key from Sapphire and three eligible outputs from three extended Preprod rows. Koios genesis and address_utxos returned HTTP 200 without Access-Control-Allow-Origin for the tested Datasprite origin. The shell could read them. That observation neither reserves funds nor demonstrates browser access. Recheck with the existing operator tool from the repository root using the Foundry environment.

```sh
python3 -B tools/sapphire/status.py
```

After approval, the app checks the witness against the exact transaction and key, records its hash and submits to Cardano. The recipient gets 95 tADA and 5 tADA in separate outputs. The remaining 0.3 pays the fee. Another user can spend the selected output first. An ambiguous submission requires reconciliation. Never issue a replacement merely because an indexer timed out.

## Configuration and trust boundaries

| System | Public input | Private or local input |
| --- | --- | --- |
| Irys Devnet | Manifest ID, effective origin, relative asset paths, release hashes | IRYS_ACCOUNT selects an operator keystore. Never distribute signer material. Arbitrum Sepolia 421614 pays for this storage experiment. |
| Google | VITE_GOOGLE_CLIENT_ID, authorized app origin and callback (manifest path only for archived Irys) | Keep VITE_GOOGLE_CLIENT_SECRET empty. MS1 is sensitive recovery material. Keep it offline, never in URLs or support logs. |
| Cardano Preprod | VITE_COMMUNITY_POOL identifies V2. The Vercel build pins /api/blockfrost/api/v0. External endpoints require public HTTPS and browser access. | DEMETER_API_KEY belongs in the Vercel function or local relay. An optional personal Koios token lives in tab memory and is readable by code in that page. Never ship a shared token. |
| Local development | VITE_LOCAL_DEMETER, VITE_LOCAL_KOIOS and VITE_ROLE_RUNNER are disabled for public builds. | Yaci is an isolated ledger for integration tests. Its state cannot prove Preprod availability. |
| Oasis Sapphire Testnet 0x5aff | VITE_SAPPHIRE_CONTRACT and VITE_SAPPHIRE_PUBKEY pin the witness service. VITE_SPONSOR_URL is a separate optional relay. | SAPPHIRE_ACCOUNT selects the deployer. Neither the keystore nor its password belongs in a build. A testnet sponsor is an experimental trust dependency. |

Treat every VITE_ value as public. An account selector is not a private key. A public URL with a credential in its host, query or path still exposes it. Never reuse a synthetic OAuth client or test sponsor from browser fixtures in a release.

## Reusable design for other chains

1. Start with the user's existing wallet capabilities. Ask for network identity, owned funds and authorized signing separately. For EVM and Stylus, try the injected provider's chain ID and contract reads. A user without an extension still needs a reachable RPC. Test actual methods, supported networks and limits.
2. Publish a versioned public configuration with chain IDs, contract addresses, endpoint capabilities and content hashes. Resolve relative paths against the release root on Irys, Arweave or IPFS. Verify the manifest against an independently trusted digest. Only Irys is in scope for this app.
3. For public reads, test anonymous HTTPS from the actual page origin. Test preflight, actual response, schema, network identity and freshness separately. HTTP success in a terminal is insufficient. An extension's own UTxOs do not enumerate a third-party faucet. No general public gateway was added here.
4. For paid operations, keep the upstream secret in a restricted executor. Allow only specific networks, methods, sizes and destinations. Enforce a signed one-use request, expiry, replay protection, per-user limits and a global spending cap before chargeable work. CORS alone cannot enforce a budget. Check who pays for rejected calls. Never give a visitor a reusable operator credential.
5. Compare monthly idle rent plus gas and storage against invocation count times compute, relay, verification and upstream charges. Include failed requests and the cost of abuse. Test tokens and limited free tiers do not establish a mainnet price.

[Static experiments and Irys release instructions](STATIC-OPERATIONS.md) cover Lit and Marlin Oyster. Running a local worker proves handler behavior only. Lit still needs a bounded invocation path. [ROFL design](../tools/rofl-grants/DESIGN.md) covers the rented confidential service alternative if installed. Continuous rent was undesirable for occasional judges. Evaluate SecretVM as another runtime only after confirming billing, attestation and HTTPS egress. Encrypted configuration sync or key release (Redshift or Orbis) alone does not execute a restricted API operation. None of these services is a runtime requirement introduced by this patch.

## Release gates

Build with the synthetic fixture settings from the test launcher, including a V2 reference. From off-chain run the following against that disposable build.

```sh
node --test scripts/role-demo/offline.test.mjs
python3 -B scripts/role-demo/offline-browser.py
python3 -B scripts/role-demo/irys.test.py
```

The first browser exercise blocks every external request, injects a simulated extension and verifies the ledger gate. The second uses synthetic OAuth, provider and sponsor responses. Before claiming hosted success verify every release asset, real Brave and Eternl, account changes, real Google recovery on an independent profile and one approved grant with on-chain receipt. Record the actual origin and the hash, never recovery material. A working wallet login alone does not satisfy these gates.

An [optional Ogmios grant transport](GRANT-TRANSPORT.md) is available for operator testing. It is disabled by default pending live verification.
