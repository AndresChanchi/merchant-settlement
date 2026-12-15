# Optional Ogmios transport for Preprod grants

> Historical experiment. These instructions are outside the hosted release. [Hosting](../docs/VERCEL.md) · [Decision record](../docs/CONNECTIVITY.md)

Post-deadline experiment only. The [deadline revision](https://github.com/AndresChanchi/merchant-settlement/tree/a0c7cec1cfec86b276f5835b082666ad8496cd08) and deployed validators remain unchanged. This patch does not change the existing immutable release.

## What changes

Leave VITE_GRANT_OGMIOS empty for the original path. An operator may choose a trusted public Ogmios WSS origin for the Google account balance and the 100 tADA faucet. Visitors need no provider token or extension for these operations if that node permits them. The app must still reach Google and Sapphire. V2, invoices, treasury, donations and script evaluation retain their existing provider. Opening the shared support panel may still make separate V2 requests. A personal Koios token does not configure Ogmios.

The static site bundles the transport code. A synchronized Cardano node still has to perform the reads and submit the signed bytes. A WebSocket server can reject an Origin or require a key. HTTP CORS permission for another route says nothing about its WebSocket policy. Never place a private credential in the hostname, path, frontend or release. Only a bare public wss://host or wss://host:port is supported. Do not use authenticated services or public proxies to route around access controls.

## Operator procedure

1. Confirm the operator permits anonymous browser access, including the intended Datasprite origin, and transaction submission. Review availability, privacy and quota. The gateway can see the IP, origin, queried addresses and signed transaction. It can misreport state or withhold a submission. The client checks responses for consistency but does not independently prove consensus.
2. Export VITE_GRANT_OGMIOS for the shell running the publisher. Use a dedicated test profile and run the read-only probe below from the repository root. It loads the actual adapter under a synthetic version of an earlier Datasprite origin in Chromium. It queries the pinned public bank only. A probe failure means availability is unknown.
3. Before publishing, test a local build with the real public configuration. Use a fresh Google Preprod account and review a single grant. Verify its hash, confirmation and separate outputs independently. Confirm the release wrapper preserved the chosen origin. The repository publisher accepts it explicitly. Older external wrappers may clear all VITE_ variables.
4. Follow [Irys verification](IRYS.md) for a new release only after those checks. Repeat from the actual isolated origin. If authentication, quota, origin restrictions or receipt checks fail, withhold the success claim.

```sh
python3 -B off-chain/scripts/role-demo/grant-probe.py
(cd off-chain && mise exec -- node --test scripts/role-demo/grant-network.test.mjs)
```

## Protocol and failure behavior

Each operation uses a fresh socket and an 18 second deadline. Query Shelley genesis for testnet magic 1 and check the network tip using the Mesh Preprod slot conversion. A browser clock outside the allowed range will stop the operation. The address query selects exact 100.3 tADA plain outputs at the public bank. It rejects duplicate references and foreign addresses. A failure is never an empty balance. Recheck the selected input after review and verify the existing Sapphire Ed25519 witness locally.

The browser uses a same-origin Web Lock, records the expected hash in local storage before invoking submitTransaction, checks the returned hash, and never auto-resubmits. Acknowledgement is distinct from inclusion. Require the two exact unspent outputs at indexes 0 and 1 for 95 and 5 tADA on the recipient. On reload, signing back into the same address on the same origin resumes receipt checks. A timeout, lost response, or already spent output can leave a permanent pending entry. Verify the exact transaction independently. Do not clear storage to retry. Cross-origin and cross-device requests are outside the local lock. Avoid changing transport with outstanding receipts.

## Evidence and limits

On 14 December 2026 the anonymous Demeter and Nacho Preprod WebSocket handshakes required authentication in the research browser. Neither is a verified public route. The synthetic browser run blocked Koios, simulated Google, Sapphire and Ogmios, checked the exact signed CBOR submission once and observed both outputs. No real grant or deployment occurred. This establishes application behavior in a fixture. It does not certify a live node. Existing regression tests run separately with the original configuration.

References include the [Ogmios schema](https://ogmios.dev/api/), [ledger queries](https://ogmios.dev/mini-protocols/local-state-query/), [submission](https://ogmios.dev/mini-protocols/local-tx-submission/), [Koios tiers](https://koios.rest/tiers.html), [Demeter Ogmios](https://demeter.run/docs/ogmios) and [Nacho authentication](https://app.nacho.builders/docs/guides/websocket-connections).

## Sponsored alternative

The optional [Internet Computer experiment](../tools/grant-canister/README.md) selects VITE_GRANT_CANISTER instead of VITE_GRANT_OGMIOS. Leave both unset for legacy behavior.
