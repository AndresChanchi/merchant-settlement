# Community grants on Preprod

Experimental and unaudited. Use test ADA only. The fund has no administrator or withdrawal path. Never send funds directly to the script address. Unmarked outputs cannot be recovered through this protocol.

## Version selection

V2 prefixes the seed with `v2-` and uses a separate validator and policy.
Its marked reserve is 10 + 25n tADA. History length plus n is at most 40.
Each release pays 19 and 5 tADA in distinct plain outputs to one payment key,
up to four releases per key. The 1 tADA balance funds execution and change.
Contributions add whole tickets within lifetime capacity. V1 stays independent.
Sapphire uses a separate key address and cannot debit either script reserve.

## V1 identity and reserve

A consumed output reference parameterizes one Plutus V3 mint and spend script. Its policy mints one asset named 706f6f6c. Pin the seed, script version and network. The UI accepts a public seed reference formatted as a lowercase transaction hash, a dot and a decimal output index. A transaction hash of the mint is a different identifier. Mesh normalizes the applied script to double CBOR. Other parameter encoders can produce different policy IDs.

The marked output contains only the marker and 10 + 13n tADA. The inline datum lists payment key hashes in reverse chronological order, including repetitions. The sum of list length and n cannot exceed 40. The permanent 10 tADA floor covers the growing datum. The initial list is empty with at least one ticket. An addition preserves history and raises n by at least one. Only one script input is allowed during updates. No assets can be minted or burned during an update.

## V1 Release

A release consumes a ticket and prepends the recipient key hash. Two plain outputs of 7 and 5 tADA must go to the same key address. The second can serve as collateral later. The difference of 1 tADA goes toward the executor's fee and change in the standard builder. The validator bounds the reserve debit, without guaranteeing profit or a particular executor. Each key appears at most twice per pool. Multiple addresses with the same payment key share the quota. New keys and independent pools have independent quotas. A party can exhaust a public pool with fresh keys. A grant requires no proof of need or recipient signature. Anyone can initiate both grants for another address. Request links are public address hints and can be replayed up to the quota. Never authorize a transfer solely because a link requested it.

## V1 Operational limits

Each update competes for the same output. Resolve the latest marked state after inclusion or conflict. Check ledger history after an ambiguous submit before rebuilding. No automatic retries. The UI checks Preprod genesis and a wallet input. Scripts are not inherently network restricted. A funded executor supplies collateral and explicitly signs. No unattended relay, automatic discovery, production rate limit or service guarantee exists. Do not use a shared public collateral signing key. A test grant supplies ADA only. The buyer still needs the invoice asset.

## V1 Acceptance

Verify mint, additional donation, two grants, third refusal with available funds, wrong history, replay and an untrusted recipient substitution. Exercise a near-capacity state under live protocol parameters before increasing deposits. Record the mint hash, seed, policy, address and inclusion evidence only after Preprod validation. Keep merchant and sponsorship assets separate.

## Autonomous execution adapter (release candidate)

A separately funded executor can run the optional HTTP adapter in
`off-chain/scripts/sponsor/`. It accepts only a pinned pool, payment address
and explicit grant slot (1 or 2), constructs the existing `community` transaction,
and never accepts caller-provided CBOR, fee, signing key or transaction outputs.
The executor owns only its disposable Preprod wallet. Fee must be positive
and at most 1 tADA; a dedicated 5 tADA collateral UTxO is required. The ledger
remains authoritative for recipient, quota and reserve. The adapter cannot
withdraw a merchant treasury. No changes to the existing validators or policy IDs.

The process serializes submissions, records the expected transaction hash
before broadcast, and reconciles its validity, marker and two grant outputs.
Pending or ambiguous submissions block new submissions; never automatically
build a replacement. Confirmed receipts are observed inclusion, not finality.
A failed script receipt is terminal for this adapter. An operator must inspect
unknown results independently; no journal deletion/reset command is provided.

One request per payment key and slot is idempotent in this journal. The second
slot requires a confirmed first slot. The durable operator budget defaults
to ten attempts (max 40); the in-memory IP rate defaults to four/hour.
Origin allowlisting is a browser boundary, not authentication. A caller may
request a grant for someone else; no Google tokens, subjects or credentials
are collected. This is abuse mitigation, not Sybil resistance. Fresh keys,
other executors and independent pools are not globally rate limited. Public
deployment needs an HTTPS reverse proxy with its own rate limits; forwarded
IP headers are intentionally not trusted by this adapter.

The static client pins the pool and executor endpoint at build time, requests
the first grant after explicit Get test funds click, and polls receipts.
A second grant requires another explicit click. The user independently
refreshes balance and can inspect the transaction in an explorer. Manual
funding and external faucet remain available. The endpoint is optional and
replaceable, not a financial authority or decentralized discovery mechanism.
A grant provides ADA, not the invoice native asset. Two grants do not guarantee
that every seller setup operation can be funded; actual selection, min ADA
and fees remain ledger constraints.


**Permissionless execution checkpoint.** The pool has no key or administrator. Any
funded participant can execute a grant, with or without the optional HTTP adapter.
The adapter uses an existing dedicated testnet signer supplied via stdin, never
creates or stores a wallet, and keeps only a local public-reference journal.
The ledger quota is read across independent executors; the exact consumed state
must match the requested slot. Only this optional HTTP adapter needs an operator URL. Sapphire grants use a separate funding source and RPC.
