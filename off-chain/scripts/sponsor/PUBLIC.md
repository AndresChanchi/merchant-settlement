# Public Preprod grants

The existing V1 pool remains usable with its original policy, a permanent 10 tADA floor, 13 per ticket, 12 paid (7 + 5) and two grants per payment key. V2 is a separate script and NFT. Its reference starts with `v2-`. Creation reserves 10 plus 25 per ticket, up to 40 tickets over its lifetime. Each grant pays 19 + 5 and releases 1 for the executor. Four grants per payment key are allowed. Any account can add tickets or execute an eligible grant. New pools never move an old pool's funds.

The merchant demo budgets 5 for the buyer, 5 for the merchant anchor, 6 for the invoice and a separate 5 for collateral. A 24 tADA grant leaves 3 for fees and change. This is a planning figure. Coin selection and fees depend on the UTxOs and network. A buyer needs the merchant's matching MS-TEST asset to fund an invoice.

## Operator on a persistent Linux host

Use a non-root user, the project toolchain and Python 3. Keep a single running operator per signer and persistent private storage. Run from the repository root after the release is committed.

```bash
mise exec -- just build
python3 off-chain/scripts/sponsor/public.py address
```

Create a unique password at the terminal. The command creates an independent testnet signer using Mesh, stores an encrypted copy under ~/.merchant-preprod-relay with scrypt and AES-256-GCM, and prints only the public address. Running address again unlocks the same signer. Back up this directory privately, including the transaction journals. The host can access the running signer. Never import a personal account, mainnet key or merchant key.

Use Support the fund → Fund an operator to send 20 + 5 in separate outputs to that exact address. The transfer is under the operator's control. It is separate from the validator reserve. To initialize V2, choose Create a new V2 pool and review the deposit. Record the reference after confirmation. Use the same reference everywhere.

```bash
export SPONSOR_ORIGIN='https://shop.example.org'
export SPONSOR_POOL='b078b5fa0942e5b6dd3e3a3ffb1b28f557b07bcae3db18e75b6efa71a8cc2bc1.0'
export SPONSOR_MAX_GRANTS=4 SPONSOR_RATE=4
python3 off-chain/scripts/sponsor/public.py serve
```

Replace the example origin with the exact frontend origin without a path or trailing slash. For V2 replace the entire pool reference. Koios is the default. DEMETER_API_KEY is optional on the operator host only. Keep the process running. After restart unlock with the same password. Inspect pending entries before changing hosts. Never run duplicate journals or automatically retry an ambiguous submission.

## Public HTTPS

Point a dedicated hostname at the operator host. Allow inbound 80 and 443. Keep 5175 private. With Caddy v2 installed, run in another terminal with permission to bind those ports.

```bash
export RELAY_HOST=relay.example.org
caddy validate --config off-chain/scripts/sponsor/Caddyfile --adapter caddyfile
caddy run --config off-chain/scripts/sponsor/Caddyfile --adapter caddyfile
```

Replace both example domains. Caddy proxies only POST and OPTIONS on /status and /claim. TLS setup needs working DNS, certificate issuance and persistent Caddy storage. Origin checking is a browser control. Anyone can forge an Origin header outside a browser and generate new payment keys. The in-process rate limit behind the proxy is shared. Limit the demo budget, monitor grant usage and add per-client limits at the edge before broad publication. Never put a private credential in VITE variables.

## Static app build in WSL

Set SPONSOR_POOL to the same reference in the build shell. Register the HTTPS frontend origin and its /auth/callback.html redirect in the Google Web client.

```bash
export VITE_SPONSOR_URL=https://relay.example.org
export VITE_GOOGLE_CLIENT_ID=YOUR_PUBLIC_CLIENT_ID
python3 "$C" build-public
```

Publish only off-chain/frontend/dist on a dedicated HTTPS origin. Google device keys are scoped to the browser and origin. A localhost wallet does not move to a public origin. Test /status from that origin before requesting one grant. Confirm the two exact outputs and remaining quota on Preprod. The static site uses the public ledger by default. A relay outage leaves the manual wallet route available.
