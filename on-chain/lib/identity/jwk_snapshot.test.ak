use aiken/crypto
use identity/jwk_snapshot.{JwkCommitment, Snapshot, encode, valid_update}

const deployment =
  #"abababababababababababababababababababababababababababababababab"

const oracle_key =
  #"02ed6d9bc3448f083af9c7804a37388b2430673ece028c061de3ed9e58c5187056"

const signature =
  #"a3a8a62ee207904758502ce83f137dac2ecad1286ca988e182866dc42554ae236d51e95dd0247c0d53ac5fe43a8bc6c2deaa259f9ddbbca3e12efd644194905e"

const digest =
  #"6083403042f2d173fe5a9d5e7ca1682f3012af8121aa84b6db1ef40ff4739b2a"

const observed = 1700000000000

const expires = 1700000060000

fn key() -> JwkCommitment {
  JwkCommitment {
    kid_hash: #"1111111111111111111111111111111111111111111111111111111111111111",
    modulus_hash: #"2222222222222222222222222222222222222222222222222222222222222222",
  }
}

fn sample() -> Snapshot {
  Snapshot {
    deployment,
    observed_at: observed,
    expires_at: expires,
    keys: [key()],
  }
}

fn accepts(snapshot: Snapshot, previous: Int, lower: Int, upper: Int) -> Bool {
  valid_update(
    snapshot,
    deployment,
    previous,
    lower,
    upper,
    oracle_key,
    signature,
  )
}

test canonical_digest_matches_node() {
  expect Some(payload) = encode(sample())
  crypto.sha2_256(payload) == digest
}

test authentic_signature() {
  accepts(sample(), observed - 1, observed, observed + 1000)
}

test replay_rejected() {
  !accepts(sample(), observed, observed, observed + 1000)
}

test expiration_rejected() {
  !accepts(sample(), observed - 1, observed, expires)
}

test future_observation_rejected() {
  !accepts(sample(), observed - 1, observed - 1, observed + 1000)
}

test altered_keys_rejected() {
  let altered = JwkCommitment {
    ..key(),
    modulus_hash: #"3333333333333333333333333333333333333333333333333333333333333333",
  }
  !accepts(
    Snapshot { ..sample(), keys: [altered] },
    observed - 1,
    observed,
    observed + 1000,
  )
}

test duplicate_keys_rejected() {
  encode(Snapshot { ..sample(), keys: [key(), key()] }) == None
}

test deployment_mismatch_rejected() {
  !valid_update(
    sample(),
    #"cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd",
    observed - 1,
    observed,
    observed + 1000,
    oracle_key,
    signature,
  )
}

test unauthorized_signer_rejected() {
  // Valid secp256k1 public key, but not the authorized oracle.
  let wrong_key = #"0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798"

  !valid_update(
    sample(),
    deployment,
    observed - 1,
    observed,
    observed + 1000,
    wrong_key,
    signature,
  )
}

test malformed_signature_rejected() {
  !valid_update(
    sample(),
    deployment,
    observed - 1,
    observed,
    observed + 1000,
    oracle_key,
    #"00",
  )
}

test malformed_oracle_key_rejected() {
  !valid_update(
    sample(),
    deployment,
    observed - 1,
    observed,
    observed + 1000,
    #"00",
    signature,
  )
}

test empty_key_registry_rejected() {
  encode(Snapshot { ..sample(), keys: [] }) == None
}

test unordered_keys_rejected() {
  let earlier_key = JwkCommitment {
    ..key(),
    kid_hash: #"0000000000000000000000000000000000000000000000000000000000000000",
  }

  encode(Snapshot { ..sample(), keys: [key(), earlier_key] }) == None
}

test malformed_key_commitment_rejected() {
  let malformed = JwkCommitment { ..key(), kid_hash: #"01" }

  encode(Snapshot { ..sample(), keys: [malformed] }) == None
}

test empty_validity_interval_rejected() {
  !accepts(sample(), observed - 1, observed, observed)
}

test excessive_snapshot_lifetime_rejected() {
  encode(Snapshot { ..sample(), expires_at: observed + 3600001 }) == None
}

test maximum_snapshot_lifetime_accepted() {
  encode(Snapshot { ..sample(), expires_at: observed + 3600000 }) != None
}
