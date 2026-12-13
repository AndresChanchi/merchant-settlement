# Signing and checking a Preprod registry

Build from the repository root with `mise exec -- just build`. Test with
`mise exec -- just test`. The registry integration test requires a local Yaci
instance and uses a synthetic RSA modulus and a disposable signing key.
Only the operator path reads Google JWKS. The contract authenticates the
oracle statement. It cannot attest to TLS or authorize a Google user.

## Independent operation

The companion CLI merchant_preprod.py runs the following steps from main.
The repository also supports direct execution from off-chain via
`node --import ./scripts/role-demo/resolver.mjs scripts/registry/operator.mjs status`.
Set MS_REGISTRY_DIR to a private, backed-up directory outside the worktree.
For address, init and refresh the wrapper sends a small JSON object containing
words (array) and password over an inherited anonymous pipe named by MS_PIPE.
Never pass signing material as command arguments or frontend configuration.

1. Run lab to reproduce Plutus mint, refresh and rejection tests independently of a provider.
2. Run oracle-key once. Back up the encrypted secp256k1 oracle.pem and journal
   privately. A lost authority requires explicit migration. This key never pays fees.
3. Run registry-address with a dedicated disposable test wallet. Transfer two
   separate ADA-only outputs of 20 and exactly 5 tADA to this address. The latter
   is collateral. Check the address and network in a trusted wallet.
4. Run registry-init. Check the network, outputs, policy, fee and key before
   typing the displayed phrase. The singleton permanently reserves 5 tADA.
   Cancel before signing if anything differs. Record the printed hash.
5. Run verify-registry after indexing. On timeout use status and check the hash
   independently. Never delete the pending journal or repeat an ambiguous send.
   If a submission expired unseen, reconcile the seed and script UTxO before
   any manual recovery. An expired snapshot can prove deployment only.
6. Run registry-refresh with the original authority and separate payer inputs,
   then verify-registry again. Anyone can publish a signed update under the
   contract. This CLI combines the oracle and publisher for test purposes only.
7. Set SPONSOR_POOL to the real community seed (lowercase tx hash, dot, index).
   Run verify-pool, then evidence to check both current instances. Review the
   generated README and JSON before signing a documentation commit. Evidence
   is a point-in-time provider observation. Check a second provider before release.

A production client must pin the expected domain, policy, key and marker
independently of the journal, verify time bounds and reject expired data.
Public ID-token login remains device-bound. Keep the account origin stable.
Never host legacy Drive credentials in a public build. The next identity step
is a proof binding issuer, audience, nonce, private subject and session key
to the current registry, with expiry and replay protection. No proof verifier
or cross-device Google smart account is implied by publishing a registry.
