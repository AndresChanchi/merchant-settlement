use aiken/collection/list
use aiken/fuzz
use authorization/root.{RootPolicy}
use cardano/address.{Script}
use cardano/assets.{PolicyId}
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction, find_input,
  placeholder,
}
use merchant/account.{Account}
use merchant/lot.{Lot}

pub type TreasuryAction {
  Withdraw
  Consolidate { output_index: Int }
}

validator treasury(merchant_policy: PolicyId) {
  spend(
    datum: Option<Lot>,
    action: TreasuryAction,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(owner) = datum
    expect Some(own) = find_input(tx.inputs, own_ref)
    expect Script(treasury_hash) = own.output.address.payment_credential
    let references = list.filter(
      tx.reference_inputs,
      fn(input) {
        assets.quantity_of(input.output.value, merchant_policy, owner.marker) != 0
      },
    )
    expect [reference] = references
    expect Some(anchor) = account.read_anchor(
      reference.output,
      merchant_policy,
      owner.marker,
    )
    let group = list.filter(
      tx.inputs,
      fn(input) {
        input.output.address.payment_credential == Script(treasury_hash)
      },
    )
    let count = list.length(group)
    and {
      treasury_hash != merchant_policy,
      lot.matches_account(owner, anchor),
      root.authorized(anchor.authority, tx.extra_signatories),
      count > 0,
      count <= lot.max_lots,
      list.all(
        group,
        fn(input) { lot.valid_output(input.output, treasury_hash, owner) },
      ),
      when action is {
        Withdraw -> True
        Consolidate { output_index } ->
          if output_index < 0 || count < 2 {
            False
          } else {
            expect Some(output) = list.at(tx.outputs, output_index)
            let total = list.foldl(
              group,
              assets.zero,
              fn(input, sum) { assets.merge(sum, input.output.value) },
            )
            and {
              lot.valid_output(output, treasury_hash, owner),
              output.value == total,
              list.count(
                tx.outputs,
                fn(o) { o.address.payment_credential == Script(treasury_hash) },
              ) == 1,
              assets.quantity_of(
                tx.mint,
                owner.settlement_policy,
                owner.settlement_name,
              ) == 0,
            }
          }
      },
    }
  }

  else(_) {
    fail
  }
}

const merchant_hash =
  #"11111111111111111111111111111111111111111111111111111111"

const treasury_hash =
  #"33333333333333333333333333333333333333333333333333333333"

const currency = #"22222222222222222222222222222222222222222222222222222222"

const marker =
  #"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"

const other_marker =
  #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

const alice = #"01010101010101010101010101010101010101010101010101010101"

const bob = #"02020202020202020202020202020202020202020202020202020202"

const outsider = #"03030303030303030303030303030303030303030303030303030303"

fn ref(index: Int) -> OutputReference {
  OutputReference {
    transaction_id: #"abababababababababababababababababababababababababababababababab",
    output_index: index,
  }
}

fn owner() -> Lot {
  Lot {
    marker,
    settlement_policy: currency,
    settlement_name: #"555344",
    version: 1,
  }
}

fn anchor() -> Account {
  Account {
    marker,
    settlement_policy: currency,
    settlement_name: #"555344",
    authority: RootPolicy { members: [alice, bob], threshold: 2 },
    version: 1,
    revision: 0,
  }
}

fn anchor_input() -> Input {
  Input {
    output_reference: ref(99),
    output: Output {
      address: address.from_script(merchant_hash),
      value: assets.add(
        assets.from_lovelace(3_000_000),
        merchant_hash,
        marker,
        1,
      ),
      datum: InlineDatum(anchor()),
      reference_script: None,
    },
  }
}

fn output(datum: Lot, amount: Int, ada: Int) -> Output {
  Output {
    address: address.from_script(treasury_hash),
    value: assets.add(
      assets.from_lovelace(ada),
      datum.settlement_policy,
      datum.settlement_name,
      amount,
    ),
    datum: InlineDatum(datum),
    reference_script: None,
  }
}

