use aiken/collection/dict
use aiken/collection/list
use aiken/primitive/bytearray
use cardano/address.{VerificationKey}
use cardano/assets
use cardano/transaction.{
  InlineDatum, NoDatum, Output, OutputReference, Transaction, find_input,
}

pub type Action {
  Add { index: Int }
  Pay { index: Int, first: Int, second: Int }
}

fn read(o: Output, policy: ByteArray) -> (Int, List<ByteArray>) {
  expect InlineDatum(d) = o.datum
  expect entries: List<ByteArray> = d
  expect o.address == address.from_script(policy)
  expect o.reference_script == None
  expect assets.has_nft_strict(o.value, policy, "pool")
  let ada = assets.lovelace_of(o.value)
  expect ada >= 10_000_000
  expect ( ada - 10_000_000 ) % 25_000_000 == 0
  expect list.length(entries) + ( ada - 10_000_000 ) / 25_000_000 <= 40
  (ada, entries)
}

fn allowed(history: List<ByteArray>, key: ByteArray) -> Bool {
  bytearray.length(key) == 28 && list.count(history, fn(x) { x == key }) < 4
}

validator community_v2(seed: OutputReference) {
  mint(index: Int, policy: assets.PolicyId, tx: Transaction) {
    expect Some(_) = find_input(tx.inputs, seed)
    expect Some(o) = list.at(tx.outputs, index)
    let (ada, entries) = read(o, policy)
    and {
      entries == [],
      ada > 10_000_000,
      dict.to_pairs(assets.tokens(tx.mint, policy)) == [Pair("pool", 1)],
    }
  }

  spend(
    _datum: Option<Data>,
    action: Action,
    own: OutputReference,
    tx: Transaction,
  ) {
    expect Some(input) = find_input(tx.inputs, own)
    expect address.Script(policy) = input.output.address.payment_credential
    expect assets.is_zero(tx.mint)
    expect
      list.count(
        tx.inputs,
        fn(i) {
          when i.output.address.payment_credential is {
            address.Script(_) -> True
            _ -> False
          }
        },
      ) == 1
    let (amount, history) = read(input.output, policy)
    when action is {
      Add { index } -> {
        expect Some(o) = list.at(tx.outputs, index)
        let (next, entries) = read(o, policy)
        next > amount && entries == history
      }
      Pay { index, first, second } -> {
        expect Some(o) = list.at(tx.outputs, index)
        let (next, entries) = read(o, policy)
        expect Some(a) = list.at(tx.outputs, first)
        expect Some(b) = list.at(tx.outputs, second)
        expect VerificationKey(key) = a.address.payment_credential
        and {
          allowed(history, key),
          entries == [key, ..history],
          next == amount - 25_000_000,
          a.address == b.address,
          a.datum == NoDatum,
          b.datum == NoDatum,
          a.reference_script == None,
          b.reference_script == None,
          a.value == assets.from_lovelace(19_000_000),
          b.value == assets.from_lovelace(5_000_000),
        }
      }
    }
  }

  else(_) {
    fail
  }
}

const alice = #"11111111111111111111111111111111111111111111111111111111"

test first_claim() {
  allowed([], alice)
}

test second_claim() {
  allowed([alice], alice)
}

test third_claim() {
  allowed([alice, alice], alice)
}

test invalid_key() {
  !allowed([], #"00")
}

test fourth_claim() {
  allowed([alice, alice, alice], alice)
}

test fifth_claim_rejected() {
  !allowed([alice, alice, alice, alice], alice)
}
