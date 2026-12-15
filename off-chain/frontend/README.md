# Merchant Settlement web application

> The hosted release targets Vercel and Cardano Preprod. Historical Irys instructions describe a separate build. [Hosting](../../docs/VERCEL.md) · [Decision record](../../docs/CONNECTIVITY.md)

## Run locally

See [Preprod configuration](../../docs/PREPROD.md) for the verified sponsor
and public Google flow. For a basic wallet build run `mise exec -- just build-frontend`
and `mise exec -- just frontend`. Select Preprod. Koios is available without
a private API key. Demeter is optional for local development. Use
`http://localhost:5173/` for a matching Google callback. Read [account access](ACCESS.md)
before changing browser profiles.

## Product flow

Explore is an explicitly labelled educational model, with no transactions.
Workspace connects to the existing Preprod Settings (the public reference is
prefilled from the developer's observed deployment and checked against the
provider), sends test tokens to a customer's address, and creates an account.
The merchant stays connected for these steps. Payments shows the next action
only; the merchant issues, the customer funds, and any payer may settle or
return funds according to the validity interval. Treasury withdraws a recorded
lot. This guided release supports a single-key account, one selected intent
and one treasury lot; the underlying protocol API is broader.

Developers holds the provider configuration, deployment initialization,
recovery, public evidence and copyable diagnostic messages. No disclosure
widgets are required. Theme and language are preferences. Short sessions can resume on
supported origins. Disconnecting does not revoke extension permissions.

## State and recovery

The authoritative financial state is Cardano, not localStorage. The retained
per-account journal is a convenience cache of public identifiers and the submitted
transaction ID/expected transition. It survives a reload to avoid duplicate
submissions after an ambiguous outcome; it is not proof of live state.
Reconcile pending IDs before any new write. An accepted transaction cannot be
undone by closing the page or clearing local data.

From a new browser/profile, Developers > Recover from Cardano reads the
specified live Settings NFT, merchant marker and optionally the active payment
marker. It checks script addresses, inline data, exact value and marker
identity, reconstructs typed datums and checks treasury lots for that account.
It does not infer a terminal outcome merely because an output is absent. It
is a recovery path for known public identifiers, not a global discovery service
or complete transaction-history index. The current release rejects multiple
recognized lots or multisig roots during recovery rather than hiding funds.
Use the protocol API for those cases. Export evidence before moving origins.

The current journal is retained during the UI upgrade; do not overwrite it or
replay an unknown transaction. Only a fully resolved transaction can advance
the guided UI. The ledger remains authoritative and builders resolve live
inputs again before use. This is not a production reorg reconciler.

## Public static hosting

Vite uses relative assets for Irys folder manifests. Explore works without a
provider or wallet. The actual financial workflow needs a Preprod chain-data,
evaluation and submission service. A public Blockfrost-compatible HTTPS relay
can be configured at build time with `VITE_PUBLIC_PREPROD_ENDPOINT` (public URL
only, no credentials or user data). It must permit the Irys origin via CORS,
limit abuse and expose the required Preprod endpoints. It holds no financial
keys and no proprietary financial state. This service is not deployed by this
release. An authenticated direct provider remains an optional developer tool;
its credential is memory-only, not bundled. Never publish a personal Demeter
key, including a URL with the key in its hostname, on immutable storage.
Before uploading to Irys, verify the production bundle and real provider /
Eternl operations on the chosen origin, then publish a hashed folder manifest.

## CIP-30 wallet-session handling

CIP-30 AccountChange (-4) invalidates an API connection. Each new write opens a
fresh authorized connection and checks network, the previously selected
payment key and account reward credential before building. A new change address
alone does not change the merchant authority if its original key remains under
the same wallet. AccountChange stops the operation and clears the session;
there is no automatic retry of signing or submission. If Eternl repeatedly
reports AccountChange, check its active and forced dApp account settings.

### Static and local modes

The default loopback option uses the keyless Preprod Koios relay. Demeter
configuration above is optional unless using the actor funding shortcut.
Start the optional runner before opening the page, or reload after starting
it. An unavailable runner leaves the recorded MS-TEST receipts accessible.
The static bundle has no relay. A credential typed into a static page is
visible to that browser. Do not use an operator secret on a public host.
