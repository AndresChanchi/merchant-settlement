# Community grants on Preprod

Experimental and unaudited. Use test ADA only. The fund has no administrator or withdrawal path. Never send funds directly to the script address. Unmarked outputs cannot be recovered through this protocol.

## Identity and reserve

A consumed output reference parameterizes one Plutus V3 mint and spend script. Its policy mints one asset named 706f6f6c. Pin the seed, script version and network. The UI accepts a public seed reference formatted as a lowercase transaction hash, a dot and a decimal output index. A transaction hash of the mint is a different identifier. Mesh normalizes the applied script to double CBOR. Other parameter encoders can produce different policy IDs.

The marked output contains only the marker and 10 + 13n tADA. The inline datum lists payment key hashes in reverse chronological order, including repetitions. The sum of list length and n cannot exceed 40. The permanent 10 tADA floor covers the growing datum. The initial list is empty with at least one ticket. The UI creates one ticket. An addition preserves history and raises n by at least one. The UI adds one per transaction. Only one script input is allowed during updates. No assets can be minted or burned during an update.

## Release

A release consumes a ticket and prepends the recipient key hash. Two plain outputs of 7 and 5 tADA must go to the same key address. The second can serve as collateral later. The difference of 1 tADA goes toward the executor's fee and change in the standard builder. The validator bounds the reserve debit, without guaranteeing profit or a particular executor. Each key appears at most twice per pool. Multiple addresses with the same payment key share the quota. New keys and independent pools have independent quotas. A party can exhaust a public pool with fresh keys. A grant requires no proof of need or recipient signature. Anyone can initiate both grants for another address. Request links are public address hints and can be replayed up to the quota. Never authorize a transfer solely because a link requested it.

## Operational limits

Each update competes for the same output. Resolve the latest marked state after inclusion or conflict. Check ledger history after an ambiguous submit before rebuilding. No automatic retries. The UI checks Preprod genesis and a wallet input. Scripts are not inherently network restricted. A funded executor supplies collateral and explicitly signs. No unattended relay, automatic discovery, production rate limit or service guarantee exists. Do not use a shared public collateral signing key. A test grant supplies ADA only. The buyer still needs the invoice asset.

## Acceptance

Verify mint, additional donation, two grants, third refusal with available funds, wrong history, replay and an untrusted recipient substitution. Exercise a near-capacity state under live protocol parameters before increasing deposits. Record the mint hash, seed, policy, address and inclusion evidence only after Preprod validation. Keep merchant and sponsorship assets separate.
