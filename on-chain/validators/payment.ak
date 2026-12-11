use accounting/fees
use aiken/collection/dict
use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use aiken/fuzz
use aiken/interval.{Finite, Interval, IntervalBound}
use aiken/primitive/bytearray
use authorization/root.{RootPolicy}
use cardano/address.{Script, VerificationKey}
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction, find_input,
  placeholder,
}
use contracts_library/settings/types.{SettingsDatum}
use merchant/account.{Account}
use merchant/lot
use payment/intent.{FeePolicy, Intent, PaymentSettings, Terms}

pub type MintAction {
  Issue { seed: OutputReference, output_index: Int }
  Burn { marker: AssetName }
}

pub type SpendAction {
  Fund { output_index: Int }
  Settle { net_index: Int, fee_index: Option<Int>, reserve_index: Int }
  Refund { customer_index: Int, reserve_index: Int }
  Cancel { reserve_index: Int }
}

fn no_marker_outputs(
  tx: Transaction,
  policy: PolicyId,
  marker: AssetName,
) -> Bool {
  list.all(
    tx.outputs,
    fn(o) { assets.quantity_of(o.value, policy, marker) == 0 },
  )
}

fn one_marker_output(
  tx: Transaction,
  policy: PolicyId,
  marker: AssetName,
) -> Bool {
  list.count(
    tx.outputs,
    fn(o) { assets.quantity_of(o.value, policy, marker) != 0 },
  ) == 1
}

fn at(tx: Transaction, ix: Int) -> Output {
  expect ix >= 0
  expect Some(output) = list.at(tx.outputs, ix)
  output
}

fn mint_exact(
  tx: Transaction,
  policy: PolicyId,
  marker: AssetName,
  quantity: Int,
) -> Bool {
  dict.to_pairs(assets.tokens(tx.mint, policy)) == [Pair(marker, quantity)]
}

fn currency_not_minted(tx: Transaction, t: Terms) -> Bool {
  assets.quantity_of(tx.mint, t.settlement_policy, t.settlement_name) == 0
}

fn single_script_input(tx: Transaction, own_ref: OutputReference) -> Bool {
  list.all(
    tx.inputs,
    fn(i) {
      i.output_reference == own_ref || when
        i.output.address.payment_credential
      is {
        VerificationKey(_) -> True
        Script(_) -> False
      }
    },
  )
}

fn reserve(tx: Transaction, t: Terms, ix: Int) -> Bool {
  intent.reserve_paid(at(tx, ix), t)
}

fn merchant_authorized(
  tx: Transaction,
  merchant_policy: PolicyId,
  t: Terms,
) -> Bool {
  let anchor = intent.merchant_anchor(tx, merchant_policy, t)
  root.authorized(anchor.authority, tx.extra_signatories)
}

fn terminal(tx: Transaction, policy: PolicyId, t: Terms) -> Bool {
  mint_exact(tx, policy, t.marker, -1) && no_marker_outputs(
    tx,
    policy,
    t.marker,
  )
}

