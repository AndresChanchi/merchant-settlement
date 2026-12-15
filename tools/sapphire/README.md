# Sapphire Testnet and Cardano Preprod

> The hosted release targets Vercel and Cardano Preprod. Historical Irys instructions describe a separate build. [Hosting](../../docs/VERCEL.md) · [Decision record](../../docs/CONNECTIVITY.md)

This is a public experimental faucet. Use only disposable test funds. Every 100.3 tADA UTxO is a public ticket. Anyone can request a signature for any recipient, including every available ticket. There is no registration, rate limit or Sybil protection. Start with one. Never deposit other amounts or native assets. These cannot be reclaimed with the fixed signing policy. The contract has no withdrawal function.

## Existing deployment

See [deployment evidence and funding checks](../../docs/PREPROD.md).
Run `python3 -B tools/sapphire/status.py` from the repository after installing
dependencies. This checks the deployed contract with a synthetic witness
and counts indexed eligible Cardano outputs. It never signs a deployment,
funds the faucet or changes local deployment records.

## New deployments only

Keep the same C as the installer. Install Foundry and use a dedicated encrypted testnet keystore. The default alias is vigiver-irys. No private key goes into any VITE variable. The same EVM address has separate balances on different networks.

```bash
export SAPPHIRE_ACCOUNT=vigiver-irys
cast wallet address --account "$SAPPHIRE_ACCOUNT"
python3 "$C" oasis-plan
```

Obtain Sapphire Testnet TEST from the [Oasis faucet](https://faucet.testnet.oasis.io/) if needed. Only the deployer needs TEST. Check the public address and estimated gas cap, then explicitly deploy once.

```bash
python3 "$C" oasis-deploy
python3 "$C" oasis-verify
python3 "$C" serve-public
```

The deployment command uses Foundry, checks chain ID 23295, stores the signed transaction hash before sending, and never automatically broadcasts again. A pending or uncertain result needs oasis-verify. Keep the deployment journal under the repository Git directory. The verifier compares runtime code against the local compiler output, checks a synthetic Ed25519 witness and saves the public contract and signing key locally. Rebuild after verification. The installer supplies VITE_SAPPHIRE_CONTRACT and VITE_SAPPHIRE_PUBKEY for public builds. The old VITE_SPONSOR_URL relay stays disabled in that mode. No server runs on your machine after publishing.

## One public test

1. Sign in with a funded Preprod wallet. Open Support the fund. Check the Sapphire address in the transaction against oasis-verify. Review the transfer of exactly 100.3 tADA, plus the funding transaction fee. Wait for confirmation.
2. In a clean browser, sign in with Google and keep the recovery secret private. Choose Get test funds, then Receive 100 tADA. Approve the sponsored fee. The recipient signs no input and pays no gas.
3. Confirm receipt of outputs of 95 and 5. The second output supplies future collateral. The browser verifies the pinned Ed25519 signature over the exact Cardano transaction and submits directly to Preprod. Another caller may win a race. Check transaction inclusion before taking further action.

The original V2 pool pays 24 per claim with its previous quota and is never migrated. The new treasury uses a key controlled by Sapphire confidential state. Its trust assumptions include the Oasis network, TEE, randomness, RPC availability and Cardano provider. The recipient key hash, input and amount are public. No Google token or recovery secret is sent to Oasis.

The Ristretto255 OR proof and scoped nullifier run separately in the identity lab. The in-memory verifier rejects a second use in the same campaign. Persistent consensus over spent tags, issuer registration and proving a Google JWT remain future work. No ZK authorization is claimed for this faucet.

## Campaign lab

Run `cd tools/sapphire && forge test --match-contract CampaignTest -vv`.
The files under test/ are isolated from the deployed signer. The public
witness function remains open. Deploying a separate gate cannot restrict
calls to that existing contract.

The lab ports the two-member OR proof to BN254 G1 for EVM precompiles.
Ristretto proofs and keys are incompatible. The domain commits to the
chain, contract, campaign and both public keys. A member proves the same
secret generates one public key and a stable campaign tag on a second base.
The challenge commits to the fixed Cardano payment body. Storage rejects
a second reservation for the same tag or the same input. This experimental
construction and its hash-to-curve procedure are unaudited. The deterministic
test prover uses public constants. Never use it with a secret.

The model assumes independently enrolled keys. It does not establish
unique people, validate a Google identity, check that a Cardano input
exists, sign a transaction or provide gas. An invalid input can waste a
reservation. A real deployment needs a fresh signer that only honors
finalized reservations, safe reconciliation and sponsored writes. Read-only
calls cannot persist nullifiers. Do not fund this experiment.