fn input(index: Int, amount: Int) -> Input {
  Input {
    output_reference: ref(index),
    output: output(owner(), amount, 2_000_000),
  }
}

fn base() -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [input(0, 100)],
    reference_inputs: [anchor_input()],
    extra_signatories: [alice, bob],
  }
}

fn merged() -> Transaction {
  Transaction {
    ..base(),
    inputs: [input(0, 100), input(1, 200)],
    outputs: [output(owner(), 300, 4_000_000)],
  }
}

fn withdraw(tx: Transaction) -> Bool {
  treasury.spend(merchant_hash, Some(owner()), Withdraw, ref(0), tx)
}

fn consolidate(tx: Transaction) -> Bool {
  treasury.spend(
    merchant_hash,
    Some(owner()),
    Consolidate { output_index: 0 },
    ref(0),
    tx,
  )
}

test withdraw_authorized() {
  withdraw(base())
}

test consolidate_preserves_principal_and_ada() {
  consolidate(merged())
}

test consolidate_second_input_accepted() {
  treasury.spend(
    merchant_hash,
    Some(owner()),
    Consolidate { output_index: 0 },
    ref(1),
    merged(),
  )
}

test withdraw_insufficient_threshold() {
  !withdraw(Transaction { ..base(), extra_signatories: [alice] })
}

test withdraw_outsider_not_authority() {
  !withdraw(Transaction { ..base(), extra_signatories: [outsider] })
}

test withdraw_duplicate_signer_not_authority() {
  !withdraw(Transaction { ..base(), extra_signatories: [alice, alice] })
}

test withdraw_missing_reference() fail {
  withdraw(Transaction { ..base(), reference_inputs: [] })
}

test withdraw_wrong_reference_address() fail {
  let original = anchor_input()
  let counterfeit = Input {
    ..original,
    output: Output {
      ..original.output,
      address: address.from_verification_key(alice),
    },
  }
  withdraw(Transaction { ..base(), reference_inputs: [counterfeit] })
}

test withdraw_duplicate_reference() fail {
  withdraw(
    Transaction { ..base(), reference_inputs: [anchor_input(), anchor_input()] },
  )
}

test withdraw_wrong_marker() fail {
  treasury.spend(
    merchant_hash,
    Some(Lot { ..owner(), marker: other_marker }),
    Withdraw,
    ref(0),
    base(),
  )
}

