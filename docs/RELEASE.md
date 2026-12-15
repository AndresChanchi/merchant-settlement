# Release and verification — 13 December 2026

> The hosted release targets Vercel and Cardano Preprod. Historical Irys instructions describe a separate build. [Hosting](../docs/VERCEL.md) · [Decision record](../docs/CONNECTIVITY.md)

[Hosted build, browser limitations and release history](IRYS.md)

## Product

Merchant Settlement is a Cardano Preprod merchant checkout and treasury. A merchant creates a store and invoice, a separate customer approves payment, a permissionless transaction settles the escrow, and the merchant withdraws the treasury lot or divides it with a partner. The wallet balance can be used for backed vouchers, an internal constant-product market, individual liquidity reserves and bilateral secured test loans. Minswap V2 is a read-only quote adapter, not an executed external swap. MS-TEST is a test token issued per merchant, not a stablecoin. No fiat/card rail, production lending or custody service is claimed.

```mermaid
flowchart TD
    A[Store] --> B[Invoice] --> C[Customer payment] --> D[Settlement] --> E[Treasury lot]
    E --> F[Withdraw] --> H[Wallet balance]
    E --> G[Split withdrawal with partner]
    H --> I[Swap test assets]
    H --> J[Provide liquidity]
    H --> K[Backed vouchers]
    H --> L[Secured bilateral test loan]
```

Sapphire Testnet supplies an optional fixed 100 tADA grant from dedicated donor outputs on Cardano Preprod; its confidential signer is separate from merchant authority and the public Community V2 pool. The browser submits the signed grant directly. The deployed faucet is open and not Sybil-resistant. It is not a general gasless stablecoin transfer service. Community V2 uses a public script, a 10 tADA floor, 25 tADA tickets and four grants per payment credential per instance; a recipient gets 19 + 5 tADA. V1 remains separate. The anonymous membership/campaign experiments do not constrain the deployed Sapphire faucet. Google unlocks browser-held keys, not an on-chain zkLogin proof. Recovery codes are private. See [access](../off-chain/frontend/ACCESS.md), [Preprod](PREPROD.md) and [finance](../spec/finance.md).

## Reproduce from a clean clone

Linux x64 or WSL2 Debian; install Git, curl, Python 3 and mise. Use `mise trust` only after inspecting mise.toml; `mise install` installs the declared versions. Yaci runtime download is needed once on a fresh host. `just test` starts and tears down its own ledger. Do not run a persistent devnet or preview on the same ports concurrently.

```sh
mise trust
mise install
mise exec -- just build
mise exec -- just test
(cd on-chain && mise exec -- aiken check --deny --seed 3182733106 --max-success=1000)
```

`just build` and `just test` are the original public entrypoints; `mise exec --` selects pinned tools. The aggregate test fails if Yaci is unavailable. The separate high-iteration check is not a substitute for it. Run `mise exec -- just test-mutations` and `mise exec -- just test-formal` for additional checks (Lean installed separately).

Frontend (a Preprod CIP-30 wallet can be used without Google). Supply an external Preprod key in Developers or export a Demeter key for the loopback proxy; for Google supply your public Web client ID, register localhost and the callback. Do not publish client secrets.

```sh
export VITE_GOOGLE_CLIENT_ID='YOUR_PUBLIC_WEB_CLIENT_ID.apps.googleusercontent.com'
export VITE_SAPPHIRE_CONTRACT=0x3C89C9790c8777266510A847e055Ab6c2Ae71Aaa
export VITE_SAPPHIRE_PUBKEY=491bd3d53f8e08b7a9ab2e1f889e7c7ccf5eab5064f63ccebaf92ee2520c93aa
export VITE_GOOGLE_CLIENT_SECRET='' VITE_ROLE_RUNNER=0
mise exec -- just frontend
```

Open http://localhost:5173. For Demeter export `DEMETER_API_KEY` (not a VITE variable) and `VITE_LOCAL_DEMETER=1` before starting. See [environment template](../off-chain/frontend/.env.example). Anonymous Koios restricts CORS. For hosted builds verify the actual origin and read the [network access notes](IRYS.md). The UI shows the network and provider; verify before signing. Never put funds intended for mainnet into this application.

## Evidence boundary

The signed implementation checkpoint is `3f3c479dffdb6e966176d0e103f0641e5a8d3d9a`. The maintainer's 13 December terminal output records 11 advance_base Aiken scenarios, 88 role/domain Node tests, 8 oracle tests, 46 non-integration Vitest tests, 27 blueprint validator entries, a successful TypeScript build, finance/registry Plutus emulators, six browser fixture checks and four Foundry tests. The `all` command in the external installer excluded integration tests at this revision. Earlier Yaci passes are historical, not proof that the current revision passes `just test`. CI and local aggregate checks must establish that separately. The browser fixture intercepts Google, ledger, Sapphire and hosted gateway requests; it is not a live browser acceptance test.

[Preprod records](PREPROD.md) and the README contain earlier on-chain receipts. `mise exec -- just verify-preprod` checks the reference merchant path. `python3 -B tools/sapphire/status.py` checks the deployed signer and stock (Foundry required). `mise exec -- node scripts/release-addresses.mjs --live` from `off-chain/` checks additional script addresses after `just build`; empty or unavailable results do not prove historical use. Derived script addresses are not themselves transaction receipts. Keep deployment references and actual observed transactions distinct.

## CI and manual CD

[GitHub Actions](../.github/workflows/ci.yml) runs mandatory ledger tests and an isolated browser/publisher test job for pushes, pull requests and manual dispatch. No wallet, provider secret, OAuth secret or test funds are used. The browser build uses fixtures and is **not** a release artifact. The README uses the actual GitHub Actions badge. A separate public Preprod check replays the six documented receipts; the additional address inventory is observational, not proof of historical use. Provider outages may fail the live check.

Historical static packaging used the [Irys publisher](../tools/irys-publisher/README.md) and a frozen build inventory. The publisher accepts only a clean tracked source tree, public build configuration and a dedicated testnet keystore. Store release journals outside the repository. Verify all manifest routes, hashes, sizes and MIME types, then test the actual OAuth origin, callback and provider CORS in a fresh profile. A build, cost estimate, individual upload receipt or manifest ID alone is not a verified hosted app. Do not repeat an ambiguous transfer/upload or clear its journal. Irys Devnet retention is not guaranteed. A new source revision or Google client ID may change the build. Do not rebuild an already-uploaded directory.

## Competition acceptance

The [official rules](https://alwaystrue.io/terms-hackathon) require the initial cardano-init scaffold, ContractsLibrary, the public repository, working build/test with devnet, tests for own validators, Cardano Preprod script identities in the README, a reproducible frontend and a provider-key template. The [event page](https://alwaystrue.io/hackathon) describes the separate business phase. The code deadline is 13 December 2026, 18:00 UTC. The written rules call a hosted URL optional; the maintainer reports additional Discord instructions requiring a live URL for final submission. Treat it as a release gate. Submit the actual final SHA via the official form. The profitability pitch may be presented if invited; otherwise upload the PDF by 15 December 18:00 UTC. The old draft pitch was removed for replacement during that phase. Only new functionality developed during the event is eligible; the cardano-init/ContractsLibrary scaffold and the reused Vigiver Irys publisher are upstream/prior work and not claimed as new original work. The source code and public transaction evidence describe the actual capabilities, not production readiness.
