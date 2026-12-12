use aiken/collection/dict
use aiken/collection/list
use aiken/crypto
use aiken/interval.{Finite, Interval, IntervalBound}
use aiken/primitive/bytearray
use cardano/address.{Script}
use cardano/assets.{PolicyId}
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction, find_input,
  placeholder,
}
use identity/jwk_snapshot.{JwkCommitment, Snapshot}
use merchant/account

pub type RegistryAction {
  Publish { output_index: Int, signature: ByteArray }
}

// A registry is identified by its parameterized policy and one-shot seed.
// The signed deployment domain binds the snapshot to a pinned network and seed.
fn deployment_id(network_domain: ByteArray, seed: OutputReference) -> ByteArray {
  crypto.blake2b_256(
    bytearray.concat(network_domain, account.marker_name(seed)),
  )
}

fn read_registry(
  output: Output,
  policy: PolicyId,
  deployment: ByteArray,
) -> Option<Snapshot> {
  if and {
    output.address == address.from_script(policy),
    output.reference_script == None,
    assets.lovelace_of(output.value) > 0,
    assets.has_nft_strict(output.value, policy, deployment),
  } {
    expect InlineDatum(raw) = output.datum
    expect snapshot: Snapshot = raw
    if snapshot.deployment == deployment && jwk_snapshot.well_formed(snapshot) {
      Some(snapshot)
    } else {
      None
    }
  } else {
    None
  }
}

fn fresh(
  snapshot: Snapshot,
  deployment: ByteArray,
  previous: Int,
  range: Interval,
  oracle: ByteArray,
  signature: ByteArray,
) -> Bool {
  when (range.lower_bound.bound_type, range.upper_bound.bound_type) is {
    (Finite(lo), Finite(hi)) -> and {
        range.lower_bound.is_inclusive,
        !range.upper_bound.is_inclusive,
        lo >= 0,
        jwk_snapshot.valid_update(
          snapshot,
          deployment,
          previous,
          lo,
          hi,
          oracle,
          signature,
        ),
      }
    _ -> False
  }
}

fn one_output(tx: Transaction, policy: PolicyId, marker: ByteArray) -> Bool {
  list.count(
    tx.outputs,
    fn(o) { assets.quantity_of(o.value, policy, marker) != 0 },
  ) == 1
}

validator jwk_registry(
  network_domain: ByteArray,
  seed: OutputReference,
  oracle: ByteArray,
) {
  mint(action: RegistryAction, policy: PolicyId, tx: Transaction) {
    let Publish { output_index, signature } = action
    let deployment = deployment_id(network_domain, seed)
    expect Some(_) = find_input(tx.inputs, seed)
    expect Some(output) = list.at(tx.outputs, output_index)
    expect Some(next) = read_registry(output, policy, deployment)
    and {
      bytearray.length(network_domain) == 32,
      bytearray.length(seed.transaction_id) == 32,
      seed.output_index >= 0,
      output_index >= 0,
      dict.to_pairs(assets.tokens(tx.mint, policy)) == [Pair(deployment, 1)],
      one_output(tx, policy, deployment),
      fresh(next, deployment, -1, tx.validity_range, oracle, signature),
    }
  }

  spend(
    datum: Option<Snapshot>,
    action: RegistryAction,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    let Publish { output_index, signature } = action
    let deployment = deployment_id(network_domain, seed)
    expect Some(old) = datum
    expect Some(own) = find_input(tx.inputs, own_ref)
    expect Script(policy) = own.output.address.payment_credential
    expect Some(actual) = read_registry(own.output, policy, deployment)
    expect Some(output) = list.at(tx.outputs, output_index)
    expect Some(next) = read_registry(output, policy, deployment)
    and {
      bytearray.length(network_domain) == 32,
      old == actual,
      output_index >= 0,
      dict.to_pairs(assets.tokens(tx.mint, policy)) == [],
      one_output(tx, policy, deployment),
      output.value == own.output.value,
      fresh(
        next,
        deployment,
        old.observed_at,
        tx.validity_range,
        oracle,
        signature,
      ),
    }
  }

  else(_) {
    fail
  }
}

// Public test-only key and signatures, not a live Lit oracle.
const test_network =
  #"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"

const test_policy = #"11111111111111111111111111111111111111111111111111111111"

const test_oracle =
  #"0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798"

const wrong_oracle =
  #"02ed6d9bc3448f083af9c7804a37388b2430673ece028c061de3ed9e58c5187056"

const signed =
  #"54ff9d1e5e2667d7e297b0748f0711254c585784463b1eeda7249add0bf2ed2b0b9ff31776c41119db66a43adda87a89a974e9c89c4c701deedfae6a2c49c512"

const observed = 1700000000000

const expires = 1700000060000

fn test_seed() -> OutputReference {
  OutputReference {
    transaction_id: #"abababababababababababababababababababababababababababababababab",
    output_index: 0,
  }
}

fn own_ref() -> OutputReference {
  OutputReference { ..test_seed(), output_index: 1 }
}

fn sample() -> Snapshot {
  Snapshot {
    deployment: deployment_id(test_network, test_seed()),
    observed_at: observed,
    expires_at: expires,
    keys: [
      JwkCommitment {
        kid_hash: #"1111111111111111111111111111111111111111111111111111111111111111",
        modulus_hash: #"2222222222222222222222222222222222222222222222222222222222222222",
      },
    ],
  }
}

