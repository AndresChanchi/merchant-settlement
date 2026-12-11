# Formal methods: abstract financial model

Lean 4.36.0, core library only. Run `just -f formal-methods/Justfile test`
from the repository root (or `just test-formal`). No Mathlib, no custom
axioms or admitted proofs. `lean-toolchain` pins the compiler.

The model proves arithmetic and transition properties for validated natural
amounts, abstract authorization booleans and finite semi-open intervals.
It does not prove Aiken compilation, script/UTxO authentication, transaction
output allocation, the correctness of signatures, or Cardano liveness. The
phase allocation is an abstract projection, not a ledger accounting engine.
The `Context` flags are assumptions; the temporal branch theorem is separate
and no formal refinement from Aiken to this relation is claimed.

Traceability: INV-001/002/005 (exact arithmetic); INV-006 (full refund);
INV-010/012 (terminal state); INV-013 (time separation); INV-017 (pause/exit).
Read `spec/payment-intent.md` and compare the validator and tests. Real devnet
and preprod evidence is still required. This optional component is not a
replacement for the required `just test` target.
