# Independent merchant treasury

Status: Proposed until verification. INV-004, 007, 008, 014, 016, 017,
018, 019, 020, 021, 022.

## Representation and authority

`treasury` is a Plutus V3 spending validator parameterized by the trusted
merchant policy ID. The treasury enterprise address is derived from the
parameterized script hash. `Lot` contains marker, settlement_policy,
settlement_name, version, in that order. It carries positive lovelace and
exactly one non-ADA asset class (the account's settlement asset), with
quantity in [1, 2^63-1], inline datum, no reference script. No NFT is minted
for treasury lots. Direct valid deposits are treasury assets, not receipts.
Malformed direct deposits are outside recognized balances; no recovery is
promised. Wallets must validate outputs before depositing.

Each spend authenticates its own resolved input and datum, then reads exactly
one reference input carrying the claimed marker under the trusted merchant
policy. The account's `read_anchor` validates address, marker, datum and value.
The account's asset and version must match the lot. Its current root threshold
must authorize the exact transaction. No protocol administrator, sponsor,
identity oracle or pause setting supplies treasury authority.

## Group scope

For this first version, all consumed inputs at the treasury payment credential
must be well-formed lots of one account and asset. At most 10 such inputs;
other script/key inputs may pay fees or perform unrelated authorized actions.
The cap is a provisional resource bound pending ledger measurements. Multiple
merchant batches require separate transactions. Independent operations for
the same merchant can share the read-only account reference; disjoint consumed
lots do not contend. The ledger rejects competing spends of the same lot.

## Withdraw

Root-authorized full consumption of selected lots. No continuation required;
root signs the actual body including recipient, fees and change. This slice
does not implement delegated spending limits or a mandatory payout address.
Partial withdrawal is represented by sending change to a fresh valid lot;
any malformed change is a client error and may lock funds. No proof of payment
settlement is inferred from a withdrawal or deposit. The reference anchor and
its reserve are not consumed. No global balance counter or settings check.

## Consolidate

Root-authorized consumption of at least 2 and at most 10 lots belonging to the
same account, with a single continuation at the treasury payment credential.
Redeemer `Consolidate { output_index }` selects it. The exact sum of consumed
lot values (ADA plus settlement asset) is preserved; fees must be funded
separately. The output is a valid lot with unchanged owner, asset and version.
Reject wrong output index, another output at this credential, incorrect
principal, ADA loss, substituted owner or asset, and mint/burn of the
settlement asset during consolidation. If the merged quantity exceeds the
individual lot bound, consolidation is rejected. Every consumed treasury
input independently checks the same group and exact sum: one output cannot
satisfy different groups or separate obligations. Mixing Withdraw and
Consolidate redeemers for one group cannot relax the consolidation obligation;
clients should use the same redeemer on all inputs. The initial transaction
builder will enforce this convention.

No settings dependency: exits remain available during pause. There is no
claim of privacy, aggregate balance storage or mainnet readiness. Unit tests
use synthetic contexts; real devnet execution and budget checks remain gates.
