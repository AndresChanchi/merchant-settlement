use accounting/fees
use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use aiken/interval.{Finite, Interval}
use aiken/primitive/bytearray
use cardano/address
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{InlineDatum, Output, Transaction}
use contracts_library/settings/utils.{get_settings_datum}
use merchant/account.{Account}
use merchant/lot.{Lot}

pub type FeePolicy {
  paused: Bool,
  fee_bps: Int,
  fee_key: VerificationKeyHash,
}

pub type PaymentSettings {
  terms: FeePolicy,
}

pub type Terms {
  marker: AssetName,
  merchant: AssetName,
  settlement_policy: PolicyId,
  settlement_name: AssetName,
  gross: Int,
  fee_bps: Int,
  fee_key: VerificationKeyHash,
  expires_at: Int,
  reserve_key: VerificationKeyHash,
  reserve_ada: Int,
  version: Int,
}

pub type Intent {
  terms: Terms,
  customer: Option<VerificationKeyHash>,
}

pub fn key_valid(key: VerificationKeyHash) -> Bool {
  bytearray.length(key) == 28
}

pub fn valid_terms(t: Terms, policy: PolicyId) -> Bool {
  and {
    bytearray.length(policy) == 28,
    bytearray.length(t.marker) == 32,
    bytearray.length(t.merchant) == 32,
    bytearray.length(t.settlement_policy) == 28,
    t.settlement_policy != policy,
    bytearray.length(t.settlement_name) <= 32,
    fees.split(t.gross, t.fee_bps) != None,
    key_valid(t.fee_key),
    key_valid(t.reserve_key),
    t.expires_at > 0,
    t.expires_at <= fees.max_amount,
    t.reserve_ada > 0,
    t.reserve_ada <= fees.max_amount,
    t.version == account.version,
  }
}

pub fn matches_account(t: Terms, anchor: Account) -> Bool {
  and {
    t.merchant == anchor.marker,
    t.settlement_policy == anchor.settlement_policy,
    t.settlement_name == anchor.settlement_name,
    t.version == anchor.version,
  }
}

pub fn lot_owner(t: Terms) -> Lot {
  Lot {
    marker: t.merchant,
    settlement_policy: t.settlement_policy,
    settlement_name: t.settlement_name,
    version: t.version,
  }
}

pub fn read_intent(
  output: Output,
  policy: PolicyId,
  marker: AssetName,
) -> Option<Intent> {
  if and {
    output.address == address.from_script(policy),
    output.reference_script == None,
    assets.quantity_of(output.value, policy, marker) == 1,
  } {
    expect InlineDatum(raw) = output.datum
    expect state: Intent = raw
    let t = state.terms
    let base = assets.add(
      assets.from_lovelace(t.reserve_ada),
      policy,
      marker,
      1,
    )
    let correct_value = when state.customer is {
      None -> output.value == base
      Some(key) ->
        key_valid(key) && output.value == assets.add(
          base,
          t.settlement_policy,
          t.settlement_name,
          t.gross,
        )
    }
    if and {
      valid_terms(t, policy),
      t.marker == marker,
      correct_value,
    } {
      Some(state)
    } else {
      None
    }
  } else {
    None
  }
}

pub fn merchant_anchor(tx: Transaction, policy: PolicyId, t: Terms) -> Account {
  let refs = list.filter(
    tx.reference_inputs,
    fn(i) { assets.quantity_of(i.output.value, policy, t.merchant) != 0 },
  )
  expect [ref] = refs
  expect Some(anchor) = account.read_anchor(ref.output, policy, t.merchant)
  expect matches_account(t, anchor)
  anchor
}

pub fn live_settings(
  tx: Transaction,
  policy: PolicyId,
  name: AssetName,
) -> FeePolicy {
  let refs = list.filter(
    tx.reference_inputs,
    fn(i) { assets.quantity_of(i.output.value, policy, name) != 0 },
  )
  expect [ref] = refs
  expect ref.output.address == address.from_script(policy)
  expect ref.output.reference_script == None
  let datum = get_settings_datum(tx, policy, name)
  expect config: PaymentSettings = datum.current
  let fee = config.terms
  expect and {
      !fee.paused,
      fee.fee_bps >= 0,
      fee.fee_bps <= fees.max_fee_bps,
      key_valid(fee.fee_key),
    }
  fee
}

pub fn before(range: Interval, expiry: Int) -> Bool {
  when (range.lower_bound.bound_type, range.upper_bound.bound_type) is {
    (Finite(lo), Finite(hi)) -> and {
        range.lower_bound.is_inclusive,
        !range.upper_bound.is_inclusive,
        lo >= 0,
        lo < hi,
        hi <= expiry,
      }
    _ -> False
  }
}

pub fn expired(range: Interval, expiry: Int) -> Bool {
  when (range.lower_bound.bound_type, range.upper_bound.bound_type) is {
    (Finite(lo), Finite(hi)) -> and {
        range.lower_bound.is_inclusive,
        !range.upper_bound.is_inclusive,
        lo >= expiry,
        lo < hi,
      }
    _ -> False
  }
}

pub fn reserve_paid(output: Output, t: Terms) -> Bool {
  and {
    output.address == address.from_verification_key(t.reserve_key),
    output.datum == transaction.NoDatum,
    output.reference_script == None,
    output.value == assets.from_lovelace(t.reserve_ada),
  }
}

pub fn principal_paid(
  output: Output,
  t: Terms,
  key: VerificationKeyHash,
  amount: Int,
) -> Bool {
  let ada = assets.lovelace_of(output.value)
  and {
    amount > 0,
    ada > 0,
    output.address == address.from_verification_key(key),
    output.datum == transaction.NoDatum,
    output.reference_script == None,
    output.value == assets.add(
      assets.from_lovelace(ada),
      t.settlement_policy,
      t.settlement_name,
      amount,
    ),
  }
}
