# Permissionless Preprod grant execution

The public pool has no owner, password, administrator or withdrawal key. Any
participant can create a pool, contribute through its marked state, or execute
a valid grant using their own funded Cardano wallet. Do not send ADA directly
to the script address. The contract enforces the reserve and per-key quota (two in V1, four in V2).
The [Sapphire faucet](../../../tools/sapphire/README.md) is independent of this HTTP adapter.

A relayer is an execution function, not a privileged business role. A static
client cannot pay collateral for an empty account without an external signer.
Any independent operator may run this optional HTTP adapter. It accepts a
pre-existing dedicated testnet mnemonic via stdin (no key file, no vault, no
password, no key generation). Never use a mainnet or merchant signer. The local
journal contains public transaction references, not private keys. Do not delete
pending records. An operator may instead execute a grant with their CIP-30
wallet using the manual funding UI. No adapter is required for that path.

Use the public pool seed (consumed reference, not mint hash). The optional
operator can run `relay-address` to display their testnet address and `relay`
to serve. Provide an ADA-only 5 tADA collateral UTxO and operational funds.
For a public static deployment set VITE_COMMUNITY_POOL and a public HTTPS
VITE_SPONSOR_URL supplied by any operator. The adapter binds loopback; expose
via HTTPS reverse proxy with exact SPONSOR_ORIGIN and independent rate limits.
No operator has authority over the pool or merchant treasury. A public endpoint
must actually be hosted and available; the contract does not initiate calls.

The ledger count is authoritative across independent executors. The builder
checks the requested grant slot against the exact pool input it consumes. Two
concurrent attempts at one state cannot both consume it. A stale indexer or
unknown submission is not a license to retry. The local journal reconciles
observed inclusion; no automatic failover after a claim request. An independent
operator can inspect state and handle subsequent explicit requests. There is no
permissionless discovery registry yet and the public frontend needs a selected
endpoint for automatic execution. The manual path remains available.

Default max durable attempts: 10 (1–40); per-peer rate: 4/hour. These are local
operator limits, not Sybil resistance. The reserve has a lifetime 40-ticket
capacity and a permanent 10 tADA floor. Preprod only; no production claims.

Verification: node unit tests, mandatory local Yaci E2E, browser fixtures,
and real Preprod receipts (separate manual acceptance). The Yaci test uses
independent donors and executors and rejects a stale slot and third grant.
