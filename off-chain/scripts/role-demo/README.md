# Real Preprod role demonstration

> The hosted release targets Vercel and Cardano Preprod. Historical Irys instructions describe a separate build. [Hosting](../../../docs/VERCEL.md) · [Decision record](../../../docs/CONNECTIVITY.md)

Local-only, three distinct managed test wallets, never user wallet keys. The
selected role's actions are explicitly requested by a demo visitor; all other
roles are executed by the local runner. The ledger remains authoritative.
Three rounds of 10,000 MS-DEMO are allowed. The test token has no fiat value.
The runner is NOT a production service or public Irys endpoint. Do not expose
port 5174, the Vite dev server, or private files outside loopback.

From repository root, first build and run the pure state machine tests:

```
mise exec -- just build
mise exec -- node --test off-chain/scripts/role-demo/*.test.mjs
( cd off-chain; read -rsp 'Demo vault passphrase: ' DEMO_WALLET_PASSWORD; printf '\n'; export DEMO_WALLET_PASSWORD; mise exec -- node --env-file-if-exists=frontend/.env.local scripts/role-demo/server.mjs init )
```

The init command generates dedicated mnemonic wallets once, prints public
addresses only, and saves them encrypted with scrypt and AES-256-GCM in `.role-demo.local` (mode 0600). Keep the file
private and never use these keys on mainnet. The companion `.role-demo-state.local`
contains public transaction IDs and pending state. Do not delete either file
while funds remain or a transaction is pending. Neither file belongs in Git.

Start the runner in one terminal:

```
( cd off-chain; read -rsp 'Demo vault passphrase: ' DEMO_WALLET_PASSWORD; printf '\n'; export DEMO_WALLET_PASSWORD; mise exec -- node --env-file-if-exists=frontend/.env.local scripts/role-demo/server.mjs serve )
```

Start `mise exec -- just frontend` from repository root in another terminal.
Open http://127.0.0.1:5173, Developers, connect the funded operator in Eternl,
and choose Fund all three wallets. The funding transaction creates nine ADA-only
outputs totaling 90 tADA, plus the network fee. If the provider cannot verify
empty addresses, use the public addresses and exact output values printed by
init and fund manually; never repeat an ambiguous transfer. Once indexed,
click Prepare live demo. It initializes separate Settings, mints demo assets
and creates the authenticated merchant with the managed wallets. No wallet
prompt for these steps. Then return to Explore and choose a role. Never use
this service with personal or production assets.

Each write journals its hash before submission; unknown outcomes stop the
machine. Reconcile before resuming. A stopped process leaves the public journal
for recovery. A stale lock after an abrupt kill must be inspected (PID) before
removing only the lock. An expired invoice is not automatically retried; use
the protocol API's refund/cancel path to recover it before another journey.
The process has a per-transaction fee cap of 2 tADA and fixed recipients;
no arbitrary tx signing or mint APIs. No public service authentication or
multi-tenant isolation is provided. This is an operator-funded demo, not
production delegation or transaction sponsorship. Irys can host the browser-only flow. This local actor runner stays on loopback. See [public funding](../../../docs/PREPROD.md).

## Bounded automation

Use `inspect` to read the next eligible action and `sweep` to perform at most
one eligible action on the local actor journal. Stop the server first. These
commands share its lock and require the vault password. With no Demeter
key the runner reads public Koios. Wait for indexing before continuing.
The runner can settle a funded invoice with over 60 seconds left. Once
expired it can refund the customer or cancel an open order. It cannot infer
success from absence. Use reconcile for pending work. Reconciliation no
longer drives new signatures. Run Resume separately when appropriate.

Only dedicated Preprod demonstration actors are supported. The local
process unlocks all three keys. Its HTTP controls are loopback-only, with
an exact Origin check on commands. Any trusted script on that origin can
control the test actors. Do not expose these ports, run in shared profiles,
or use production keys. No hosted scheduler or remote attestation is supplied.
