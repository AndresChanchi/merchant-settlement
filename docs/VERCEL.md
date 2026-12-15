# Vercel release operations

This is a Cardano Preprod application. Use disposable accounts and test assets only. The [scope record](SCOPE.md) separates the deadline implementation from hosting work. The original assets and public transaction receipts stay in the evidence directory.

## Distribution

Import the GitHub repository once from the repository root with the Other preset. Leave the dashboard build and output overrides unset. Use a supported Node.js 24.x Linux x64 build image. [Vercel Git integration](https://vercel.com/docs/git/vercel-for-github) tracks the production branch main. Approve the Vercel GitHub App for this repository. A Git connection and project are required before pushes can deploy. The CLI helper can create the link after the maintainer pushes the reviewed commit. Do not import twice.

GitHub Actions runs checks independently of Vercel. The Vercel build runs the relay tests and compiles from source. Git integration alone does not wait for all Actions jobs. Use branch protection and required checks before merging if that policy is needed. Branch previews have no production Demeter access. A preview can render the interface without funding. Do not use a preview URL as the canonical Google origin.

The build verifies pinned Linux archives for Aiken 1.1.24 and Bun 1.4.5, creates the CIP-57 blueprint, checks 27 validators, installs the frozen Bun lockfile and builds the existing Vite frontend. Only its dist directory is static output. The Node function is separate. No Next.js migration or server-side signing is involved.

## Request boundary

The same-origin Blockfrost path routes through a [Vercel Function](https://vercel.com/docs/functions/runtimes/node-js) to the fixed Demeter Preprod host. The function sets the upstream project header. It accepts selected ledger reads, transaction evaluation and submission. It filters methods, pagination, body sizes, content types and origins, rejects redirects, discards upstream headers and error bodies and never retries submission. A missing credential returns 503. The browser still checks network magic, account, intent and transaction state. A response indicating acceptance is not proof of ledger inclusion.

This is a public interface. Origin checks discourage cross-site browser calls but cannot authenticate a client. Process-local throttling cannot enforce a global budget across instances. Use a dedicated low-quota Preprod port, platform firewall limits on both API paths, spend alerts and an explicit traffic ceiling before sharing publicly. The provider sees public addresses and signed transactions. The function cannot protect against a compromised host changing the delivered frontend. Keep access to the production branch and project limited. Treat every build as trusted code.

## Acceptance record

1. Inspect the exact deployment SHA, successful build and stable production alias. Confirm root, callback and static assets resolve. Register the exact HTTPS origin and callback path in the existing Google web client. Keep its client ID stable.
2. In a clean browser, read genesis through the same-origin API and require network magic 1. Read the sponsor address, verify the candidate outputs and compare against independent ledger evidence. A failed request is unknown availability. Do not count it as zero.
3. Inspect the browser network log. Expect the ledger API on the app origin, Google identity endpoints and Sapphire Testnet. No direct anonymous Koios query or visitor token prompt is needed. Confirm cancellation before signing works.
4. With explicit authorization and a funded sponsor, claim once from a fresh Google test account. Check exact 95 and 5 tADA outputs, the sponsor input, 0.3 tADA fee and transaction validity on Cardano. Reconcile any pending hash before another action. Check MS1 recovery in a fresh profile. Independently test Brave, Eternl, invoice payment with a second account, settlement and withdrawal.
5. Record the URL, Git SHA, UTC timestamps and public transaction references only after verification. Never attach raw session logs. For failures, roll back to a previously verified deployment in Vercel or pause the deployment. Reconcile in-flight transactions separately. Restoring frontend bytes never reverses a ledger transaction.

The local browser scenario uses synthetic OAuth and chain responses. It verifies client behavior only. No verified Vercel deployment or hosted payment is asserted here.
