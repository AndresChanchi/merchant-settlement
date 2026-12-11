use aiken/builtin
use aiken/crypto.{blake2b_256}
use aiken/primitive/bytearray
use authorization/root.{RootPolicy}
use cardano/address
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{InlineDatum, Output, OutputReference}

pub const version = 1

pub const max_revision = 9223372036854775807

pub type Account {
  marker: AssetName,
  settlement_policy: PolicyId,
  settlement_name: AssetName,
  authority: RootPolicy,
  version: Int,
  revision: Int,
}

pub fn marker_name(seed: OutputReference) -> AssetName {
  let encoded: Data = seed
  blake2b_256(builtin.serialise_data(encoded))
}

/// Authenticate a candidate output against a trusted policy and marker.
/// Structural mismatches fail closed; never pass a claimant-selected policy.
pub fn read_anchor(
  output: Output,
  policy: PolicyId,
  marker: AssetName,
) -> Option<Account> {
  if and {
    bytearray.length(policy) == 28,
    bytearray.length(marker) == 32,
    output.address == address.from_script(policy),
    output.reference_script == None,
    assets.lovelace_of(output.value) > 0,
    assets.has_nft_strict(output.value, policy, marker),
  } {
    expect InlineDatum(raw) = output.datum
    expect account: Account = raw
    if and {
      account.marker == marker,
      bytearray.length(account.settlement_policy) == 28,
      account.settlement_policy != policy,
      bytearray.length(account.settlement_name) <= 32,
      account.version == version,
      account.revision >= 0,
      account.revision <= max_revision,
      root.valid(account.authority),
    } {
      Some(account)
    } else {
      None
    }
  } else {
    None
  }
}
