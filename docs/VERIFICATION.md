# Public verification

> The hosted release targets Vercel and Cardano Preprod. Historical Irys instructions describe a separate build. [Hosting](../docs/VERCEL.md) · [Decision record](../docs/CONNECTIVITY.md)

[Hosted build, browser limitations and release history](IRYS.md)

All ledger records below are **Cardano Preprod**, not Mainnet or the private Yaci devnet.

## Continuous checks

[GitHub Actions](https://github.com/AndresChanchi/merchant-settlement/actions/workflows/ci.yml) publishes the actual status per commit. The ledger job must execute Yaci; the browser job uses fixtures. The public Preprod job is read-only and verifies the six reference receipts, their script identities, links, token allocation and fees, plus the recorded Sapphire donation, payout and subsequent mint. Additional script and sample wallet history observations are uploaded as an artifact; empty or unavailable outputs do not prove or disprove historical deployment.

[Run 49153040517](https://github.com/AndresChanchi/merchant-settlement/actions/runs/49153040517)
passed all three jobs for `d6a4fca`. The ledger log records 7,202 and 902 Aiken
checks. Before Yaci starts, Vitest skips four integration cases. The mandatory
run against Yaci passed all 50 tests in 12 suites, including those four.
This result predates the personal Koios controls and MS1 export.

## Maintainer-supplied local evidence

At `900e348b888e6ec6ba14025d70d1d985e095046a`, the local terminal log showed 7,202 Aiken checks (fixed seed 3182733106), 88 role/domain tests, eight OpenID tests and 50/50 Vitest tests with four Yaci integrations and zero skipped. These are maintainer-observed local results, not CI attestations. The devnet transaction hashes must not be looked up on Preprod.

## Public reference transactions

See the [root deployment table](../README.md#reproducible-preprod-deployment) and [Sapphire donation, grant and subsequent mint](PREPROD.md#verified-payout). The following test addresses were supplied by the maintainer for inspecting additional activity; they are not proof of login method or of the meaning of a transaction.

- [Test account 1 — Cardanoscan](https://preprod.cardanoscan.io/address/addr_test1qqp4qdydacp4ze0jhfsk9r3me7lcqvaj68ufaujg3knc25470jv2d7j6vlsvcxvc3ceu9n7xqt33fcn55pfl2nfahtkqe92x9z)
- [Test account 2 — Cardanoscan](https://preprod.cardanoscan.io/address/addr_test1qzd8wq6342zquy97568h88mz3zcg0tp4rr5rl8ftl4ervuhv8ex7s84kjwx55yxlytf0axa3xtf4d88srkckrna5l06q0s3uwu)
- [Test account 3 — Cardanoscan](https://preprod.cardanoscan.io/address/addr_test1qqfuxudkjhh33a0pq6kqnd2xddv5fyvqhp3s0mx7eam87aaqqpzpphzvnxe7dqup7xq6mrlew2mfxmnmht37kad3p2hqdnfelj)

A Google account uses an Ed25519 signer in the browser. New MS1 recovery codes recreate the same key for the same verified identity and client; Google alone is not a deterministic wallet seed. Google OAuth success on localhost does not establish success on an Irys origin. No ID tokens or recovery codes are published.

## Reproduce

```sh
mise exec -- just verify-preprod
(cd off-chain && mise exec -- node scripts/release-addresses.mjs --live)
```

The first command asserts the original six Preprod receipts. The second derives additional script hashes from the blueprint and checks current outputs. Inspect the exact output and spending transactions in the explorer before attributing a finance feature to them.
