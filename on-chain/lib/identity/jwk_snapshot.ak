use aiken/collection/list
use aiken/crypto
use aiken/primitive/bytearray

pub const max_timestamp = 9007199254740991

pub const max_ttl_ms = 3600000

pub const max_keys = 8

const domain =
  #"6d65726368616e742d736574746c656d656e743a6f70656e69642d6a776b733a76310a"

pub type JwkCommitment {
  kid_hash: ByteArray,
  modulus_hash: ByteArray,
}

pub type Snapshot {
  deployment: ByteArray,
  observed_at: Int,
  expires_at: Int,
  keys: List<JwkCommitment>,
}

fn valid_key(key: JwkCommitment) -> Bool {
  bytearray.length(key.kid_hash) == 32 && bytearray.length(key.modulus_hash) == 32
}

fn sorted_unique(keys: List<JwkCommitment>) -> Bool {
  when keys is {
    [] -> True
    [_] -> True
    [first, second, ..rest] ->
      bytearray.compare(first.kid_hash, second.kid_hash) == Less && sorted_unique(
        [second, ..rest],
      )
  }
}

pub fn well_formed(snapshot: Snapshot) -> Bool {
  let count = list.length(snapshot.keys)
  and {
    bytearray.length(snapshot.deployment) == 32,
    snapshot.observed_at >= 0,
    snapshot.expires_at <= max_timestamp,
    snapshot.expires_at > snapshot.observed_at,
    snapshot.expires_at - snapshot.observed_at <= max_ttl_ms,
    count >= 1 && count <= max_keys,
    list.all(snapshot.keys, valid_key),
    sorted_unique(snapshot.keys),
  }
}

/// Canonical bytes shared with the immutable Lit Action; no CBOR ambiguity.
pub fn encode(snapshot: Snapshot) -> Option<ByteArray> {
  if well_formed(snapshot) {
    let prefix = domain
      |> bytearray.concat(snapshot.deployment)
      |> bytearray.concat(
          bytearray.from_int_big_endian(snapshot.observed_at, 8),
        )
      |> bytearray.concat(bytearray.from_int_big_endian(snapshot.expires_at, 8))
      |> bytearray.concat(
          bytearray.from_int_big_endian(list.length(snapshot.keys), 1),
        )
    Some(
      list.foldl(
        snapshot.keys,
        prefix,
        fn(key, acc) {
          acc
            |> bytearray.concat(key.kid_hash)
            |> bytearray.concat(key.modulus_hash)
        },
      ),
    )
  } else {
    None
  }
}

/// A conservative finite-interval guard. A spending validator must extract
/// the bounds from the actual transaction, not from an untrusted redeemer.
pub fn valid_update(
  snapshot: Snapshot,
  expected_deployment: ByteArray,
  previous_observation: Int,
  lower: Int,
  upper: Int,
  oracle_key: ByteArray,
  signature: ByteArray,
) -> Bool {
  if snapshot.deployment != expected_deployment || snapshot.observed_at <= previous_observation || snapshot.observed_at > lower || lower >= upper || upper >= snapshot.expires_at || bytearray.length(
    oracle_key,
  ) != 33 || bytearray.length(signature) != 64 {
    False
  } else {
    when encode(snapshot) is {
      None -> False
      Some(payload) ->
        crypto.verify_ecdsa_signature(
          oracle_key,
          crypto.sha2_256(payload),
          signature,
        )
    }
  }
}