fn window(lo: Int, hi: Int) -> Interval {
  Interval {
    lower_bound: IntervalBound { bound_type: Finite(lo), is_inclusive: True },
    upper_bound: IntervalBound { bound_type: Finite(hi), is_inclusive: False },
  }
}

fn anchor(snapshot: Snapshot) -> Output {
  Output {
    address: address.from_script(test_policy),
    value: assets.from_lovelace(5_000_000)
      |> assets.add(test_policy, deployment_id(test_network, test_seed()), 1),
    datum: InlineDatum(snapshot),
    reference_script: None,
  }
}

fn action() -> RegistryAction {
  Publish { output_index: 0, signature: signed }
}

fn mint_tx() -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [
      Input {
        output_reference: test_seed(),
        output: Output {
          ..anchor(sample()),
          value: assets.from_lovelace(10_000_000),
          address: address.from_verification_key(
            #"01010101010101010101010101010101010101010101010101010101",
          ),
          datum: transaction.NoDatum,
        },
      },
    ],
    outputs: [anchor(sample())],
    mint: assets.from_asset(
      test_policy,
      deployment_id(test_network, test_seed()),
      1,
    ),
    validity_range: window(observed, observed + 1000),
  }
}

fn old() -> Snapshot {
  // An expired but structurally sound authenticated previous snapshot.
  Snapshot {
    ..sample(),
    observed_at: observed - 120000,
    expires_at: observed - 60000,
  }
}

fn refresh_tx(previous: Snapshot) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [Input { output_reference: own_ref(), output: anchor(previous) }],
    outputs: [anchor(sample())],
    validity_range: window(observed, observed + 1000),
  }
}

fn init(tx: Transaction) -> Bool {
  jwk_registry.mint(
    test_network,
    test_seed(),
    test_oracle,
    action(),
    test_policy,
    tx,
  )
}

fn update(previous: Snapshot, tx: Transaction) -> Bool {
  jwk_registry.spend(
    test_network,
    test_seed(),
    test_oracle,
    Some(previous),
    action(),
    own_ref(),
    tx,
  )
}

test registry_deployment_vector() {
  deployment_id(test_network, test_seed()) == #"27278eb30f2cf18a353534967e0dba364c82dafa930d0077e3babadc311226fa"
}

test registry_signed_init() {
  init(mint_tx())
}

test registry_permissionless_refresh_after_expiry() {
  update(old(), refresh_tx(old()))
}

test registry_wrong_signer() {
  !jwk_registry.mint(
    test_network,
    test_seed(),
    wrong_oracle,
    action(),
    test_policy,
    mint_tx(),
  )
}

test registry_wrong_signature() {
  !jwk_registry.mint(
    test_network,
    test_seed(),
    test_oracle,
    Publish { output_index: 0, signature: #"00" },
    test_policy,
    mint_tx(),
  )
}

test registry_replay_rejected() {
  !update(sample(), refresh_tx(sample()))
}

test registry_missing_seed() fail {
  init(Transaction { ..mint_tx(), inputs: [] })
}

test registry_extra_mint_rejected() {
  !init(
    Transaction {
      ..mint_tx(),
      mint: assets.from_asset(
        test_policy,
        deployment_id(test_network, test_seed()),
        2,
      ),
    },
  )
}

test registry_duplicate_output_rejected() {
  !init(
    Transaction { ..mint_tx(), outputs: [anchor(sample()), anchor(sample())] },
  )
}

test registry_expired_signature_rejected() {
  !init(Transaction { ..mint_tx(), validity_range: window(observed, expires) })
}

test registry_future_signature_rejected() {
  !init(
    Transaction {
      ..mint_tx(),
      validity_range: window(observed - 1, observed + 1000),
    },
  )
}

test registry_unbounded_rejected() {
  !init(Transaction { ..mint_tx(), validity_range: interval.everything })
}

test registry_wrong_address() fail {
  init(
    Transaction {
      ..mint_tx(),
      outputs: [
        Output {
          ..anchor(sample()),
          address: address.from_verification_key(
            #"01010101010101010101010101010101010101010101010101010101",
          ),
        },
      ],
    },
  )
}

test registry_no_reserve_theft() {
  !update(
    old(),
    Transaction {
      ..refresh_tx(old()),
      outputs: [
        Output {
          ..anchor(sample()),
          value: assets.from_lovelace(4_000_000)
            |> assets.add(
                test_policy,
                deployment_id(test_network, test_seed()),
                1,
              ),
        },
      ],
    },
  )
}

test registry_no_mint_during_refresh() {
  !update(
    old(),
    Transaction {
      ..refresh_tx(old()),
      mint: assets.from_asset(
        test_policy,
        deployment_id(test_network, test_seed()),
        -1,
      ),
    },
  )
}

test registry_altered_keys_rejected() {
  let changed = Snapshot {
    ..sample(),
    keys: [
      JwkCommitment {
        kid_hash: #"1111111111111111111111111111111111111111111111111111111111111111",
        modulus_hash: #"3333333333333333333333333333333333333333333333333333333333333333",
      },
    ],
  }
  !update(
    old(),
    Transaction { ..refresh_tx(old()), outputs: [anchor(changed)] },
  )
}

test registry_wrong_deployment() fail {
  init(
    Transaction {
      ..mint_tx(),
      outputs: [
        anchor(
          Snapshot {
            ..sample(),
            deployment: #"cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd",
          },
        ),
      ],
    },
  )
}

test registry_wrong_network() fail {
  jwk_registry.mint(
    #"dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
    test_seed(),
    test_oracle,
    action(),
    test_policy,
    mint_tx(),
  )
}
