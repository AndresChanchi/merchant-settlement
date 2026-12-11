use aiken/fuzz
use authorization/root.{RootPolicy}

const alice = #"01010101010101010101010101010101010101010101010101010101"

const bob = #"02020202020202020202020202020202020202020202020202020202"

const carol = #"03030303030303030303030303030303030303030303030303030303"

fn policy() -> RootPolicy {
  RootPolicy { members: [alice, bob], threshold: 2 }
}

test valid_two_of_two() {
  root.valid(policy())
}

test full_threshold_authorized() {
  root.authorized(policy(), [alice, bob])
}

test order_does_not_matter() {
  root.authorized(policy(), [bob, alice])
}

test outsider_not_counted() {
  !root.authorized(policy(), [alice, carol])
}

test duplicate_signature_not_counted() {
  !root.authorized(policy(), [alice, alice])
}

test duplicate_member_invalid() {
  !root.valid(RootPolicy { members: [alice, alice], threshold: 1 })
}

test empty_policy_invalid() {
  !root.valid(RootPolicy { members: [], threshold: 1 })
}

test malformed_member_invalid() {
  !root.valid(RootPolicy { members: [#"01"], threshold: 1 })
}

test zero_threshold_invalid() {
  !root.valid(RootPolicy { ..policy(), threshold: 0 })
}

fn eleven_members() -> List<ByteArray> {
  [
    #"01000000000000000000000000000000000000000000000000000000",
    #"02000000000000000000000000000000000000000000000000000000",
    #"03000000000000000000000000000000000000000000000000000000",
    #"04000000000000000000000000000000000000000000000000000000",
    #"05000000000000000000000000000000000000000000000000000000",
    #"06000000000000000000000000000000000000000000000000000000",
    #"07000000000000000000000000000000000000000000000000000000",
    #"08000000000000000000000000000000000000000000000000000000",
    #"09000000000000000000000000000000000000000000000000000000",
    #"0a000000000000000000000000000000000000000000000000000000",
    #"0b000000000000000000000000000000000000000000000000000000",
  ]
}

test maximum_member_count_accepted() {
  root.valid(
    RootPolicy {
      members: [
        #"01000000000000000000000000000000000000000000000000000000",
        #"02000000000000000000000000000000000000000000000000000000",
        #"03000000000000000000000000000000000000000000000000000000",
        #"04000000000000000000000000000000000000000000000000000000",
        #"05000000000000000000000000000000000000000000000000000000",
        #"06000000000000000000000000000000000000000000000000000000",
        #"07000000000000000000000000000000000000000000000000000000",
        #"08000000000000000000000000000000000000000000000000000000",
        #"09000000000000000000000000000000000000000000000000000000",
        #"0a000000000000000000000000000000000000000000000000000000",
      ],
      threshold: 10,
    },
  )
}

test oversized_policy_invalid() {
  !root.valid(RootPolicy { members: eleven_members(), threshold: 1 })
}

test rotation_requires_both_thresholds() {
  root.can_rotate(
    policy(),
    RootPolicy { members: [carol], threshold: 1 },
    [alice, bob, carol],
  )
}

test old_threshold_alone_cannot_rotate() {
  !root.can_rotate(
    policy(),
    RootPolicy { members: [carol], threshold: 1 },
    [alice, bob],
  )
}

test new_threshold_alone_cannot_rotate() {
  !root.can_rotate(
    policy(),
    RootPolicy { members: [carol], threshold: 1 },
    [carol],
  )
}

test prop_excessive_threshold(n via fuzz.int_between(3, 1000)) {
  !root.valid(RootPolicy { ..policy(), threshold: n })
}
