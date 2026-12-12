# Browser-only Preprod pilot

Serve frontend/dist on a dedicated origin. Use a Web OAuth client for a disposable test project, enable Google Drive API and grant test users access. Register the exact JavaScript origin and the absolute auth/callback.html URL in that directory. The development callback is http://localhost:5173/auth/callback.html. The PKCE code exchange sends a client secret that is public in the bundle. Use a dedicated test client. CORS and Google policy can block the exchange.

The browser checks Google JWT signatures, nonce, expiry and audience. A random 32-byte secret in appDataFolder and the verified Google subject determine the enterprise key. Google Drive access can recover the key. Loss of the file or client changes the account. Concurrent first registrations can create duplicate files and require manual reconciliation. Use disposable test ADA. Previous issuer balances belong to separate addresses.

Choose a CIP-30 wallet configured for Preprod or sign in with Google. For a prepaid grant, connect a funded account first. Generate a code, keep a private copy, fund it once and wait for confirmation before sharing. Anyone with the code controls the 14 tADA output. The recipient chooses the destination and signs the redemption using the voucher. A 5 tADA output is reserved for collateral. The rest covers fees and the recipient balance. A voucher supplies ADA only. Demo invoice assets require separate funding. Verify pending transaction hashes before any retry.

The hosted site needs a CORS-capable Preprod provider. Public Koios access is subject to availability. Configure an external endpoint or enter a provider key in the workspace if needed. Practice and operator demos are optional.
