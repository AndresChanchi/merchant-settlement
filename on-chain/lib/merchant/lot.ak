use accounting/fees
use cardano/address
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{InlineDatum, Output}
use merchant/account.{Account}

pub const max_lots = 10

pub type Lot {
  marker: AssetName,
  settlement_policy: PolicyId,
  settlement_name: AssetName,
  version: Int,
}

pub fn matches_account(owner: Lot, anchor: Account) -> Bool {
  and {
    owner.marker == anchor.marker,
    owner.settlement_policy == anchor.settlement_policy,
    owner.settlement_name == anchor.settlement_name,
    owner.version == anchor.version,
  }
}

pub fn valid_output(output: Output, treasury_hash: PolicyId, owner: Lot) -> Bool {
  let ada = assets.lovelace_of(output.value)
  let quantity = assets.quantity_of(
    output.value,
    owner.settlement_policy,
    owner.settlement_name,
  )
  let expected: Data = owner
  when output.datum is {
    InlineDatum(raw) -> and {
        output.address == address.from_script(treasury_hash),
        output.reference_script == None,
        raw == expected,
        ada > 0,
        quantity > 0,
        quantity <= fees.max_amount,
        output.value == assets.add(
          assets.from_lovelace(ada),
          owner.settlement_policy,
          owner.settlement_name,
          quantity,
        ),
      }
    _ -> False
  }
}
