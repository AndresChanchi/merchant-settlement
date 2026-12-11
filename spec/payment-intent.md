# Payment intent lifecycle (v1)

Status: proposed until tests and ledger execution. INV-001..013, 016..021.

A multipurpose payment validator is parameterized by merchant policy, treasury
script hash, payment Settings NFT policy/name. Deploy in that order. Payment
Settings is a separate typed ContractsLibrary instance from the example gift
card Settings. Current data is `PaymentSettings { terms: FeePolicy }` where
FeePolicy contains paused, fee_bps, fee_key (28-byte payment key hash). Only
current settings are read; delayed proposal/apply uses ContractsLibrary. The
policy/name and Settings script enterprise address are trusted parameters.

`Terms` fields in declaration order: marker, merchant, settlement_policy,
settlement_name, gross, fee_bps, fee_key, expires_at, reserve_key, reserve_ada,
version. `Intent { terms, customer }` has None for Open, Some(payment key hash)
for Funded. Keys use enterprise addresses in this slice; stake/script payees
are not supported. Marker is Blake2b-256 of serialized consumed OutputReference
(same derivation as merchant marker, distinct policy namespace). Only one
intent per issue/transition under this policy; marker never leaves its script.
Exact value is reserve ADA + marker + gross iff funded. Inline datum, no
reference script. All amounts in smallest units. Reserve must satisfy ledger
minimum ADA for both states; builder checks actual protocol parameters.

Issue: consume seed, mint exactly one marker, validate initial Open output,
current live settings, exact fee snapshot, authentic merchant reference and
current root threshold. Finite nonempty validity range entirely before expiry.
Fund: consume one Open, recreate exact terms and reserve with exactly gross,
customer key signs; current settings live, fee policy changes do not change terms.
Settle: Funded, before expiry, no additional merchant/customer authorization,
authentic merchant reference, exact net treasury lot, exact positive fee to
snapshotted key (no fee output index if zero), exact reserve return, burn.
Refund: Funded, before expiry requires current root plus customer; at/after
expiry permissionless. Return full gross to fixed customer and exact reserve,
burn. Cancel: Open, before expiry requires current root; expired permissionless.
Return exact reserve, burn. Terminal exits do not read settings. Expired exits
do not require merchant reference. No continuation with the marker.

All spend paths allow only one script spending input (own payment input);
other key inputs may sponsor ADA. This deliberately conservative composability
bound prevents other spending scripts from double-counting role outputs.
No other input under this payment credential; no settlement-asset mint/burn.
Distinct output indices for net, fee and reserve (or refund and reserve), even
if addresses coincide. Key payouts must carry exactly required principal plus
positive ADA; reserve payout carries exact ADA alone. Treasury/fee/refund output
ADA and network costs must be supplied separately. Extra key outputs/change are
allowed. No need to consume existing treasury lots. All time ranges use finite
nonnegative bounds, inclusive lower and exclusive upper, lower < upper; an
upper equal to expiry is before, lower equal to expiry is expired. Straddling
ranges reject. This matches Plutus V3 semi-open ledger intervals; test actual
slot/POSIX conversion in integration. No on-chain wall clock.

Burn endpoint authenticates exactly one resolved intent input, exact -1 mint
and absence of marker from outputs; ledger also runs the spend endpoint. Unit
calls to either endpoint alone do not establish whole-transaction validity.
Counterfeit arbitrary script outputs are not recognized assets. Real ledger
E2E, fee/size measurements, adversarial multi-script tests remain release gates.