validator payment(
  merchant_policy: PolicyId,
  treasury_hash: PolicyId,
  settings_policy: PolicyId,
  settings_name: AssetName,
) {
  mint(action: MintAction, policy: PolicyId, tx: Transaction) {
    when action is {
      Issue { seed, output_index } -> {
        let marker = account.marker_name(seed)
        expect Some(_) = find_input(tx.inputs, seed)
        expect Some(state) = intent.read_intent(
          at(tx, output_index),
          policy,
          marker,
        )
        let t = state.terms
        let settings = intent.live_settings(tx, settings_policy, settings_name)
        and {
          bytearray.length(seed.transaction_id) == 32,
          seed.output_index >= 0,
          policy != merchant_policy,
          policy != treasury_hash,
          policy != settings_policy,
          state.customer == None,
          mint_exact(tx, policy, marker, 1),
          one_marker_output(tx, policy, marker),
          currency_not_minted(tx, t),
          t.fee_bps == settings.fee_bps,
          t.fee_key == settings.fee_key,
          intent.before(tx.validity_range, t.expires_at),
          merchant_authorized(tx, merchant_policy, t),
        }
      }
      Burn { marker } -> {
        let inputs = list.filter(
          tx.inputs,
          fn(i) { assets.quantity_of(i.output.value, policy, marker) != 0 },
        )
        expect [own] = inputs
        expect Some(_) = intent.read_intent(own.output, policy, marker)
        mint_exact(tx, policy, marker, -1) && no_marker_outputs(
          tx,
          policy,
          marker,
        )
      }
    }
  }

  spend(
    datum: Option<Intent>,
    action: SpendAction,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(old) = datum
    expect Some(own) = find_input(tx.inputs, own_ref)
    expect Script(policy) = own.output.address.payment_credential
    let t = old.terms
    expect Some(actual) = intent.read_intent(own.output, policy, t.marker)
    and {
      actual == old,
      policy != merchant_policy,
      policy != treasury_hash,
      policy != settings_policy,
      single_script_input(tx, own_ref),
      currency_not_minted(tx, t),
      when action is {
        Fund { output_index } -> {
          expect Some(next) = intent.read_intent(
            at(tx, output_index),
            policy,
            t.marker,
          )
          expect Some(customer) = next.customer
          let settings = intent.live_settings(
            tx,
            settings_policy,
            settings_name,
          )
          and {
            !settings.paused,
            old.customer == None,
            next.terms == t,
            list.has(tx.extra_signatories, customer),
            dict.to_pairs(assets.tokens(tx.mint, policy)) == [],
            one_marker_output(tx, policy, t.marker),
            intent.before(tx.validity_range, t.expires_at),
          }
        }
        Settle { net_index, fee_index, reserve_index } -> {
          expect Some(_) = old.customer
          let anchor = intent.merchant_anchor(tx, merchant_policy, t)
          expect Some(split) = fees.split(t.gross, t.fee_bps)
          let net_output = at(tx, net_index)
          and {
            intent.matches_account(t, anchor),
            intent.before(tx.validity_range, t.expires_at),
            terminal(tx, policy, t),
            net_index != reserve_index,
            lot.valid_output(net_output, treasury_hash, intent.lot_owner(t)),
            assets.quantity_of(
              net_output.value,
              t.settlement_policy,
              t.settlement_name,
            ) == split.net,
            reserve(tx, t, reserve_index),
            when fee_index is {
              None -> split.fee == 0
              Some(ix) -> and {
                  ix != net_index,
                  ix != reserve_index,
                  intent.principal_paid(at(tx, ix), t, t.fee_key, split.fee),
                }
            },
          }
        }
        Refund { customer_index, reserve_index } -> {
          expect Some(customer) = old.customer
          and {
            terminal(tx, policy, t),
            customer_index != reserve_index,
            intent.principal_paid(at(tx, customer_index), t, customer, t.gross),
            reserve(tx, t, reserve_index),
            intent.expired(tx.validity_range, t.expires_at) || intent.before(
              tx.validity_range,
              t.expires_at,
            ) && list.has(tx.extra_signatories, customer) && merchant_authorized(
              tx,
              merchant_policy,
              t,
            ),
          }
        }
        Cancel { reserve_index } -> and {
            old.customer == None,
            terminal(tx, policy, t),
            reserve(tx, t, reserve_index),
            intent.expired(tx.validity_range, t.expires_at) || intent.before(
              tx.validity_range,
              t.expires_at,
            ) && merchant_authorized(tx, merchant_policy, t),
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

const currency = #"22222222222222222222222222222222222222222222222222222222"

const treasury_hash =
  #"33333333333333333333333333333333333333333333333333333333"

const payment_hash = #"44444444444444444444444444444444444444444444444444444444"

const settings_hash =
  #"55555555555555555555555555555555555555555555555555555555"

const merchant_marker =
  #"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"

const alice = #"01010101010101010101010101010101010101010101010101010101"

const bob = #"02020202020202020202020202020202020202020202020202020202"

const carol = #"03030303030303030303030303030303030303030303030303030303"

const fee_key = #"04040404040404040404040404040404040404040404040404040404"

const settings_name = "settings"

const expiry = 10000

fn ref(ix: Int) -> OutputReference {
  OutputReference {
    transaction_id: #"abababababababababababababababababababababababababababababababab",
    output_index: ix,
  }
}

fn terms() -> Terms {
  Terms {
    marker: account.marker_name(ref(0)),
    merchant: merchant_marker,
    settlement_policy: currency,
    settlement_name: #"555344",
    gross: 10000,
    fee_bps: 100,
    fee_key,
    expires_at: expiry,
    reserve_key: alice,
    reserve_ada: 4_000_000,
    version: 1,
  }
}

fn opened() -> Intent {
  Intent { terms: terms(), customer: None }
}

fn funded() -> Intent {
  Intent { terms: terms(), customer: Some(carol) }
}

fn window(lo: Int, hi: Int) -> Interval {
  Interval {
    lower_bound: IntervalBound { bound_type: Finite(lo), is_inclusive: True },
    upper_bound: IntervalBound { bound_type: Finite(hi), is_inclusive: False },
  }
}

fn key_output(key: VerificationKeyHash, amount: Int, ada: Int) -> Output {
  Output {
    address: address.from_verification_key(key),
    value: assets.add(assets.from_lovelace(ada), currency, #"555344", amount),
    datum: transaction.NoDatum,
    reference_script: None,
  }
}

fn state_output(state: Intent) -> Output {
  let t = state.terms
  let v = assets.add(
    assets.from_lovelace(t.reserve_ada),
    payment_hash,
    t.marker,
    1,
  )
  let value = when state.customer is {
    None -> v
    Some(_) -> assets.add(v, t.settlement_policy, t.settlement_name, t.gross)
  }
  Output {
    address: address.from_script(payment_hash),
    value,
    datum: InlineDatum(state),
    reference_script: None,
  }
}

fn anchor_ref() -> Input {
  Input {
    output_reference: ref(90),
    output: Output {
      address: address.from_script(merchant_hash),
      value: assets.add(
        assets.from_lovelace(3_000_000),
        merchant_hash,
        merchant_marker,
        1,
      ),
      datum: InlineDatum(
        Account {
          marker: merchant_marker,
          settlement_policy: currency,
          settlement_name: #"555344",
          authority: RootPolicy { members: [alice, bob], threshold: 2 },
          version: 1,
          revision: 0,
        },
      ),
      reference_script: None,
    },
  }
}

fn settings_ref(paused: Bool, rate: Int) -> Input {
  let current: Data = PaymentSettings {
    terms: FeePolicy { paused, fee_bps: rate, fee_key },
  }
  Input {
    output_reference: ref(91),
    output: Output {
      address: address.from_script(settings_hash),
      value: assets.add(
        assets.from_lovelace(3_000_000),
        settings_hash,
        settings_name,
        1,
      ),
      datum: InlineDatum(
        SettingsDatum { current, next: None, next_apply: None },
      ),
      reference_script: None,
    },
  }
}

fn issue_tx() -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [
      Input {
        output_reference: ref(0),
        output: key_output(alice, 0, 10_000_000),
      },
    ],
    reference_inputs: [anchor_ref(), settings_ref(False, 100)],
    outputs: [state_output(opened())],
    mint: assets.from_asset(payment_hash, terms().marker, 1),
    validity_range: window(100, expiry),
    extra_signatories: [alice, bob],
  }
}

fn own(state: Intent) -> Input {
  Input { output_reference: ref(1), output: state_output(state) }
}

fn fund_tx() -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [own(opened())],
    reference_inputs: [settings_ref(False, 200)],
    outputs: [state_output(funded())],
    validity_range: window(100, expiry),
    extra_signatories: [carol],
  }
}

fn net_output(t: Terms, net: Int) -> Output {
  Output {
    address: address.from_script(treasury_hash),
    value: assets.add(assets.from_lovelace(2_000_000), currency, #"555344", net),
    datum: InlineDatum(intent.lot_owner(t)),
    reference_script: None,
  }
}

fn terminal_tx(state: Intent, outputs: List<Output>) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [own(state)],
    reference_inputs: [anchor_ref()],
    outputs,
    mint: assets.from_asset(payment_hash, state.terms.marker, -1),
    validity_range: window(100, expiry),
  }
}

fn settle_tx() -> Transaction {
  terminal_tx(
    funded(),
    [
      net_output(terms(), 9900),
      key_output(fee_key, 100, 2_000_000),
      key_output(alice, 0, 4_000_000),
    ],
  )
}

fn refund_tx() -> Transaction {
  Transaction {
    ..terminal_tx(
      funded(),
      [key_output(carol, 10000, 2_000_000), key_output(alice, 0, 4_000_000)],
    ),
    validity_range: window(expiry, expiry + 100),
    reference_inputs: [],
  }
}

fn cancel_tx() -> Transaction {
  Transaction {
    ..terminal_tx(opened(), [key_output(alice, 0, 4_000_000)]),
    validity_range: window(expiry, expiry + 100),
    reference_inputs: [],
  }
}

fn issue(tx: Transaction) -> Bool {
  payment.mint(
    merchant_hash,
    treasury_hash,
    settings_hash,
    settings_name,
    Issue { seed: ref(0), output_index: 0 },
    payment_hash,
    tx,
  )
}

fn burn(tx: Transaction) -> Bool {
  payment.mint(
    merchant_hash,
    treasury_hash,
    settings_hash,
    settings_name,
    Burn { marker: terms().marker },
    payment_hash,
    tx,
  )
}

fn spend(state: Intent, action: SpendAction, tx: Transaction) -> Bool {
  payment.spend(
    merchant_hash,
    treasury_hash,
    settings_hash,
    settings_name,
    Some(state),
    action,
    ref(1),
    tx,
  )
}

fn fund(tx: Transaction) -> Bool {
  spend(opened(), Fund { output_index: 0 }, tx)
}

fn settle(tx: Transaction) -> Bool {
  spend(
    funded(),
    Settle { net_index: 0, fee_index: Some(1), reserve_index: 2 },
    tx,
  )
}

fn refund(tx: Transaction) -> Bool {
  spend(funded(), Refund { customer_index: 0, reserve_index: 1 }, tx)
}

fn cancel(tx: Transaction) -> Bool {
  spend(opened(), Cancel { reserve_index: 0 }, tx)
}

test issue_authorized() {
  issue(issue_tx())
}

test issue_missing_seed() fail {
  issue(Transaction { ..issue_tx(), inputs: [] })
}

test issue_missing_threshold() {
  !issue(Transaction { ..issue_tx(), extra_signatories: [alice] })
}

test issue_paused() fail {
  issue(
    Transaction {
      ..issue_tx(),
      reference_inputs: [anchor_ref(), settings_ref(True, 100)],
    },
  )
}

test issue_fee_snapshot_mismatch() {
  !issue(
    Transaction {
      ..issue_tx(),
      reference_inputs: [anchor_ref(), settings_ref(False, 200)],
    },
  )
}

test issue_wrong_mint() {
  !issue(
    Transaction {
      ..issue_tx(),
      mint: assets.from_asset(payment_hash, terms().marker, 2),
    },
  )
}

test issue_funded_rejected() {
  !issue(Transaction { ..issue_tx(), outputs: [state_output(funded())] })
}

test issue_after_expiry() {
  !issue(
    Transaction { ..issue_tx(), validity_range: window(expiry, expiry + 1) },
  )
}

test fund_exact_even_after_fee_change() {
  fund(fund_tx())
}

test fund_unsigned_customer() {
  !fund(Transaction { ..fund_tx(), extra_signatories: [] })
}

test fund_paused() fail {
  fund(Transaction { ..fund_tx(), reference_inputs: [settings_ref(True, 100)] })
}

test fund_missing_settings() fail {
  fund(Transaction { ..fund_tx(), reference_inputs: [] })
}

test fund_underfunded() fail {
  let o = state_output(funded())
  fund(
    Transaction {
      ..fund_tx(),
      outputs: [
        Output { ..o, value: assets.add(o.value, currency, #"555344", -1) },
      ],
    },
  )
}

test fund_overfunded() fail {
  let o = state_output(funded())
  fund(
    Transaction {
      ..fund_tx(),
      outputs: [
        Output { ..o, value: assets.add(o.value, currency, #"555344", 1) },
      ],
    },
  )
}

test fund_changed_terms() {
  let state = Intent { ..funded(), terms: Terms { ..terms(), fee_bps: 200 } }
  !fund(Transaction { ..fund_tx(), outputs: [state_output(state)] })
}

test fund_crosses_expiry() {
  !fund(
    Transaction { ..fund_tx(), validity_range: window(expiry - 1, expiry + 1) },
  )
}

test fund_unbounded_range() {
  !fund(Transaction { ..fund_tx(), validity_range: interval.everything })
}

test fund_empty_interval() {
  !fund(Transaction { ..fund_tx(), validity_range: window(100, 100) })
}

test settle_permissionless() {
  settle(settle_tx()) && burn(settle_tx())
}

test settle_wrong_net() {
  !settle(
    Transaction {
      ..settle_tx(),
      outputs: [
        net_output(terms(), 9899),
        key_output(fee_key, 100, 2_000_000),
        key_output(alice, 0, 4_000_000),
      ],
    },
  )
}

test settle_wrong_fee_recipient() {
  !settle(
    Transaction {
      ..settle_tx(),
      outputs: [
        net_output(terms(), 9900),
        key_output(bob, 100, 2_000_000),
        key_output(alice, 0, 4_000_000),
      ],
    },
  )
}

test settle_wrong_reserve() {
  !settle(
    Transaction {
      ..settle_tx(),
      outputs: [
        net_output(terms(), 9900),
        key_output(fee_key, 100, 2_000_000),
        key_output(alice, 0, 3_999_999),
      ],
    },
  )
}

test settle_missing_burn() {
  !settle(Transaction { ..settle_tx(), mint: assets.zero })
}

test settle_expired() {
  !settle(
    Transaction { ..settle_tx(), validity_range: window(expiry, expiry + 1) },
  )
}

test settle_missing_anchor() fail {
  settle(Transaction { ..settle_tx(), reference_inputs: [] })
}

test settle_second_script_input() {
  let other = Input { output_reference: ref(2), output: state_output(funded()) }
  !settle(Transaction { ..settle_tx(), inputs: [own(funded()), other] })
}

test settle_duplicate_role() {
  !spend(
    funded(),
    Settle { net_index: 0, fee_index: Some(0), reserve_index: 2 },
    settle_tx(),
  )
}

test settle_zero_fee() {
  let t = Terms { ..terms(), fee_bps: 0 }
  let state = Intent { terms: t, customer: Some(carol) }
  let tx = terminal_tx(
    state,
    [net_output(t, 10000), key_output(alice, 0, 4_000_000)],
  )
  spend(state, Settle { net_index: 0, fee_index: None, reserve_index: 1 }, tx) && burn(
    tx,
  )
}

test refund_expired_permissionless() {
  refund(refund_tx()) && burn(refund_tx())
}

test refund_early_both_authorized() {
  refund(
    Transaction {
      ..refund_tx(),
      validity_range: window(100, expiry),
      reference_inputs: [anchor_ref()],
      extra_signatories: [alice, bob, carol],
    },
  )
}

test refund_early_customer_only() {
  !refund(
    Transaction {
      ..refund_tx(),
      validity_range: window(100, expiry),
      reference_inputs: [anchor_ref()],
      extra_signatories: [carol],
    },
  )
}

test refund_wrong_recipient() {
  !refund(
    Transaction {
      ..refund_tx(),
      outputs: [
        key_output(bob, 10000, 2_000_000),
        key_output(alice, 0, 4_000_000),
      ],
    },
  )
}

test refund_principal_loss() {
  !refund(
    Transaction {
      ..refund_tx(),
      outputs: [
        key_output(carol, 9999, 2_000_000),
        key_output(alice, 0, 4_000_000),
      ],
    },
  )
}

test refund_crosses_expiry() {
  !refund(
    Transaction {
      ..refund_tx(),
      validity_range: window(expiry - 1, expiry + 1),
    },
  )
}

test cancel_expired_permissionless() {
  cancel(cancel_tx()) && burn(cancel_tx())
}

test cancel_early_authorized() {
  cancel(
    Transaction {
      ..cancel_tx(),
      validity_range: window(100, expiry),
      reference_inputs: [anchor_ref()],
      extra_signatories: [alice, bob],
    },
  )
}

test cancel_early_unauthorized() {
  !cancel(
    Transaction {
      ..cancel_tx(),
      validity_range: window(100, expiry),
      reference_inputs: [anchor_ref()],
    },
  )
}

test cancel_funded_rejected() {
  !spend(
    funded(),
    Cancel { reserve_index: 0 },
    terminal_tx(funded(), [key_output(alice, 0, 4_000_000)]),
  )
}

test burn_without_input() fail {
  burn(Transaction { ..settle_tx(), inputs: [] })
}

test burn_marker_continuation_rejected() {
  !burn(Transaction { ..settle_tx(), outputs: [state_output(funded())] })
}

test settle_rejects_currency_mint() {
  let tx = settle_tx()
  !settle(
    Transaction { ..tx, mint: assets.add(tx.mint, currency, #"555344", 1) },
  )
}

test settle_no_fee_output_rejected() {
  !spend(
    funded(),
    Settle { net_index: 0, fee_index: None, reserve_index: 2 },
    settle_tx(),
  )
}

test settle_cross_deployment_input_rejected() {
  let other = Input {
    output_reference: ref(2),
    output: net_output(terms(), 100),
  }
  !settle(Transaction { ..settle_tx(), inputs: [own(funded()), other] })
}

test refund_early_merchant_only() {
  !refund(
    Transaction {
      ..refund_tx(),
      validity_range: window(100, expiry),
      reference_inputs: [anchor_ref()],
      extra_signatories: [alice, bob],
    },
  )
}

test fund_reserve_change_rejected() {
  let t = Terms { ..terms(), reserve_ada: 4_000_001 }
  !fund(
    Transaction {
      ..fund_tx(),
      outputs: [state_output(Intent { terms: t, customer: Some(carol) })],
    },
  )
}

test issue_settings_wrong_address() fail {
  let correct = settings_ref(False, 100)
  let wrong = Input {
    ..correct,
    output: Output {
      ..correct.output,
      address: address.from_verification_key(alice),
    },
  }
  issue(Transaction { ..issue_tx(), reference_inputs: [anchor_ref(), wrong] })
}

test prop_settlement_exact(gross via fuzz.int_between(100, 1000000000)) {
  let t = Terms { ..terms(), gross }
  let state = Intent { terms: t, customer: Some(carol) }
  let fee = gross / 100
  let tx = terminal_tx(
    state,
    [
      net_output(t, gross - fee),
      key_output(fee_key, fee, 2_000_000),
      key_output(alice, 0, 4_000_000),
    ],
  )
  let action = Settle { net_index: 0, fee_index: Some(1), reserve_index: 2 }
  spend(state, action, tx) && !spend(
    state,
    action,
    Transaction {
      ..tx,
      outputs: [
        net_output(t, gross - fee - 1),
        key_output(fee_key, fee, 2_000_000),
        key_output(alice, 0, 4_000_000),
      ],
    },
  )
}
