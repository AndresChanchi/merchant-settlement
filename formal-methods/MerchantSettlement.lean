import Lean

set_option warningAsError true

namespace MerchantSettlement

-- INV-001, INV-002, INV-005: natural-number abstraction of validated amounts.
-- Aiken rejects invalid integer inputs before using this arithmetic.
def fee (gross rate : Nat) : Nat := gross * rate / 10000

def net (gross rate : Nat) : Nat := gross - fee gross rate

theorem fee_lt_gross (gross rate : Nat) (hg : 0 < gross)
    (hr : rate ≤ 200) : fee gross rate < gross := by
  unfold fee
  apply (Nat.div_lt_iff_lt_mul (by decide : 0 < (10000 : Nat))).mpr
  exact Nat.mul_lt_mul_of_pos_left (by omega : rate < 10000) hg

theorem exact_conservation (gross rate : Nat) (hg : 0 < gross)
    (hr : rate ≤ 200) : net gross rate + fee gross rate = gross := by
  have h := fee_lt_gross gross rate hg hr
  unfold net
  omega

theorem net_positive (gross rate : Nat) (hg : 0 < gross)
    (hr : rate ≤ 200) : 0 < net gross rate := by
  have h := fee_lt_gross gross rate hg hr
  unfold net
  omega

theorem fee_floor (gross rate : Nat) :
    fee gross rate * 10000 ≤ gross * rate ∧
    gross * rate < (fee gross rate + 1) * 10000 := by
  constructor
  · exact Nat.div_mul_le_self (gross * rate) 10000
  · unfold fee
    apply (Nat.div_lt_iff_lt_mul (by decide : 0 < (10000 : Nat))).mp
    omega

-- INV-013: abstract finite, nonempty half-open intervals [lo, hi).
def before (lo hi expiry : Nat) : Prop := lo < hi ∧ hi ≤ expiry

def expired (lo hi expiry : Nat) : Prop := lo < hi ∧ expiry ≤ lo

theorem temporal_branches_disjoint (lo hi expiry : Nat)
    (h₁ : before lo hi expiry) (h₂ : expired lo hi expiry) : False := by
  obtain ⟨hl, hh⟩ := h₁
  obtain ⟨_, he⟩ := h₂
  omega

inductive Phase where
  | absent | openIntent | funded | settled | refunded | cancelled
  deriving DecidableEq, Repr

structure Context where
  paused : Bool
  beforeExpiry : Bool
  expired : Bool
  merchantAuthorized : Bool
  customerAuthorized : Bool

-- A relational specification, not an executable ledger validator.
inductive Next (c : Context) : Phase → Phase → Prop where
  | issue : c.paused = false → c.beforeExpiry = true →
      c.merchantAuthorized = true → Next c .absent .openIntent
  | fund : c.paused = false → c.beforeExpiry = true →
      c.customerAuthorized = true → Next c .openIntent .funded
  | settle : c.beforeExpiry = true → Next c .funded .settled
  | refundEarly : c.beforeExpiry = true → c.merchantAuthorized = true →
      c.customerAuthorized = true → Next c .funded .refunded
  | refundExpired : c.expired = true → Next c .funded .refunded
  | cancelEarly : c.beforeExpiry = true → c.merchantAuthorized = true →
      Next c .openIntent .cancelled
  | cancelExpired : c.expired = true → Next c .openIntent .cancelled

-- INV-010, INV-012: no outgoing transition from any terminal state.
theorem settled_no_successor (c : Context) (target : Phase) :
    ¬ Next c .settled target := by
  intro h
  cases h

theorem refunded_no_successor (c : Context) (target : Phase) :
    ¬ Next c .refunded target := by
  intro h
  cases h

theorem cancelled_no_successor (c : Context) (target : Phase) :
    ¬ Next c .cancelled target := by
  intro h
  cases h

theorem funded_cannot_cancel (c : Context) : ¬ Next c .funded .cancelled := by
  intro h
  cases h

-- Principal allocation (escrow, merchant, protocol, customer).
structure Allocation where
  escrow : Nat
  merchant : Nat
  protocol : Nat
  customer : Nat

def allocation (gross rate : Nat) : Phase → Allocation
  | .funded => ⟨gross, 0, 0, 0⟩
  | .settled => ⟨0, net gross rate, fee gross rate, 0⟩
  | .refunded => ⟨0, 0, 0, gross⟩
  | _ => ⟨0, 0, 0, 0⟩

def total (a : Allocation) : Nat := a.escrow + a.merchant + a.protocol + a.customer

theorem funded_exit_conservation (c : Context) (target : Phase)
    (gross rate : Nat) (hg : 0 < gross) (hr : rate ≤ 200)
    (h : Next c .funded target) : total (allocation gross rate target) = gross := by
  cases h <;> simp [total, allocation, exact_conservation gross rate hg hr]

-- INV-006: no fee and full principal on the abstract refund path.
theorem refund_has_no_fee (gross rate : Nat) :
    (allocation gross rate .refunded).protocol = 0 ∧
    (allocation gross rate .refunded).customer = gross := by
  exact ⟨rfl, rfl⟩

-- INV-017: permissionless expired exits do not depend on the pause bit.
theorem expired_refund_available (c : Context) (h : c.expired = true) :
    Next c .funded .refunded := Next.refundExpired h

theorem expired_cancel_available (c : Context) (h : c.expired = true) :
    Next c .openIntent .cancelled := Next.cancelExpired h

theorem pause_blocks_issue (c : Context) (h : c.paused = true) :
    ¬ Next c .absent .openIntent := by
  intro step
  cases step <;> simp_all

theorem pause_blocks_fund (c : Context) (h : c.paused = true) :
    ¬ Next c .openIntent .funded := by
  intro step
  cases step <;> simp_all

#print axioms exact_conservation
#print axioms fee_floor
#print axioms temporal_branches_disjoint
#print axioms funded_exit_conservation
#print axioms settled_no_successor
#print axioms expired_refund_available

end MerchantSettlement
