use aiken/collection/dict
use aiken/collection/list
use aiken/primitive/bytearray
use authorization/root.{RootPolicy}
use cardano/address.{Script}
use cardano/assets.{PolicyId}
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction, find_input,
  placeholder,
}
use merchant/account.{Account}

pub type MintAccount {
  Create { seed: OutputReference, output_index: Int }
}

pub type SpendAccount {
  Rotate { output_index: Int }
}

validator merchant {
  mint(action: MintAccount, policy: PolicyId, tx: Transaction) {
    let Create { seed, output_index } = action
    let marker = account.marker_name(seed)
    expect Some(_) = find_input(tx.inputs, seed)
    expect Some(output) = list.at(tx.outputs, output_index)
    expect Some(initial) = account.read_anchor(output, policy, marker)
    and {
      bytearray.length(seed.transaction_id) == 32,
      seed.output_index >= 0,
      output_index >= 0,
      dict.to_pairs(assets.tokens(tx.mint, policy)) == [Pair(marker, 1)],
      list.count(
        tx.outputs,
        fn(o) { assets.quantity_of(o.value, policy, marker) != 0 },
      ) == 1,
      initial.revision == 0,
      root.authorized(initial.authority, tx.extra_signatories),
    }
  }

  spend(
    datum: Option<Account>,
    action: SpendAccount,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    let Rotate { output_index } = action
    expect Some(old) = datum
    expect Some(own) = find_input(tx.inputs, own_ref)
    expect Script(policy) = own.output.address.payment_credential
    expect Some(actual) = account.read_anchor(own.output, policy, old.marker)
    expect Some(output) = list.at(tx.outputs, output_index)
    expect Some(next) = account.read_anchor(output, policy, old.marker)
    and {
      old == actual,
      output_index >= 0,
      dict.to_pairs(assets.tokens(tx.mint, policy)) == [],
      list.count(
        tx.outputs,
        fn(o) { assets.quantity_of(o.value, policy, old.marker) != 0 },
      ) == 1,
      output.value == own.output.value,
      next.settlement_policy == old.settlement_policy,
      next.settlement_name == old.settlement_name,
      next.version == old.version,
      next.revision == old.revision + 1,
      next.authority != old.authority,
      root.can_rotate(old.authority, next.authority, tx.extra_signatories),
    }
  }

  else(_) {
    fail
  }
}

const merchant_policy =
  #"11111111111111111111111111111111111111111111111111111111"

const currency_policy =
  #"22222222222222222222222222222222222222222222222222222222"

const alice = #"01010101010101010101010101010101010101010101010101010101"

const bob = #"02020202020202020202020202020202020202020202020202020202"

const carol = #"03030303030303030303030303030303030303030303030303030303"

fn seed() -> OutputReference {
  OutputReference {
    transaction_id: #"abababababababababababababababababababababababababababababababab",
    output_index: 0,
  }
}

fn initial() -> Account {
  Account {
    marker: account.marker_name(seed()),
    settlement_policy: currency_policy,
    settlement_name: #"555344",
    authority: RootPolicy { members: [alice, bob], threshold: 2 },
    version: 1,
    revision: 0,
  }
}

fn anchor(datum: Account) -> Output {
  Output {
    address: address.from_script(merchant_policy),
    value: assets.from_lovelace(3_000_000)
      |> assets.add(merchant_policy, datum.marker, 1),
    datum: InlineDatum(datum),
    reference_script: None,
  }
}

fn create_tx() -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [
      Input {
        output_reference: seed(),
        output: Output {
          address: address.from_verification_key(alice),
          value: assets.from_lovelace(10_000_000),
          datum: transaction.NoDatum,
          reference_script: None,
        },
      },
    ],
    outputs: [anchor(initial())],
    mint: assets.from_asset(merchant_policy, initial().marker, 1),
    extra_signatories: [alice, bob],
  }
}

fn run_create(tx: Transaction) -> Bool {
  merchant.mint(Create { seed: seed(), output_index: 0 }, merchant_policy, tx)
}

fn rotated() -> Account {
  Account {
    ..initial(),
    authority: RootPolicy { members: [carol], threshold: 1 },
    revision: 1,
  }
}

fn rotation_tx() -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [Input { output_reference: seed(), output: anchor(initial()) }],
    outputs: [anchor(rotated())],
    extra_signatories: [alice, bob, carol],
  }
}

fn run_rotate(tx: Transaction) -> Bool {
  merchant.spend(Some(initial()), Rotate { output_index: 0 }, seed(), tx)
}

test create_authenticated_account() {
  run_create(create_tx())
}

test marker_binds_seed() {
  account.marker_name(seed()) != account.marker_name(
    OutputReference { ..seed(), output_index: 1 },
  )
}

test create_requires_threshold() {
  !run_create(Transaction { ..create_tx(), extra_signatories: [alice] })
}

test create_requires_seed() fail {
  run_create(Transaction { ..create_tx(), inputs: [] })
}

test create_rejects_extra_marker() {
  !run_create(
    Transaction {
      ..create_tx(),
      mint: assets.from_asset(merchant_policy, initial().marker, 2),
    },
  )
}

test create_rejects_nonzero_revision() {
  !run_create(
    Transaction {
      ..create_tx(),
      outputs: [anchor(Account { ..initial(), revision: 1 })],
    },
  )
}

test create_rejects_wrong_address() fail {
  run_create(
    Transaction {
      ..create_tx(),
      outputs: [
        Output {
          ..anchor(initial()),
          address: address.from_verification_key(alice),
        },
      ],
    },
  )
}

test create_rejects_unrelated_asset() fail {
  run_create(
    Transaction {
      ..create_tx(),
      outputs: [
        Output {
          ..anchor(initial()),
          value: assets.add(
            anchor(initial()).value,
            currency_policy,
            #"555344",
            1,
          ),
        },
      ],
    },
  )
}

test rotate_both_thresholds() {
  run_rotate(rotation_tx())
}

test rotate_old_only_rejected() {
  !run_rotate(Transaction { ..rotation_tx(), extra_signatories: [alice, bob] })
}

test rotate_new_only_rejected() {
  !run_rotate(Transaction { ..rotation_tx(), extra_signatories: [carol] })
}

test rotate_cannot_change_asset() {
  !run_rotate(
    Transaction {
      ..rotation_tx(),
      outputs: [anchor(Account { ..rotated(), settlement_name: #"01" })],
    },
  )
}

test rotate_cannot_skip_revision() {
  !run_rotate(
    Transaction {
      ..rotation_tx(),
      outputs: [anchor(Account { ..rotated(), revision: 2 })],
    },
  )
}

test rotate_cannot_reduce_ada() {
  !run_rotate(
    Transaction {
      ..rotation_tx(),
      outputs: [
        Output {
          ..anchor(rotated()),
          value: assets.from_lovelace(2_000_000)
            |> assets.add(merchant_policy, initial().marker, 1),
        },
      ],
    },
  )
}

test rotate_cannot_burn_marker() {
  !run_rotate(
    Transaction {
      ..rotation_tx(),
      mint: assets.from_asset(merchant_policy, initial().marker, -1),
    },
  )
}

test rotate_missing_own_input() fail {
  run_rotate(Transaction { ..rotation_tx(), inputs: [] })
}

test rotate_duplicate_continuation_rejected() {
  !run_rotate(
    Transaction {
      ..rotation_tx(),
      outputs: [anchor(rotated()), anchor(rotated())],
    },
  )
}
