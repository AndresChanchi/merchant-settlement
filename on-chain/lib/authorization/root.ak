use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use aiken/primitive/bytearray
use contracts_library/smart_wallet/checks.{members_signed}

pub const max_members = 10

pub type RootPolicy {
  members: List<VerificationKeyHash>,
  threshold: Int,
}

/// Reject invalid policies before evaluating the imported threshold predicate.
pub fn valid(policy: RootPolicy) -> Bool {
  let count = list.length(policy.members)
  and {
    count > 0,
    count <= max_members,
    policy.threshold > 0,
    policy.threshold <= count,
    list.all(policy.members, fn(key) { bytearray.length(key) == 28 }),
    list.length(list.unique(policy.members)) == count,
  }
}

pub fn authorized(
  policy: RootPolicy,
  signers: List<VerificationKeyHash>,
) -> Bool {
  valid(policy) && members_signed(policy.members, policy.threshold, signers)
}

pub fn can_rotate(
  old: RootPolicy,
  next: RootPolicy,
  signers: List<VerificationKeyHash>,
) -> Bool {
  authorized(old, signers) && authorized(next, signers)
}
