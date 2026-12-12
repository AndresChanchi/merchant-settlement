# OpenID JWK oracle — Lit v3 experiment

This component produces a signed snapshot of Google's public RSA signing keys.
It does not yet publish a Cardano transaction, authorize zkLogin, or verify a
proof. The action uses a fixed JWKS endpoint and rejects unknown algorithms.
SHA-256 commitments are to ASCII kid and canonical unsigned 256-byte RSA
modulus; exponent is fixed to 65537. The issuer and algorithm are fixed by v1.
The action requests a response and bounds the accepted body after receipt;
runtime HTTP limits still matter for transport-level resource use.

Signed message encoding, in order:

- ASCII `merchant-settlement:openid-jwks:v1` followed by LF.
- 32-byte deployment ID (must be bound to the actual registry/network).
- unsigned 64-bit big-endian observation time in milliseconds.
- unsigned 64-bit big-endian expiration time in milliseconds.
- unsigned one-byte key count (1..8).
- sorted pairs: 32-byte SHA-256 kid hash, 32-byte SHA-256 RSA modulus hash.

ECDSA secp256k1 signs SHA-256 of the complete message; signature is raw
r || s (64 bytes), public key compressed SEC1 (33 bytes). No EIP-191 prefix.
Expiry is capped at one hour and the remaining HTTP cache max-age. The
registry must independently check freshness and monotonicity.

Local tests: `node --test tools/openid-oracle/action.test.mjs`.
Operator smoke: `node tools/openid-oracle/run.mjs --bootstrap` (after setting
LIT_USAGE_API_KEY and ORACLE_DEPLOYMENT in the process environment).
Bootstrap proves self-consistency only. Independently approve the Lit Action
identity and pin LIT_EXPECTED_PUBLIC_KEY before normal execution. Use an
operator-only scoped key and immutable registered Action for deployment.
No credential belongs in Git or the public frontend. Execution can consume
paid Lit credits. The operator can opt out of the live smoke test; local
tests do not assert that the external service ran.

Source patterns: https://github.com/LIT-Protocol/chipotle/tree/main/examples/lit-triggers
and https://github.com/LIT-Protocol/chipotle/blob/main/examples/chipotle-primitives/lit-action-signing.js

## Cardano verification primitive

`on-chain/lib/identity/jwk_snapshot.ak` implements the same byte encoding,
signature verification and conservative finite-interval freshness predicate.
Its fixed test vector was generated and verified using Node's secp256k1
implementation, normalized to low-S. This is a test signature, not a Lit
attestation. The registry's actual mint/spend validator must additionally
authenticate its own input, continuation, immutable oracle policy and
deployment identity, and derive interval bounds from the ledger transaction.
No registry deployment or zkLogin proof verification is claimed by this step.

## Independent signer experiment

Run `node tools/openid-oracle/local.mjs` with Node 22+ to read Google's
public keys, reuse the Action codec and verify one low-S secp256k1 signature.
The key is discarded. The domain is experimental. There is no user token,
API key, Lit invocation, registry publication or assertion of identity.
An external verifier must pin the issuer, deployment and public key
independently. A self-check proves encoding and signature consistency only.
