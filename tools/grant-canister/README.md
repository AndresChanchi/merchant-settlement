# Sponsored Preprod grant transport

Experimental packaging after the deadline. Disabled by default. No Cardano validator, key derivation, Sapphire contract or settlement rule changes. There is no verified public instance yet.

## Decision and boundaries

The local proxy could attach a private Demeter credential outside the browser. Irys serves immutable bytes. It cannot keep that credential private. The observed anonymous Koios responses to browser requests lacked usable CORS headers. A successful OPTIONS request alone does not establish browser access. WSL DNS timeouts are a separate failure.

CIP-30 can give an app wallet UTxOs and submit a signed transaction with permission. It does not guarantee reads of an arbitrary sponsor address, and a new Google user has no extension. A public Ogmios service that permits browser queries and submission remains simpler if available. The earlier mock confirms adapter behavior only. ROFL hourly rental would leave a VM running between visits. This experiment uses a funded Internet Computer canister for on-demand requests. No visitor credential, ICP identity, wallet extension or Demeter token is required for these calls. It still depends on IC connectivity, Koios availability, the public Sapphire RPC and sufficient sponsor outputs on Preprod. Review [Koios terms](https://koios.rest/terms.html) and current limits before deployment.

The browser asks for the sponsor's unspent Cardano outputs. A plain 100.3 tADA output is one candidate. Sapphire signs, Cardano settles. A single authenticated key signs a canonical body paying 95 and 5 tADA to the same enterprise address, with a 0.3 tADA fee. The canister validates the Ed25519 witness and body before forwarding. It accepts no custom URL, credentials or arbitrary transaction. It does not enforce one claim per human. The browser rechecks availability, journals the transaction before submission and looks for both unspent outputs. If status is ambiguous, check the existing hash. Never rebuild to retry. A spent output may prevent later proof via this view.

Only Google enterprise balance and this Sapphire grant route are wired. Wallet setup, V2, invoice and treasury data access remain independent. The adapter hides the token form and disables periodic stock polling in this mode. The grant request reveals a public address to external services. Never attach OAuth, MS1 or a secret.

## Economics and trust

[IC HTTPS outcalls](https://docs.internetcomputer.org/guides/backends/https-outcalls/) use flexible mode for reads. Three nodes contact the same provider. Two HTTP 200 JSON arrays must match after sorting rows and normalizing JSON. This tolerates a single conflicting result only when two matching responses arrive. It cannot detect a dishonest provider. Only the full build has a single non-replicated submission path. IC authentication does not verify Cardano inclusion. No new private secret is stored. A dishonest or unavailable upstream can misreport inventory or confirmation. Shared egress may be rate-limited or blocked. A successful ledger query cannot establish upstream access.

[Cycles](https://docs.internetcomputer.org/references/cycle-costs/) pay for execution, network and idle storage. This uses the public IC network even though Cardano and Sapphire are test networks. Do not assume test tokens pay for it. Set a dedicated balance and disable auto-refills. Inspect creation charges, freezing threshold, ingress and storage. The 200 billion cycle reserve is an application guard. Each accepted HTTP request costs at most 2 billion estimated cycles under the current guard. 400 attempts imply up to 800 billion estimated outcall cycles alone. Eight logical attempts per rolling 11 seconds (up to 24 upstream requests), ten distinct broadcasts per campaign and a 5 minute genesis cache are shared. Rejections and invalid inputs can still incur execution cost. Anonymous users can exhaust the campaign. Quotas and submitted hashes survive ordinary upgrades, not reinstall. Never reset them as a retry mechanism.

## Inventory pilot first

From the project root use the standalone launcher with native for the public page and isolated for an existing dist snapshot. The legacy public Dandelion testnet address is a candidate only. Accept only network magic 1 and a recent tip. The diagnostic exercises the adapter separately after the UI boots. It does not prove the published code already includes it.

The launcher pilot action builds with --features pilot in a fresh external directory. Only snapshot("") for the fixed sponsor and remaining() are exposed to clients. Twelve logical outcalls maximum, including genesis, up to 36 upstream requests. This is a campaign ceiling, not protection from cycle exhaustion by ingress. A pilot is never a usable grant backend. Do not set its ID for a public release.

For any paid trial, first obtain budget approval and verify subnet support for flexible outcalls. Follow the creation and installation procedure below using the **inventory-only.wasm** printed by pilot instead of the general release. Check the hash against the installed module. Run inventory from the project root with the trial ID in the current shell only. Unset it afterward. No release until a separate full build, explicit approval, a single real grant and independent Cardano inclusion evidence. Two replies from Koios are not independent Cardano confirmation. Mithril verification is not implemented.

## Operator runbook

Use WSL2 x86_64 and an existing reviewed Rust toolchain. In the repository root run the following after applying the change. The standalone launcher also has a pinned optional icp-cli installer. Review the local CLI help before paying.

```bash
rustup target add wasm32-unknown-unknown
cd tools/grant-canister
cargo test --locked
cargo build --release --locked --target wasm32-unknown-unknown
WASM="${CARGO_TARGET_DIR:-target}/wasm32-unknown-unknown/release/grant_canister.wasm"
sha256sum "$WASM"
icp identity --help
icp canister create --help
```

First run the launcher's hosted query from the repository root. It loads a diagnostic bundle into an isolated visitor session. It does not alter the immutable site. Verify the gateway, effective origin, IC reachability and Sapphire. A failed direct Koios diagnostic is expected on some origins. If the gateway is blocked, stop. Confirm the real manifest ID with IRYS_TX. Never change Google origins based on a synthetic test.

Only after explicit budget approval, choose a dedicated funded controller using the CLI and confirm its principal. From tools/grant-canister run creation once. Record the ID immediately. If interrupted, reconcile first.

```bash
icp canister create -n ic --detached --cycles "${APPROVED_CYCLES:?set approved initial cycles}"
```

Verify ownership, subnet support and deployed hash. Install only on your new empty canister.

```bash
icp canister install -n ic "${ID:?set your new public canister ID}" --mode install --wasm "$WASM"
icp canister status -n ic "$ID"
icp canister call -n ic "$ID" remaining '()' --query
cd ../..
unset VITE_GRANT_OGMIOS
export VITE_GRANT_CANISTER="$ID"
python3 "$I" inventory
```

Inventory performs a paid IC update against live Preprod with no transfer. Expect a bounded count and compare with independent chain evidence. An error is unknown stock. Stop on disagreement, request failure or missing budget. These checks do not validate submission. Test a single authorized Google claim on the candidate build before publishing. Verify the two outputs and no duplicate submission. Never deploy a test principal or fixture dist. Build from the signed clean revision with the existing tools/irys-publisher public build, review costs separately, verify every asset hash and MIME type, then repeat on the new effective origin with a fresh account. Check Google origin settings, Brave and Eternl separately. Retain the old manifest and journals. No public success claim until all checks pass.
