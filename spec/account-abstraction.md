# Private authentication and programmable authorization

The target authorization policy is proposed. Implemented components include
browser signing, recovery codes for new Google keys and a fixed test sponsor.
The Ristretto255 proof and campaign nullifier are isolated tests. They neither
prove a Google JWT nor restrict withdrawals from the faucet. See [current scope](../docs/PREPROD.md).

Google/OpenID login, zero-knowledge proof verification, session authority,
financial root policy and sponsorship are separate capabilities. Conventional
wallet access remains independent. A session is never unrestricted merchant
authority. Explicit delegation binds account, network/deployment, operation,
asset, maximum exposure and expiry; transaction witnesses bind the final body.
Root rotation and recovery require their own configured authorization.

## JWK oracle

Lit Protocol v3 (Chipotle) is selected for an executable oracle experiment,
not custody or per-user login. Its immutable Action fetches the fixed Google
HTTPS JWKS, rejects malformed or oversized key sets, normalizes them and
signs a time-limited snapshot. No user provides a Lit credential. An operator
funds scoped execution; keys never appear in the public frontend. A separate
publisher submits the signed snapshot to Cardano and pays ADA fees. Lit
Triggers is the scheduled execution target; actual publishing is a separate
integration and requires a funded Cardano payer.

The registry must authenticate its singleton, configured oracle public key,
deployment identity, issuer and encoding version. Monotonically increasing
observations, bounded freshness, finite validity intervals and unique sorted
key identities prevent stale updates and malformed states. Same observation
cannot update twice. Refresh with new observation may retain the same keys.
Key removal and session revocation semantics must be explicit. No automatic
fund migration is needed when JWKs rotate. An unavailable oracle fails closed
for new social authorization and must not prevent independent root recovery.

Oracle trust includes HTTPS source authenticity, execution environment,
attestation/governance, correct Action code and authorization of the oracle
key. A valid oracle signature is not an independent zkTLS proof. Lit does
not control merchant treasury keys. No user BYOK. Base is internal to Lit.

## Proof acceptance

The proof must constrain RS256 against an authorized JWK commitment, bind
the decoded payload and claims to the exact signed JWT bytes, bind its nonce
to the session credential and expiry, check issuer/audience and JWT expiry,
and bind the stable account identity to the appropriate private claims/salt.
Reject algorithm confusion, invalid encodings, wrong keys, wrong claims,
mismatched nonce, expired sessions and cross-deployment replay. The session
key must sign the Cardano transaction. Public proof inputs must be checked
against the authenticated registry and account. Do not publish JWT, email,
subject or salt. A changed circuit requires new compatible proving and
verification artifacts and review of setup assumptions.

## Upstream reference and acceptance gate

Reference: https://github.com/eryxcoop/zklogin-aiken/tree/315893c64eb782634906992d47191489eb0f01c8

Static review found no demonstrated binding of RSA key to authorized JWKS,
decoded payload to signed bytes, extracted nonce to derived nonce, or complete
issuer/audience/JWT-expiration checks. These are review findings, not an
experimental exploit or formal audit. Do not enable the upstream verifier
to control funds until the required negative proof tests pass. Preserve
upstream licensing and provenance when reusing code or artifacts.

Acceptance: real Lit signed snapshot verified independently, authenticated
registry update and replay rejection on Cardano, corrected proof negative
tests, session transaction and independent recovery, sponsored collateral
and fees, and actual Preprod execution. Prover isolation, salt recovery,
action identity, key rotation and resource cost require separate verification.
