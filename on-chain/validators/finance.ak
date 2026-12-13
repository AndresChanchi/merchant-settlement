use aiken/collection/list
use aiken/primitive/bytearray
use cardano/address.{Script}
use cardano/assets
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction, find_input,
  placeholder,
}

pub type Action {
  Exit
  Trade(Int)
}

// The fixed deposit follows the provider. It never sets the exchange rate.
fn reserves(o: Output, policy: ByteArray) -> (Int, Int) {
  let ada = assets.lovelace_of(o.value)
  let tokens = assets.quantity_of(o.value, policy, "MS-TEST")
  expect ada > 3_000_000 && tokens > 0
  expect
    o.value == assets.add(assets.from_lovelace(ada), policy, "MS-TEST", tokens)
  (ada - 3_000_000, tokens)
}

fn exchange(x: Int, y: Int, next_x: Int, next_y: Int) -> Bool {
  let paid = next_x - x
  let got = y - next_y
  // Round down in favor of the liquidity provider.
  paid > 0 && got > 0 && got == paid * 997 * y / ( x * 1000 + paid * 997 )
}

validator finance {
  spend(
    datum: Option<List<ByteArray>>,
    action: Action,
    own: OutputReference,
    tx: Transaction,
  ) {
    expect Some([owner, ..tail]) = datum
    expect bytearray.length(owner) == 28
    when action is {
      Exit -> list.has(tx.extra_signatories, owner)
      Trade(index) -> {
        expect [policy] = tail
        expect bytearray.length(policy) == 28
        expect assets.is_zero(tx.mint)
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
        expect Some(input) = find_input(tx.inputs, own)
        let old = input.output
        expect Some(next) = list.at(tx.outputs, index)
        expect old.datum == InlineDatum([owner, policy])
        expect next.datum == old.datum && next.address == old.address
        expect old.reference_script == None && next.reference_script == None
        let (x, y) = reserves(old, policy)
        let (a, b) = reserves(next, policy)
        exchange(x, y, a, b) || exchange(y, x, b, a)
      }
    }
  }

  else(_) {
    fail
  }
}

const alice = #"11111111111111111111111111111111111111111111111111111111"

const bob = #"22222222222222222222222222222222222222222222222222222222"

const currency = #"33333333333333333333333333333333333333333333333333333333"

fn ref() -> OutputReference {
  OutputReference {
    transaction_id: #"abababababababababababababababababababababababababababababababab",
    output_index: 0,
  }
}

fn sample(owner: ByteArray, a: Int, b: Int) -> Output {
  Output {
    address: address.from_script(bob),
    value: assets.from_lovelace(a) |> assets.add(currency, "MS-TEST", b),
    datum: InlineDatum([owner, currency]),
    reference_script: None,
  }
}

fn trial(next: Output) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [
      Input { output_reference: ref(), output: sample(alice, 23000000, 10000) },
    ],
    outputs: [next],
  }
}

fn trade(next: Output) -> Bool {
  finance.spend(Some([alice, currency]), Trade(0), ref(), trial(next))
}

test buys_at_exact_floor() {
  trade(sample(alice, 25000000, 9094))
}

test one_extra_token_fails() {
  !trade(sample(alice, 25000000, 9093))
}

test reverse_swap() {
  trade(
    sample(
      alice,
      23000000 - 1000 * 997 * 20000000 / ( 10000 * 1000 + 1000 * 997 ),
      11000,
    ),
  )
}

test cannot_change_owner() fail {
  trade(sample(bob, 25000000, 9094))
}

test cannot_drain_both() {
  !trade(sample(alice, 22000000, 9000))
}

test no_free_swap() {
  !trade(sample(alice, 23000000, 9999))
}

test cannot_share_continuation() fail {
  let tx = trial(sample(alice, 25000000, 9094))
  let other = Input {
    output_reference: OutputReference { ..ref(), output_index: 1 },
    output: sample(alice, 23000000, 10000),
  }
  finance.spend(
    Some([alice, currency]),
    Trade(0),
    ref(),
    Transaction { ..tx, inputs: [other, ..tx.inputs] },
  )
}

test close_requires_provider() {
  let tx = trial(sample(alice, 25000000, 9094))
  !finance.spend(Some([alice, currency]), Exit, ref(), tx) && finance.spend(
    Some([alice, currency]),
    Exit,
    ref(),
    Transaction { ..tx, extra_signatories: [alice] },
  )
}

test credit_requires_beneficiary() {
  let out = Output {
    ..sample(alice, 6000000, 1),
    value: assets.from_lovelace(6000000),
    datum: InlineDatum([bob]),
  }
  let tx = Transaction {
    ..placeholder,
    inputs: [Input { output_reference: ref(), output: out }],
    extra_signatories: [alice],
  }
  !finance.spend(Some([bob]), Exit, ref(), tx) && finance.spend(
    Some([bob]),
    Exit,
    ref(),
    Transaction { ..tx, extra_signatories: [bob] },
  )
}

test credit_is_not_liquidity() fail {
  finance.spend(
    Some([alice]),
    Trade(0),
    ref(),
    trial(sample(alice, 25000000, 9094)),
  )
}
