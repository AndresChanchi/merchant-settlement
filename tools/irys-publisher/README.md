# Merchant Settlement · Irys Devnet

This tool adapts [Vigiver's publisher](https://github.com/AndresChanchi/vigiver/tree/main/tools/irys-publisher) for Cardano Preprod. Arbitrum Sepolia (421614) pays only for the static distribution. There is no guarantee of Devnet retention. Keep a copy of the exact release and both journals. Never copy a password, mnemonic, Google secret or provider key into the site.

## Distribution

Use the signed release installer as C. Only use a dedicated testnet Foundry keystore. Stop the preview before building. This builds the site again and inventories the callback, index and assets. It does not require a relay.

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

Shared gateway paths do not isolate browser storage. Google and invitation entry are disabled on both shared Irys gateway hosts. Use practice on these hosts. For the full experience serve the verified files on an exclusive HTTPS origin, or run the installer with serve-public at localhost:5173. Register the exact JavaScript origin and the matching /auth/callback.html URL with the same Google client. Using a different OAuth client changes the derived account. The Google provider is still required for login. No project-operated signing service is required.

## Preprod walkthrough

The default V2 reference is v2-0b425857adce2db49d4a8e7e4e4de16458420fc962526a0c0bdd39e2c6bed41e.1. An explicit SPONSOR_POOL overrides the default. Keep VITE_SPONSOR_URL empty. The legacy operator remains optional. A funded participant opens Support and creates a private invitation. Save it before approving the 7 tADA transfer. Deliver it privately after confirmation. It is a bearer key, so the first person to spend it wins. Never reuse the address. An empty account redeems the invitation under Get test funds, then requests the separate 24 tADA grant. An existing account with separate collateral and spendable change skips the invitation. Review all transactions. One grant consumes 25 from the pool. Remaining executor change depends on fees. A valid transaction leaves collateral unspent.

New Google device accounts display a private MS1 recovery code once. It contains key material. Store it in a password manager, never in chat, a link or a screenshot. Google login is not a cryptographic second factor against someone who learns both the secret and the account identifier. Existing device keys remain non-exportable. The code recovers the same payment key with the same Google client and subject. Local drafts, invoice history, avatar keys and prior device-only keys do not sync. Preserve original site storage.

## Privacy experiment

The offline membership test uses libsodium Ristretto255 and a Fiat–Shamir Schnorr OR proof over a trusted ordered roster. It demonstrates knowledge of one secret without identifying the member. It does not validate an OIDC token, issue credentials, prevent Sybil identities, hide on-chain payment addresses or authorize funds. A verifier must issue and consume unpredictable single-use challenges. The test uses fixed fixtures. The experiment is unaudited and deliberately disconnected from payment signing.
