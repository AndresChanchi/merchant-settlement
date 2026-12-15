# Merchant Settlement · Irys Devnet

> Historical experiment. These instructions are outside the hosted release. [Hosting](../../docs/VERCEL.md) · [Decision record](../../docs/CONNECTIVITY.md)

This tool adapts [Vigiver's publisher](https://github.com/AndresChanchi/vigiver/tree/main/tools/irys-publisher) for Cardano Preprod. Arbitrum Sepolia (421614) pays only for the static distribution. There is no guarantee of Devnet retention. Keep a copy of the exact release and both journals. Never copy a password, mnemonic, Google secret or provider key into the site.

## Distribution

Use the in-repository publisher directly; no external Python installer is required. Export `VITE_GOOGLE_CLIENT_ID` with the public Web client ID. Check the [public configuration](../../docs/PREPROD.md) first. The standalone public build pins the documented Sapphire and V2 references, uses Koios and rejects frontend-local dotenv files. Only use a dedicated testnet Foundry keystore. Stop the preview before building. This builds the site again and inventories the callback, index and assets. It does not require a relay.

```bash
mise install node@26.14.0
(cd tools/irys-publisher && mise exec -- bun install --frozen-lockfile --ignore-scripts && mise exec node@26.14.0 -- node --test test_item_id.mjs test_signer.mjs)
export IRYS_ACCOUNT=vigiver-irys
export IRYS_ADDRESS="$(cast wallet address --account "$IRYS_ACCOUNT")"
export IRYS_BUILD_DIR="$HOME/merchant-tools/irys-release-$(date +%s)"
export VITE_SPONSOR_URL=''
P=tools/irys-publisher/publisher.py
python3 "$P" build "$IRYS_BUILD_DIR"
python3 "$P" prepare "$IRYS_BUILD_DIR"
```

Inspect the network, receiver, account, source revision, inventory and costs. Choose a maximum in wei for each operation. If the existing balance covers the quote, skip funding. Funding deposits test ETH, with a journal created before broadcast. For an uncertain deposit reconcile its existing hash. Never automatically retry an uncertain upload or delete a journal to force a second attempt.

```bash
python3 "$P" fund "$IRYS_BUILD_DIR" --max-wei "${FUND_CAP_WEI:?review funding cap}"
python3 "$P" reconcile
python3 "$P" upload "$IRYS_BUILD_DIR" --max-wei "${UPLOAD_CAP_WEI:?review upload cap}"
python3 "$P" verify "$IRYS_BUILD_DIR"
```

Verification checks every file including its SHA-256 and MIME type. The resulting URL includes a trailing slash. The publisher must never serve journals, metadata or the repository.

## Origins and private data

Google sign-in uses the actual manifest path. Verify the published release, then configure the exact HTTPS JavaScript origin and the full callback URL ending with /MANIFEST_ID/auth/callback.html in the Google Web client, subject to Google's domain policies. Use the trailing slash when opening the application. Test the real OAuth redirect before distributing the link. A new manifest changes the callback URL. Do not change the OAuth client ID for an existing recovery code.

Shared paths do not isolate browser storage. On gateway.irys.xyz and testnet-gateway.irys.xyz Google payment keys and demo buyer keys are held in memory only. Reloading requires recovery for the Google address and loses temporary demo buyers. Never enter a valuable secret on a shared gateway. Browser journals are visible within the same origin. Use a separate browser profile and disposable Preprod accounts only. Shared-origin risks remain including access from other same-origin windows. For stronger isolation use a dedicated origin. The invitation tool is hidden on shared gateways. Sapphire is independent of that tool.

See [Sapphire](../sapphire/README.md) for the 100 tADA public option. Deploy and verify before building the release. The older V2 flow below remains available.

## Preprod walkthrough

The default V2 reference is v2-0b425857adce2db49d4a8e7e4e4de16458420fc962526a0c0bdd39e2c6bed41e.1. An explicit SPONSOR_POOL overrides the default. Keep VITE_SPONSOR_URL empty. The legacy operator remains optional. A funded participant opens Support and creates a private invitation. Save it before approving the 7 tADA transfer. Deliver it privately after confirmation. It is a bearer key, so the first person to spend it wins. Never reuse the address. An empty account redeems the invitation under Get test funds, then requests the separate 24 tADA grant. An existing account with separate collateral and spendable change skips the invitation. Review all transactions. One grant consumes 25 from the pool. Remaining executor change depends on fees. A valid transaction leaves collateral unspent.

New Google device accounts display a private MS1 recovery code once. It contains key material. Store it in a password manager, never in chat, a link or a screenshot. Google login is not a cryptographic second factor against someone who learns both the secret and the account identifier. Existing device keys remain non-exportable. The code recovers the same payment key with the same Google client and subject. Local drafts, invoice history, avatar keys and prior device-only keys do not sync. Preserve original site storage.

## Privacy experiment

The offline membership test uses libsodium Ristretto255 and a Fiat–Shamir Schnorr OR proof over a trusted ordered roster. It demonstrates knowledge of one secret without identifying the member. It does not validate an OIDC token, issue credentials, prevent Sybil identities, hide on-chain payment addresses or authorize funds. A verifier must issue and consume unpredictable single-use challenges. The test uses fixed fixtures. The experiment is unaudited and deliberately disconnected from payment signing.

## Historical release installer shortcuts

At implementation revision `3f3c479`, the external helper supported the following shortcuts. For later commits use the direct publisher above. Set IRYS_ACCOUNT, IRYS_ADDRESS and a new IRYS_BUILD_DIR as above. Run the dependency setup above once. Use the same directory throughout.

- `python3 "$C" irys-plan` builds once and quotes the frozen inventory. It sets no spending limit.
- `python3 "$C" irys-fund` prompts for a maximum including gas in wei. Skip if depositWei is zero. Use `irys-reconcile` for a pending deposit.
- `python3 "$C" irys-deploy` asks for the upload limit in wei, uploads after confirmation and verifies the public files. Use `irys-verify` alone if propagation is delayed.
- Open the verified URL with the final slash. Register the actual loaded origin and callback path in Google, including any manifest-specific CDN origin you use. Test a fresh login, a copied invoice and a reload on #treasury. Browser storage is separate across origins.

The distribution contains the app shell, lazy chunks and OAuth callback. Only hash routes are supported. External browser requests to Google, Cardano providers and Sapphire still require internet connectivity. Devnet is for testing.

## Read-only gateway recovery

Use the original frozen directory, not a new build:

```sh
python3 tools/irys-publisher/verify_release.py "$IRYS_BUILD_DIR"
```

This checks an existing complete journal or a pending manifest with all item IDs, verifies bytes and MIME from the effective gateway URL and records the actual OAuth origin/callback in a sibling `.gateway-check.json`. A partial journal is diagnostic only; the tool does not fund, upload or alter upload journals. Direct item visibility alone is not a working manifest. `browserAcceptance` stays false until independently tested. An existing `*.release.json` remains untouched.
