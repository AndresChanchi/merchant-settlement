# Google sign-in for Cardano Preprod

Register http://localhost:5173 as a JavaScript origin for the Web client. Start the local Python launcher with serve. The Google Identity Services popup returns an ID token. The loopback issuer checks the Google signature, issuer, expiry, audience and single-use nonce. It derives per-subject key material under a private operator root. The browser uses HKDF and Ed25519 to approve reviewed transactions. Google identifiers and tokens stay outside ledger data.

This is a custodial test deployment. The operator can reconstruct every key. Protect the issuer directory outside the repository. Losing the root changes every address. Recovery requires the same issuer root, Google subject and client ID. The previous passkey wallet uses a different key. Existing balances require the previous version to spend. Use disposable test funds only.

With serve-sponsored, a dedicated encrypted sponsor wallet submits two ADA-only outputs of 7 and 5 tADA on first eligible sign-in. Three lifetime reservations are allowed per journal with a maximum fee of 0.5 tADA each. Keep the journal together with the vault. Check the printed transaction hash on Preprod before spending. A recorded hash reserves the slot even when submission failed. The operator must reconcile it independently. Application tokens and settlement fees are separate.

The preview requires the local issuer. Public deployment needs an authenticated HTTPS service and a separate custody assessment. JWT verification occurs on the issuer. The Plutus proof experiment remains independent.
