# Merchant account anchor

Status: Proposed. INV-007, INV-009, INV-014/015/016/018/020/021.

## Representation

One unparameterized Plutus V3 multi-purpose script `merchant` handles mint
and spend, sharing its policy ID and payment script hash. Identity is the
pair (merchant policy ID, marker asset name). The marker name is
Blake2b-256(serialise_data(seed OutputReference)), exactly 32 bytes. A mint
consumes that seed in the transaction. Ledger single-spend plus collision
resistance provides one-shot identity. No burn or alternate mint branch.
The address is the enterprise address of that script (no stake credential).
The output contains exactly one marker, positive ADA and no other assets,
inline `Account`, no reference script. `Account` fields in order: marker,
settlement_policy, settlement_name, authority (RootPolicy), version, revision.
Settlement policy is a 28-byte non-ADA policy distinct from this marker
policy; asset name <=32 bytes. Version 1, revision in [0, 2^63-1]. These
constraints are local shape checks, not proof of existence; anchor references
must use the deployment's trusted policy ID, not a claimant-selected script.

## Create (mint)

Redeemer `Create { seed, output_index }`. Preconditions: actual seed input,
32-byte tx ID and nonnegative index, exactly one minted token under this
policy with expected marker and +1 quantity, indexed output authenticates
marker and account, revision=0, root threshold signs. No additional output
carrying this marker. No protocol administrator approval. Ledger enforces
input spending authorization and conservation. Fee inputs/other mint policies
are not restricted merely for existing. Post: persistent anchor created.

## Rotate (spend)

Redeemer `Rotate { output_index }`. Authenticate own input by output
reference, actual inline datum and script hash, marker and exact asset shape.
No mint/burn under this policy. Indexed continuation is a unique output
carrying the same marker at the same script, preserves full anchor value
(including ADA), settlement asset and version, increments revision exactly
by one, changes root policy, requires old AND new thresholds. No other
account is granted authority. No close, reserve withdrawal or implicit
upgrade in this slice. Normal financial operations reference anchors rather
than consume them. A rotation may conflict with a stale reference: rebuild
only after reconciliation and renewed authorization.

Future consumers must authenticate reference input using the expected
merchant policy and marker, with inline datum shape and account policy checks.
This validator does not yet implement treasury or payment spending; its
standalone unit tests are not real ledger integration evidence.
