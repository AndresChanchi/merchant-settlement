# Preprod operations

> The hosted release targets Vercel and Cardano Preprod. Historical Irys instructions describe a separate build. [Hosting](../docs/VERCEL.md) · [Decision record](../docs/CONNECTIVITY.md)

[Hosted build, browser limitations and release history](IRYS.md)

## Verified deployment

| Item | Public value |
| --- | --- |
| Source checkpoint | `c9f324ae59c465e8ac0c98b08fd73e5bb197cd92` |
| Sapphire Testnet | chain 23295, block 20260777 |
| Creation transaction | `0xeb58fb822c31a9827d49a4018382571c409f258a4f097b4b2bd998e028b438e4` |
| Sponsor | `0x3C89C9790c8777266510A847e055Ab6c2Ae71Aaa` |
| Ed25519 public key | `491bd3d53f8e08b7a9ab2e1f889e7c7ccf5eab5064f63ccebaf92ee2520c93aa` |
| Preprod faucet | `addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62` |
| Community V2 seed | `v2-0b425857adce2db49d4a8e7e4e4de16458420fc962526a0c0bdd39e2c6bed41e.1` |

The deployed contract signs fixed transaction hashes through a read call.
The browser verifies the signature and submits to Cardano. TEST pays for
contract deployment. A donor supplies the tADA and pays the contribution
transaction fee. Neither TEST nor the V2 reserve funds the faucet automatically.

## Verified payout

On December 13 the operator observed an empty Google account in the UI.
The following Preprod transactions independently establish the funding path.

| Block | Transaction | Evidence |
| --- | --- | --- |
| 5524298 | [Donation](https://preprod.cardanoscan.io/transaction/ad8fe990f300408d53d0e12d8b33e36d7636f2d07a7377c064bd96cd37a733b1) | Output 0 funded the faucet with 100.3 tADA. |
| 5524308 | [Grant](https://preprod.cardanoscan.io/transaction/2649f43f3d24882cdfb41ddbd26a4f0aa71ec260356f16b7edb00b15e4e1e378) | One sponsor input, 95 + 5 to one recipient, 0.3 fee. |
| 5524310 | [Mint](https://preprod.cardanoscan.io/transaction/798145d41ac3d0f14d12cc9440f4411d28e5cee096130d556a52d92e6641e864) | The 95 tADA output funded the next operation. |

Run `mise exec -- node --test off-chain/scripts/role-demo/grant-receipt.test.mjs`
to verify the signature, hash and exact bytes of the captured grant offline.
The fixture proves neither chain inclusion by itself nor the recipient's
login method. Check the linked records independently. No Google identifier
or recovery code is needed.

## Verify, fund, claim

From the repository root with mise, Foundry, Python 3 and curl installed:

```sh
mise exec -- bun install --frozen-lockfile
mise exec -- just build
python3 -B tools/sapphire/status.py
```

Check both the deployment and eligible count. The count is an indexer
snapshot. An unindexed address or provider error may leave the browser
unable to report availability. Check any pending contribution by hash first.

1. In a funded Preprod account select **Help someone get started** in the account menu
   or on the overview. Select Sapphire and review one 100.3 tADA contribution. Compare the
   destination with the verified faucet. Do not use the V2 contribution field.
2. Wait for inclusion. The faucet needs a single plain output of exactly
   100300000 lovelace, with no tokens, datum or reference script. Other
   amounts may be irretrievable. Anyone can claim available outputs, even
   multiple ones. Begin with one disposable test donation.
3. Sign in with Google in a separate profile. Open test funds. The visible
   panel polls every 20 seconds. The same button can recheck inventory
   and open a review when funded. Review the 100 tADA grant. No extension,
   EVM gas or recipient input is required. No automatic submission occurs.
4. Verify that the consuming transaction spends the donation and pays
   95000000 and 5000000 lovelace to the recipient, with 300000 lovelace
   as fee. Another claimant can win a race. Check a pending hash before
   doing anything else. Keep both transaction IDs as evidence.

## Archived Irys build configuration

Use a clean clone and the direct build below after independently verifying the published deployment. The historical external release helper is optional and pinned to its own source revision. See [release and verification](RELEASE.md).

| Variable | Scope |
| --- | --- |
| VITE_GOOGLE_CLIENT_ID | Public Google Web client ID. Keep stable for recovery. |
| VITE_SAPPHIRE_CONTRACT, VITE_SAPPHIRE_PUBKEY | Public values above. The helper reads the verified pair from the Git directory under sapphire-preprod-v1/public.json. |
| VITE_COMMUNITY_POOL | Public V2 seed. The app has a default. SPONSOR_POOL overrides the helper setting. |
| VITE_SPONSOR_URL | Leave empty for Sapphire. Only the optional HTTP pool adapter uses it. |
| VITE_PUBLIC_PREPROD_ENDPOINT | Optional public HTTPS provider with CORS. Anonymous Koios restricts browser origins. Keep personal tokens out of builds. |
| DEMETER_API_KEY | Server only for Vercel or the optional local proxy. Never publish. |
| SAPPHIRE_ACCOUNT, SAPPHIRE_ADDRESS | Foundry alias and optional address check for deployment. Unneeded for claiming. |
| IRYS_ACCOUNT, IRYS_ADDRESS, IRYS_BUILD_DIR | Local [publisher](../tools/irys-publisher/README.md) settings. |

```sh
: "${VITE_GOOGLE_CLIENT_ID:?Set the public Web client ID}"
export VITE_GOOGLE_CLIENT_ID
export VITE_SAPPHIRE_CONTRACT=0x3C89C9790c8777266510A847e055Ab6c2Ae71Aaa
export VITE_SAPPHIRE_PUBKEY=491bd3d53f8e08b7a9ab2e1f889e7c7ccf5eab5064f63ccebaf92ee2520c93aa
export VITE_ROLE_RUNNER=0 VITE_LOCAL_DEMETER=0 VITE_LOCAL_KOIOS=0
export VITE_GOOGLE_CLIENT_SECRET='' VITE_SPONSOR_URL=''
mise exec -- just build-frontend
```

Inspect the generated bundle and publish only off-chain/frontend/dist.
Register the exact Google origin and callback, including the manifest path
on Irys. Review [session and recovery limits](../off-chain/frontend/ACCESS.md).
Treat every VITE value as public. Never add a provider secret, OAuth secret,
mnemonic, recovery code or keystore password. The legacy local OAuth workflow
uses browser-visible configuration and is unsuitable for publication.

Sapphire handles one Ed25519 signing policy. It has no generic secret store,
Google identity check, rate limit, or persistent nullifier registry.
Treat [Sapphire Testnet state](https://docs.oasis.io/build/sapphire/network/)
as public. This experiment is unsuitable for production assets or secrets.
See [Vite exposure](https://vite.dev/guide/env-and-mode) and the
[closed scope](SCOPE.md).
