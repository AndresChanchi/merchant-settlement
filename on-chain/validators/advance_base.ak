use aiken/collection/list
use aiken/interval
use aiken/primitive/bytearray
use cardano/address.{Script}
use cardano/assets
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction, find_input,
  placeholder,
}

pub type Loan {
  Loan {
    borrower: ByteArray,
    lender: ByteArray,
    bs: ByteArray,
    ls: ByteArray,
    due: Int,
    active: Bool,
  }
}

pub type Action {
  Cancel
  Accept(Int)
  Repay
  Claim
}

const a = #"11111111111111111111111111111111111111111111111111111111"

const b = #"22222222222222222222222222222222222222222222222222222222"

fn scenario(
  active: Bool,
  who: ByteArray,
  action: Action,
  late: Bool,
  cash: Int,
  duplicate: Bool,
) -> Bool {
  let loan = Loan {
    borrower: a,
    lender: b,
    bs: b,
    ls: a,
    due: 10000000,
    active,
  }
  let ref = OutputReference {
    transaction_id: #"abababababababababababababababababababababababababababababababab",
    output_index: 0,
  }
  let locked = Output {
    address: address.from_script(b),
    value: assets.from_lovelace(15000000),
    datum: InlineDatum(loan),
    reference_script: None,
  }
  let input = Input { output_reference: ref, output: locked }
  let next = Output {
    ..locked,
    datum: InlineDatum(Loan { ..loan, active: True }),
  }
  let payment = Output {
    ..locked,
    address: if active {
      destination(b, a)
    } else {
      destination(a, b)
    },
    value: assets.from_lovelace(cash),
  }
  let tx = Transaction {
    ..placeholder,
    inputs: if duplicate {
      [input, input]
    } else {
      [input]
    },
    outputs: [next, payment],
    extra_signatories: [who],
    validity_range: if late {
      interval.after(11000000)
    } else {
      interval.before(5000000)
    },
  }
  advance_base.spend(Some(loan), action, ref, tx)
}

test borrower_cancel() {
  scenario(False, a, Cancel, False, 0, False)
}

test issue() {
  scenario(False, b, Accept(0), False, 10000000, False)
}

test short_loan() {
  !scenario(False, b, Accept(0), False, 9999999, False)
}

test repayment() {
  scenario(True, a, Repay, False, 11000000, False)
}

test no_fractional_release() {
  !scenario(True, a, Repay, False, 10999999, False)
}

test no_early_claim() {
  !scenario(True, b, Claim, False, 0, False)
}

test default() {
  scenario(True, b, Claim, True, 0, False)
}

test no_late_repay() {
  !scenario(True, a, Repay, True, 11000000, False)
}

test no_cancel_active() {
  !scenario(True, a, Cancel, False, 0, False)
}

test no_double_payment() fail {
  scenario(True, a, Repay, False, 11000000, True)
}

fn destination(key: ByteArray, stake: ByteArray) -> address.Address {
  let base = address.from_verification_key(key)
  if stake == #"" {
    base
  } else {
    address.with_delegation_key(base, stake)
  }
}

test stake_matters() {
  destination(a, b) != destination(a, #"") && destination(a, b) != destination(
    a,
    a,
  )
}

fn paid(tx: Transaction, key: ByteArray, stake: ByteArray, n: Int) -> Bool {
  list.any(
    tx.outputs,
    fn(o) {
      o.address == destination(key, stake) && o.value == assets.from_lovelace(n)
    },
  )
}

validator advance_base {
  spend(
    datum: Option<Loan>,
    action: Action,
    ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(loan) = datum
    let Loan { borrower, lender, bs, ls, due, active } = loan
    expect
      ( bs == #"" || bytearray.length(bs) == 28 ) && (
        ls == #"" || bytearray.length(ls) == 28
      )
    expect
      bytearray.length(borrower) == 28 && bytearray.length(lender) == 28 && borrower != lender
    expect Some(own) = find_input(tx.inputs, ref)
    expect own.output.value == assets.from_lovelace(15000000)
    expect
      list.count(
        tx.inputs,
        fn(i) {
          when i.output.address.payment_credential is {
            Script(_) -> True
            _ -> False
          }
        },
      ) == 1
    let by_borrower = list.has(tx.extra_signatories, borrower)
    let by_lender = list.has(tx.extra_signatories, lender)
    when action is {
      Cancel -> !active && by_borrower
      Accept(i) -> {
        expect Some(next) = list.at(tx.outputs, i)
        !active && by_lender && interval.is_entirely_before(
          tx.validity_range,
          due - 3600000,
        ) && paid(tx, borrower, bs, 10000000) && next == Output {
          ..own.output,
          datum: InlineDatum(Loan { ..loan, active: True }),
          reference_script: None,
        }
      }
      Repay ->
        active && by_borrower && interval.is_entirely_before(
          tx.validity_range,
          due,
        ) && paid(tx, lender, ls, 11000000)
      Claim ->
        active && by_lender && interval.is_entirely_after(
          tx.validity_range,
          due,
        )
    }
  }

  else(_) {
    fail
  }
}
