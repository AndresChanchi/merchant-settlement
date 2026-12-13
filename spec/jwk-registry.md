# JWK registry v1

Status: Aiken tests required before commit. Ledger integration pending.

The registry is independent of the merchant, treasury and payment scripts.
An immutable oracle public key (compressed secp256k1), an operator-selected
32-byte network domain (pin to the target genesis/configuration in the public
manifest), and a consumed seed OutputReference parameterize one mint/spend
validator. Deployment ID and marker name are Blake2b-256(network domain ||
Blake2b-256(serialise_data(seed))). The Cardano ledger does not itself attest
the network-domain parameter; consumers must pin the actual deployment and
network. This prevents cross-deployment replay, including across distinct
configured network domains. The oracle signs the existing canonical snapshot
encoding including this deployment ID. The registry must never be selected
by an untrusted claimant. Consumers pin the policy, deployment and oracle.

Initialization consumes the seed, mints exactly one marker, locks it in an
enterprise script output with only ADA and the marker and a valid signed
snapshot. Refresh is permissionless: spend the authenticated singleton,
require exactly one continuation at the same address, identical value, no
mint or burn under this policy, strictly increasing observation and a valid
signature under the pinned oracle key. Finite inclusive lower / exclusive
upper ledger bounds must be within the snapshot lifetime (strict upper bound
below expiry). The previous snapshot may be expired; no new authorization may
use an expired snapshot. The publisher pays fees separately. The oracle has
no access to merchant assets. No update can rotate the oracle or withdraw the
reserved ADA in v1. Rotation requires a new explicit registry deployment and
consumer migration; do not silently change authority. No social login is
claimed until the proof and delegation gates pass.

Tests use a public secp256k1 scalar 1 only for reproducible fixture verification;
never use it for a deployment. The fixture was signed and independently
verified off-chain; Aiken test execution must verify it on-chain as well.
The provider can withhold fresh data but cannot forge an accepted signature.
The signature attests the oracle's statement, not independent TLS proof.

## Implementation checkpoint

The Mesh publisher uses the same reference encoding as merchant.marker_name,
applies network domain, seed and compressed oracle to the V3 script, checks
the canonical signed statement and preserves exactly 5 tADA plus one marker.
Its validity starts after observation to accommodate slot rounding. An
initialization permanently locks that reserve. A refresh is a new transaction,
not a second initialization. Replaying an earlier statement is invalid.

The emulator uses synthetic RSA commitments and a fresh disposable oracle.
The Yaci gate executes mint and refresh and checks the indexed inline datum.
A test run proves neither Preprod inclusion nor private authentication.
An expired registry still exists and cannot authorize a session.
