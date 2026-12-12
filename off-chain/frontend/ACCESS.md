# Merchant Settlement • identity and interactive roles

The navbar opens Google Identity Services in popup mode. Use a Web client, set VITE_GOOGLE_CLIENT_ID and register http://localhost:5173 as an authorized JavaScript origin. Use the same client ID and hostname on subsequent visits. Never put a client secret, service key, provider token or wallet mnemonic into VITE variables. A signed ID token is checked locally against Google JWKS, issuer, audience, nonce and expiry. No token-endpoint exchange occurs. Google and the loaded client script are trusted for this login.

Select the original discoverable PRF passkey after signing in. Only new accounts should register one. Credentials are scoped to the relying party hostname. A different client, Google subject, passkey or derivation version changes the address. The address pin is a local warning. There is no cloud backup or key rotation. Use a dedicated HTTPS origin for hosted tests. A malicious script in the page can obtain key material or invoke signing. Keep only small disposable Preprod balances. This enterprise payment credential is distinct from the old Pocket native script address. There is no implicit migration.

## Modes

* Practice uses local Ed25519 signatures over a practice-only domain. Choose a role, change the amount and approve the steps. The other participants are simulated. Without login, an ephemeral practice key is generated. Google sessions derive a separate practice key. This is not a ledger receipt.
* Recorded receipts inspect historical transactions and never move value.
* Operator Preprod uses three separate funded test actors on loopback. Run actors-init once and serve-live. Follow scripts/role-demo/README.md for funding and preparation. The local runner signs its own operations. It does not use the visitor's keys. Never expose its ports to the public. No automatic restart, blind retry or automatic funding.
* Personal Preprod uses the account dialog and Connect to workspace. Supply test ADA with separate outputs for seed, fees and collateral, and the correct test asset for the customer. Inspect the address, values, outputs and collateral before approving. The Mesh adapter accepts one reviewed body hash, checks fees and network, and signs locally. An optional browser wallet remains available. A pending submission must be reconciled with its provider.

The social sign-in and PRF flow are separate from the experimental ZK validator. This app does not prove JWT validity in Plutus. A desktop or mobile-width browser still needs a compatible passkey provider. The static practice mode works without a backend. Real Preprod operations require an available indexer and submitter. The optional local Windows DNS fallback applies only to the Koios hostname and keeps TLS verification enabled.
