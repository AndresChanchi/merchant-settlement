# Preprod account access

> The hosted release targets Vercel and Cardano Preprod. Historical Irys instructions describe a separate build. [Hosting](../../docs/VERCEL.md) · [Decision record](../../docs/CONNECTIVITY.md)

Public builds use a Google ID token and verify its signature, audience,
nonce and expiry. New accounts offer an MS1 recovery code. Treat it like a private key.
It contains random recovery material and an address check. It is not the raw
Ed25519 key. Anyone with the code and matching identity inputs could derive the signer.
Copy only into a trusted password manager. The optional text download is unencrypted.
Clipboard history and synced downloads may leave copies. No automatic copy occurs.
Never share the code or paste it into the provider, invitation or diagnostics field.
Restore with the same Google identity, OAuth client and code and compare the
address. Older device-only keys without a code require the original browser.
Drive recovery belongs to the separate legacy flow. CIP-30 stays independent.

On dedicated origins IndexedDB can store a non-exportable signing key.
Session restoration across tabs checks the account pin and original lifetime
(up to 15 minutes). On the two recognized shared Irys gateways the signer is
in memory only. Reload requires recovery. Public journals are origin-scoped.
A new device needs separate workspace recovery from public references.
Never put a recovery code in logs or deployment configuration.

## Drive recovery

The browser checks Google JWT signatures, nonce, expiry and audience. A random 32-byte secret in appDataFolder and the verified Google subject determine the enterprise key. Google Drive access can recover the key. Loss of the file or client changes the account. Concurrent first registrations can create duplicate files and require manual reconciliation. Use disposable test ADA. Previous issuer balances belong to separate addresses.

## Google Auth Platform

Configure a Web client with an external audience. Authorize http://localhost:5173 and the exact redirect http://localhost:5173/auth/callback.html for local development. A host, port or path change needs new values. Google accepts the basic OpenID scopes under its Testing exception. Kipio requests openid, email and profile. The extra Drive scope removes that exception even though Google classifies it as non-sensitive. Enable Drive API for recovery. In Testing, add users under Audience for Drive. To allow general Drive access use an appropriate external published OAuth project and complete applicable consent, domain and verification requirements. Google publishing status is independent of Cardano Preprod. Organization restrictions may still apply.

A 400 origin_mismatch concerns the JavaScript origin. A 400 redirect_uri_mismatch concerns the exact callback. A 403 access_denied mentioning approved testers concerns audience and scopes. The browser cannot read a Google-hosted error page cross-origin. Closing the popup clears pending UI. A callback error is handled only for the expected origin, window and state.

The legacy local Web code exchange uses PKCE S256 and a client secret visible in the compiled browser bundle. Treat this as a disposable local experiment. PKCE does not hide a bundled OAuth secret. Do not publish that build. A public release needs a supported browser flow or a protected exchange and dedicated origin. Never store credentials, bearer tokens or raw callback URLs in commits. The sanitized archive disables this exchange. With a configured public client ID it requests only an OpenID ID token in the callback fragment. It clears the fragment immediately, validates source, origin, state, nonce, issuer, audience, signature and lifetime, and never requests an access token. This compatibility path uses the OpenID implicit ID-token response, not PKCE. It cannot recover Drive accounts. Test with the exact production origin and callback before publishing. The app does not use email or profile claims to derive signing keys.

References
- https://support.google.com/cloud/answer/15549945
- https://developers.google.com/workspace/drive/api/guides/appdata
- https://github.com/AndresChanchi/vaultchain-sovereign-agent/blob/f45c200e96c18836992fe7f62844b0bd8fb7ce06/frontend/src/hooks/web3/useOAuthLogin.ts

The hosted site needs a CORS-capable Preprod provider. Anonymous Koios restricts CORS. See [network access](../../docs/IRYS.md) for the personal token option. Configure an external endpoint or enter a provider key in the workspace if needed. Practice and operator demos are optional.

## Unified access and sponsorship

Google is the normal sign-in button. Existing Google + Drive accounts remain
under the recovery disclosure on private builds with the legacy secret; no
keys are migrated or silently changed. Public builds must omit the secret.
An explicit Get test funds click can request the first 12 tADA grant through
the configured executor. Receipt status is separate from live wallet balance.
The client sends only pool seed, public address and grant slot. No Google
credential is sent to the executor. See `spec/community.md` and the sponsor
operator runbook. No new proof of Google identity or zkLogin is claimed.


**Permissionless execution checkpoint.** The pool has no key or administrator. Any
funded participant can execute a grant, with or without the optional HTTP adapter.
The adapter uses an existing dedicated testnet signer supplied via stdin, never
creates or stores a wallet, and keeps only a local public-reference journal.
The ledger quota is read across independent executors; the exact consumed state
must match the requested slot. Public HTTPS endpoint configuration is still needed
for automatic execution from a static public site; no discovery registry exists.

See [wallet and ledger access](../../docs/WALLET-ACCESS.md) for connection, balance and Preprod verification boundaries.
