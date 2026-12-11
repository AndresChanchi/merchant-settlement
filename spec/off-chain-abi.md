# Off-chain merchant ABI and ledger integration

Status: implementation and tests, pending local execution. CIP-57 is the script
interface seam; the browser-safe bindings use the compiled blueprint only.
No backend or secret is required by the transaction construction library.
The builders return unsigned `BuiltTx`; payer and required root/customer
witnesses authorize the final body. Caller must resolve the current UTxO and
supply its matching typed datum. The builder validates address, datum hash,
exact values, authorization selection and asset identifiers. The ledger remains
authoritative, including slot conversion, minimum ADA, fees and collateral.

`abi.ts` preserves `bigint` through Mesh Data constructors. Constructor indices
and fields follow the Aiken declarations in `merchant/account.ak`,
`merchant/lot.ak`, `payment/intent.ak`, and the validators. Marker derivation
uses the same serialized OutputReference and Blake2b-256; two fixed vectors
are shared with Aiken. Redeemers obtain output indices from Mesh's final
transaction labels, never from assumptions about output order. The unit tests
check data shape and negative domains; actual script evaluation/ledger
submission is a separate gate.

Scripts: merchant (no parameters), treasury (merchant policy), payment
(merchant policy, treasury hash, Settings policy/name). Merchant and payment
mint/spend compiled programs must agree. Settings is a distinct instance of
ContractsLibrary typed Settings; the existing example instance is unchanged.
Only current settings are decoded, never the pending proposal. ADA-only
reserve payouts are exact; fee/refund/treasury outputs obtain required minimum
ADA from the payer. An insufficient reserve is rejected by the ledger or
builder; no silent alteration of immutable terms is allowed. This slice is
not a production transaction reconciler, discovery service or multisig UI.

The Yaci test uses distinct throwaway merchant, customer and relayer wallets
and a native test asset, not a redeemable stablecoin. It checks creation,
issuance, funding, settlement, withdrawal and expiry refund; rotation,
consolidation, early refund and cancellation builders still require independent
real-ledger acceptance. The scaffold test is retained. Mandatory devnet runs
must not silently skip the new test; actual evidence must show all steps and
real tx IDs. Never run the faucet or publish throwaway mnemonics on public
networks. No claim of a successful integration is made before execution.
