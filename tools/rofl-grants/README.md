# Merchant Settlement · ROFL grant rehearsal

> Historical experiment. These instructions are outside the hosted release. [Hosting](../../docs/VERCEL.md) · [Decision record](../../docs/CONNECTIVITY.md)

**Testnet experiment after the deadline. No public deployment is claimed.** The [full competition tree](https://github.com/AndresChanchi/merchant-settlement/tree/a0c7cec1cfec86b276f5835b082666ad8496cd08) records the local 12:55:33 COT snapshot on December 13, 2026. Its timestamp does not prove a remote upload time. [Compare later work](https://github.com/AndresChanchi/merchant-settlement/compare/a0c7cec1cfec86b276f5835b082666ad8496cd08...main). This experiment adds operational tooling only. No Aiken, treasury, Google derivation, MS1, CIP-30, sponsor contract or previous release changes.

## What is being tested

A new Google user with zero UTxOs requests 100 tADA without a wallet extension, API credentials or pre-existing collateral. The existing sponsor signs an exact Cardano payment. The adapter protects the operator's provider key and limits transport. It cannot generate sponsor signatures. This is an isolated grant trial. It deliberately cannot handle normal merchant payments, arbitrary CIP-30 writes, contributions or DeFi evaluation. **Do not switch the entire public dApp to this endpoint.** The local preview selects the existing public Blockfrost mode for the whole session. Use it only for the grant.

Read [the decision record and reusable design](DESIGN.md) for alternatives, threats, cost and release gates.

## Reproduce on Debian under WSL2

Run in the repository root. Keep the launcher outside Git. Reading the docs, installing the binary and testing require no account. Use the project's Python environment with cryptography and Playwright. Docker Desktop with Debian WSL integration or a working Linux Docker daemon is needed later. Confirm Linux amd64 builds with Docker. The bootstrap also supports the Linux arm64 CLI. Only x86-64 execution was tested.

```bash
cd "$HOME/projects/merchant-settlement"
source "$HOME/merchant-tools/.venv/bin/activate"
export R="$HOME/merchant-tools/merchant_rofl.py"
python3 "$R" install
export PATH="$HOME/merchant-tools/oasis-0.25.0/bin:$PATH"
oasis --version
python3 "$R" doctor
python3 "$R" test
python3 "$R" plan
python3 "$R" docs
```

The official [CLI release](https://github.com/oasisprotocol/cli/releases/tag/v0.25.0) is pinned. Archive SHA-256 for Linux amd64 is `8fe7aea53e2e777cf7ee28559ab64ec5f49dc89ba4cb6ea3c449ebca6bb8dc6d`. The launcher checks the archive and extracted executable. It does not use sudo, modify shell profiles, replace existing binaries or change DNS. Its own CLI path is absolute. Export PATH again after opening another shell for the previous lab.

A missing binary explains Python FileNotFoundError. Curl 6 means resolution failed. Curl 28 means timeout. Compare Linux curl and Windows curl.exe. A 401 on anonymous Demeter confirms reachability. Sapphire GET may return 405 because JSON-RPC uses POST. A 200 on OPTIONS does not establish that a browser can read the actual response. DNS tunneling on compatible Windows versions needs WSL-generated resolv.conf. Review [Microsoft troubleshooting](https://learn.microsoft.com/en-us/windows/wsl/troubleshooting) before editing any files. Save work before a WSL restart. Only public binary downloads and public receipt reads have Windows fallback. The Oasis CLI, Docker daemon and private Demeter check need working networking in their own environments. Never pass secrets to curl.exe.

## Review and sign the additive patch

```bash
python3 "$R" apply
git show --stat --show-signature HEAD
git diff HEAD^ HEAD -- on-chain off-chain tools/irys-publisher
python3 "$R" market
```

The last diff should be empty. The command checks a signed main HEAD, empty index, matching integration files, new destination and passing tests. It stages only listed paths under tools/rofl-grants and runs git commit -S. If signing fails, inspect git diff --cached. Complete the same signed commit on those paths once. Do not rerun apply on an existing directory. No git push. Tests directly from the repository can also be run with:

```bash
python3 -IB -m unittest discover -s "$PWD/tools/rofl-grants" -p 'test_*.py' -v
```

## Create the operator identity separately

```bash
python3 "$R" wallet
oasis wallet show merchant-rofl
python3 "$R" balance
```

Skip wallet creation if that dedicated account exists. Store any recovery material offline. Never paste wallet output with recovery data into a ticket. Use the [Testnet faucet](https://faucet.testnet.oasis.io/) with the public address and confirm **Sapphire Testnet** balance. The CLI account is independent from the previous Foundry deployer, the Arbitrum funding account and the Google recipient. Avoid key exports. Review actual stake and fees. Do not proceed if the network, account or displayed cost is unexpected.

## Build and pin the container

```bash
docker info
python3 "$R" image
```

Use a new tag on a public OCI repository you control. The command builds linux/amd64 with a restricted Docker context and runs the gateway tests during build. The image contains the gateway and public test vectors. No secret file is needed. The Debian base tag and apt package versions can change. Record the final digest, audit the image and pin base packages before any production use. Publishing the **container** is a separate manual, externally visible operation. Inspect the exact docker push and docker image inspect commands printed locally. Use a registry with anonymous pulls and confirm public pull works. Do not share a registry token. This does not host the frontend.

```bash
python3 "$R" init
```

Supply the immutable image reference ending in @sha256 and 64 hex digits. The tool pulls that digest and compares /app/gateway.py with the reviewed source. File equality is a partial check. Inspect the entry point, layers and dependency provenance too. The CLI creates ~/merchant-tools/rofl-merchant-preprod outside this checkout. Preserve this directory, the account and the encrypted manifest. Its Compose file has one public port, one named volume and a secret reference. Validate the volume is writable by UID 10001 before paying for a rental. Check the container actually runs a fresh DB after first start.

## Register, measure, encrypt and rent

Run each command separately. The launcher asks for explicit confirmation before each transaction. Do not pipe a list of confirmations.

```bash
python3 "$R" register
python3 "$R" build
python3 "$R" policy
python3 "$R" secret
python3 "$R" update
python3 "$R" deploy
```

1. Register only on testnet/sapphire. Capture the public app ID and receipt. The initial registration does not authorize a working workload yet.
2. Validate Compose and build the ORC. Independently review the image digest and local identity. Keep the ORC and its SHA-256. A scheduler app ID is not your app ID.
3. Review the policy and admin. Submit the measured policy. Compare the exact set of allowed enclaves from the chain to the single local identity. Stop if a debug setting or extra identity is present.
4. At the hidden prompt enter a dedicated low-quota **Demeter Preprod Blockfrost port key**, without a URL. The checker sends it only to the fixed Demeter HTTPS host in project_id. Genesis must identify network magic 1. The CLI encrypts the key from stdin for the registered app. Check that the value is absent in plaintext. No OAuth secret, MS1, private signing key or personal Koios token belongs here.
5. Update the encrypted configuration. The local update marker binds the resulting manifest bytes. Do not edit the manifest between update and deploy.
6. Deploy publishes the ORC through the CLI and rents one hour. The launcher checks the OPF playground_short offer, capacity and an observed price at most 5 TEST/hour before invoking the CLI. This is a preflight check, not a binding all-in spending cap. Review the final quote plus fees. The official CLI can upload the bundle before final rental approval. No automatic top-up.

Registration and rental create attempt markers before invoking the CLI. If a command is interrupted, stop. Inspect rofl.yaml, the wallet history, the explorer and the machine status. Never clear a marker merely to retry. If app.id was not written after confirmed creation, recover it from the verified creation receipt and compare it with the manifest before restoring it. If the on-chain state and local files disagree, preserve both for investigation.

## Verify before using an address

```bash
python3 "$R" status
python3 "$R" probe
python3 "$R" preview
```

Wait for registration of a live replica, DNS and TLS. Status checks policy and replica presence and derives port 8080 from CLI machine output. Compare the machine, admin, instance, expiry, ORC digest and provider to your records. This is not a complete independent hardware attestation or cryptographic pin of the HTTP session to the reported replica. Probe uses a simulated localhost document in Chromium with real HTTPS requests. It expects a funded first page. No signing. The preview builds an archive of signed HEAD in a temporary directory using the pinned public client from irys-grants-256ce5a9e5af. It trusts that archived mise configuration for the local build. Only run on reviewed code. It does not reuse or overwrite Irys journals. No change is required to the public Google origin for localhost:5173 if already authorized.

1. Open http://localhost:5173/ in a clean browser profile without an injected wallet. Sign into a test Google account. Preserve the private MS1 recovery code offline. Use a **new test address** for a zero-balance trial. Do not replace an account holding funds.
2. Confirm the displayed address and a verified zero balance. Confirm there is no provider-token prompt. Select the 100 tADA Sapphire help, not the separate V2 pool.
3. Review 95 and 5 tADA to the same expected address and a sponsor fee of 0.3 tADA. Approve once. Stop if any value or recipient differs. Capture the public hash. Do not approve another request after a timeout.
4. Confirm inclusion, account refresh and both outputs. Stop the preview with Ctrl+C after verification. Check independently with the command below. Provide only public data.

```bash
python3 "$R" receipt
```

Receipt asks for a public transaction hash and expected addr_test1v address. Only the hash is sent to Koios. It checks transaction and block agreement across tx_info and tx_cbor, Ed25519, the hash, fee and exact plain outputs. This is independent indexing evidence, not a consensus proof or proof of current spendability. The historical receipt in test_gateway.py is a regression vector, never a transaction to rebroadcast. Record a distinct new receipt. On DNS failures or index lag repeat reads only.

## Stop and recovery

No automatic renewal is included. Check actual expiry. Do not renew a failed machine just to debug a configuration. Do not log the secret, sensitive request bodies or local browser storage. If exposed, revoke the Demeter port first. Prepare a replacement under a new app or a reviewed encrypted update. Environment-based changes require a restarted or redeployed workload and new probes. Keep an audit trail of prior public hashes. Do not destroy the only recovery material.

The current Irys publication and its callback remain untouched. Only localhost origins are admitted. A future release needs a dedicated grant wiring change or separately reviewed full-provider routes, the exact new Datasprite origin, public inventory verification and real Google, recovery, Brave and Eternl acceptance. Do not publish the local preview. Never publish the fixtures.
