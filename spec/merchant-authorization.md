# Merchant root authorization

Status: Proposed. INV-014, INV-015, INV-016, INV-020.

`RootPolicy` contains 1..10 distinct 28-byte verification-key hashes and a
threshold in [1, member count]. Order is not authority; duplicates are invalid,
not normalized. The ten-member bound is a design choice pending resource
measurement. The ledger authenticates `extra_signatories`; membership alone
does not mean a key signed. A valid root authorizes if at least its threshold
of distinct members appears among these signatories. Reuse ContractsLibrary
`members_signed` after validating the root. Rotation requires old and proposed
policies to be valid and both thresholds to approve the exact transaction.
No administrator, sponsor or identity oracle has implicit root authority.
This primitive does not authenticate account UTxOs or implement delegation.
