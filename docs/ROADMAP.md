# Settlement release path

## December 13 checkpoint

See [release and verification](RELEASE.md) for the current implementation evidence. The external installer’s fast `all` gate is not the mandatory full Yaci release check. The browser fixture is not real hosted OAuth. Irys can be verified independently and is optional for submission.

- Verified the deployed sponsor, [first grant and subsequent mint](PREPROD.md#verified-payout).
  Browser automation uses fixtures. The operator also tested a new account on Preprod.
- A local [campaign contract](../tools/sapphire/README.md#campaign-lab) verifies
  anonymous membership and reserves one input per credential. Before any rollout,
  design enrollment, sponsor EVM writes, authenticate real Preprod inventory and
  handle failed submissions. A reservation is not proof of payout.
- [Irys ec805da](IRYS.md) passed 58 asset checks and the maintainer completed Google sign-in.
  Check the new provider path on the published origin, recover the same MS1 address,
  verify a payout and connect Brave and Eternl. Anonymous public access remains restricted.
- Test two recipients racing for one output and recovery from a lost response.
  Before public scaling, implement abuse resistance. The membership experiment
  has no issuer-backed enrollment or persistent enforcement in this faucet.
- Browser recovery with MS1 covers new keys. On-chain session delegation,
  rotation and recovery of a programmable smart account remain separate work.

## Preprod acceptance

- Rebuild with the pinned toolchain. Verify the six ledger records with
  `just verify-preprod`. Match derived script identities against the README.
- Require `just build` and `just test` on the actual release tree. Inspect the
  integration output for the merchant lifecycle and local faucet test.
  A skipped ledger suite or a machine unable to start the node is incomplete.
- Run `just frontend` and inspect the four receipts without wallets. In two
  isolated Eternl profiles issue and fund an order, refresh, settle and
  withdraw. Repeat with an expired open order and a funded refund. Confirm
  no second submission on reload during an ambiguous provider response.
- Use empty, test-only actor vaults. Start with one round. Compare submitted
  hashes, on-chain outputs and remaining collateral before additional runs.
- Keep the exact signed release SHA, deployment references and pitch together.
  Recheck the public repository and registration before submitting.
  A static upload is optional. Publish only the generated public bundle.

## Payment operations

The reference checkout is single-key and one active order per workspace.
To progress to concurrent invoices, index each intent by policy and marker,
each lot by output reference and each external action by expected hash.
Add rollback-aware confirmation depth, rescans and wallet-level UTxO
reservations. Acceptance requires parallel funding, independent refunds,
conflicting spends and reorg recovery without lost or duplicated balances.
Cross-device disappearance alone is never evidence of a payout.

Implement recipient-scoped sponsorship separately from privileged keys.
Quote and bound network fees, minimum ADA, collateral exposure, number of
actions, total subsidy and validity window. Add dry-run and emergency stop.
Prove that an untrusted request cannot change payees or consume treasury
authority. Export accounting records by asset unit without floating point.

## Private services and identity

Public reads need availability. They do not need a secret. A static build
may include deployment IDs and public addresses. API credentials belong to
the caller or a separate, restricted execution environment. Frontend
configuration is public even when a build service masks its input.

Compare an attested container and a threshold signer with the same public
fixtures. Measure cold start, cost per successful execution, retries,
key rotation, failover, auditability and access to testnet resources.
Before provisioning a secret, verify the artifact digest, attestation,
upgrade authority, egress policy, rollback protections and revocation.
A TEE does not make the remote data source truthful. Threshold signing
does not by itself conceal arbitrary API credentials. Keep the local
operator and alternate indexer paths usable.

The separate JWK experiment requires a pinned deployment domain, one-shot
seed, approved compressed oracle key, singleton initialization, refresh
and replay tests on a ledger, key rotation through explicit migration and
consumer pinning. Never expose an unrestricted signing endpoint. Prove
issuer, audience, nonce, time, session binding, nullifier and revocation
before connecting private login to spending. Require root approval and
bounded delegation for recovery. Do not put a JWT or email on chain.

## Treasury and production

The [treasury experiment](../spec/finance.md) implements isolated fully funded vouchers, an internal constant-product exchange, individual pools and explicit two-way distributions. A separate validator supports fixed-term bilateral test loans. A signed withdrawal can also split a single settlement. Minswap V2 is read-only. Preprod acceptance, routed swaps and unattended distributions remain open.


Add transferable backed credits only after proving issuance, redemption,
liability conservation and insolvency stops by asset. Introduce a DEX
adapter after adversarial quote expiry, exact input, minimum output,
slippage, rounding and recipient tests. Never assume MS-TEST is a stablecoin.
A fiat or card bridge needs a separately authenticated settlement event,
reversal policy and legal assessment.

For upgrades deploy versioned scripts beside the old deployment, pin the
new manifest, simulate migration, verify balances, require the configured
quorum and preserve exits for unconverted positions. A UI rollback does
not roll back consumed UTxOs. Before real funds require independent audits,
multisig operations, key recovery drills, incident response and a small
exposure cap. A second chain needs independent finality, replay-domain
and reconciliation tests before shared accounting.
