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