test withdraw_wrong_asset() {
  !treasury.spend(
    merchant_hash,
    Some(Lot { ..owner(), settlement_name: #"01" }),
    Withdraw,
    ref(0),
    base(),
  )
}

test withdraw_missing_own_input() fail {
  withdraw(Transaction { ..base(), inputs: [] })
}

test withdraw_malformed_lot() {
  let original = input(0, 100)
  let bad = Input {
    ..original,
    output: Output { ..original.output, datum: transaction.NoDatum },
  }
  !withdraw(Transaction { ..base(), inputs: [bad] })
}

test withdraw_unrelated_asset_rejected() {
  let original = input(0, 100)
  let bad = Input {
    ..original,
    output: Output {
      ..original.output,
      value: assets.add(original.output.value, currency, #"01", 1),
    },
  }
  !withdraw(Transaction { ..base(), inputs: [bad] })
}

test withdraw_mixed_merchants_rejected() {
  let other = Input {
    output_reference: ref(1),
    output: output(Lot { ..owner(), marker: other_marker }, 200, 2_000_000),
  }
  !withdraw(Transaction { ..base(), inputs: [input(0, 100), other] })
}

test withdraw_zero_principal_rejected() {
  !withdraw(Transaction { ..base(), inputs: [input(0, 0)] })
}

test withdraw_max_lots_accepted() {
  withdraw(
    Transaction {
      ..base(),
      inputs: [
        input(0, 1),
        input(1, 1),
        input(2, 1),
        input(3, 1),
        input(4, 1),
        input(5, 1),
        input(6, 1),
        input(7, 1),
        input(8, 1),
        input(9, 1),
      ],
    },
  )
}

test withdraw_too_many_lots_rejected() {
  !withdraw(
    Transaction {
      ..base(),
      inputs: [
        input(0, 1),
        input(1, 1),
        input(2, 1),
        input(3, 1),
        input(4, 1),
        input(5, 1),
        input(6, 1),
        input(7, 1),
        input(8, 1),
        input(9, 1),
        input(10, 1),
      ],
    },
  )
}

test consolidate_rejects_single_lot() {
  !consolidate(
    Transaction { ..base(), outputs: [output(owner(), 100, 2_000_000)] },
  )
}

test consolidate_rejects_principal_loss() {
  !consolidate(
    Transaction { ..merged(), outputs: [output(owner(), 299, 4_000_000)] },
  )
}

test consolidate_rejects_ada_loss() {
  !consolidate(
    Transaction { ..merged(), outputs: [output(owner(), 300, 3_999_999)] },
  )
}

test consolidate_rejects_extra_output() {
  !consolidate(
    Transaction {
      ..merged(),
      outputs: [output(owner(), 300, 4_000_000), output(owner(), 1, 2_000_000)],
    },
  )
}

test consolidate_rejects_other_owner() {
  !consolidate(
    Transaction {
      ..merged(),
      outputs: [output(Lot { ..owner(), marker: other_marker }, 300, 4_000_000)],
    },
  )
}

test consolidate_rejects_mint() {
  !consolidate(
    Transaction { ..merged(), mint: assets.from_asset(currency, #"555344", 1) },
  )
}

test consolidate_rejects_negative_index() {
  !treasury.spend(
    merchant_hash,
    Some(owner()),
    Consolidate { output_index: -1 },
    ref(0),
    merged(),
  )
}

test consolidate_rejects_out_of_range_index() fail {
  treasury.spend(
    merchant_hash,
    Some(owner()),
    Consolidate { output_index: 1 },
    ref(0),
    merged(),
  )
}

test withdraw_independent_lot_same_anchor() {
  let first = base()
  let second = Transaction { ..first, inputs: [input(1, 200)] }
  withdraw(first) && treasury.spend(
    merchant_hash,
    Some(owner()),
    Withdraw,
    ref(1),
    second,
  )
}

fn rotated_reference() -> Input {
  let original = anchor_input()
  let rotated = Account {
    ..anchor(),
    authority: RootPolicy { members: [outsider], threshold: 1 },
    revision: 1,
  }
  Input {
    ..original,
    output: Output { ..original.output, datum: InlineDatum(rotated) },
  }
}

test withdraw_uses_current_root() {
  withdraw(
    Transaction {
      ..base(),
      reference_inputs: [rotated_reference()],
      extra_signatories: [outsider],
    },
  )
}

test withdraw_old_root_rejected_after_rotation() {
  !withdraw(Transaction { ..base(), reference_inputs: [rotated_reference()] })
}

test withdraw_counterfeit_policy_rejected() fail {
  let original = anchor_input()
  let counterfeit = Input {
    ..original,
    output: Output {
      ..original.output,
      value: assets.add(assets.from_lovelace(3_000_000), currency, marker, 1),
    },
  }
  withdraw(Transaction { ..base(), reference_inputs: [counterfeit] })
}

test consolidate_rejects_above_lot_bound() {
  !consolidate(
    Transaction {
      ..base(),
      inputs: [input(0, 9223372036854775807), input(1, 1)],
      outputs: [output(owner(), 9223372036854775808, 4_000_000)],
    },
  )
}

test prop_consolidation_conservation(
  amount via fuzz.int_between(1, 1000000000000),
) {
  let tx = Transaction {
    ..base(),
    inputs: [input(0, amount), input(1, 1)],
    outputs: [output(owner(), amount + 1, 4_000_000)],
  }
  consolidate(tx) && !consolidate(
    Transaction { ..tx, outputs: [output(owner(), amount, 4_000_000)] },
  )
}
