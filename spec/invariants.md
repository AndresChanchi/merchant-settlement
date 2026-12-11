# Financial and operational invariants

Status: Proposed

Model: Init and Next define admissible states and transitions. Every accepted
transition preserves applicable safety properties and unrelated state (frame
conditions). Conditional liveness assumes inclusion, sufficient ADA and valid
authorization. Each implementation slice maps tests to these identifiers.

| ID | Property |
|---|---|
| INV-001 | Exact principal conservation and correct settlement allocation |
| INV-002 | Positive bounded gross; nonnegative financial quantities |
| INV-003 | Exact segregated escrow backing; no unbacked credit |
| INV-004 | Merchant isolation; escrow not available treasury balance |
| INV-005 | Integer floor rounding and immutable fee ceiling |
| INV-006 | Full principal refund with no settlement fee |
| INV-007 | Full asset identity, never ticker |
| INV-008 | ADA reserves, fees and collateral accounted separately |
| INV-009 | Authentic one-shot account and intent markers |
| INV-010 | No recreation or replay after terminal marker burn |
| INV-011 | Immutable intent terms and authenticated refund address |
| INV-012 | At most one terminal transition in canonical history |
| INV-013 | Finite validity bounds, no ambiguous expiration branch |
| INV-014 | Root authorization, distinct members and valid threshold |
| INV-015 | Rotation requires old and new thresholds |
| INV-016 | No unilateral operator withdrawal or refund redirection |
| INV-017 | Pause cannot disable valid exits |
| INV-018 | Own input, script, datum, asset and marker authenticated |
| INV-019 | No double satisfaction; output roles distinct |
| INV-020 | Bound input count, datum size and resource usage |
| INV-021 | Independent settlements share no writable treasury state |
| INV-022 | Consolidation preserves ownership and principal |
| INV-023 | Stale inputs and ambiguous submission require reconciliation |
| INV-024 | Rollbacks reconcile observed states and accounting |
| INV-025 | Sponsor authorizes fees, collateral and exact body |
| INV-026 | Swap order binds asset, quantity, limit and recipient |
| INV-027 | Pending liquidity orders not double-counted |
| INV-028 | Explicit authorized migration preserves dependent claims |

## Accounting acceptance

G in [1, 9223372036854775807], b in [0, 200],
F=floor(G*b/10000), N=G-F, G=N+F, 0<=F<=G, 0<N<=G.
Amounts must use exact integer arithmetic. Check invalid bounds before
calculation. The fee ceiling is a design cap; asset and ADA constraints
are checked at transaction validation, not by the arithmetic helper.

## Evidence

Deterministic boundary tests, property tests (including invalid inputs),
adversarial transactions and state-transition sequences, concurrency tests,
differential Aiken/TypeScript vectors, measured CPU/memory/size/fees,
mandatory devnet integration, and Preprod execution. A passing arithmetic
property does not establish a transaction-level invariant. Tests are not
a formal proof or an audit. Failed required checks must not become skips.
