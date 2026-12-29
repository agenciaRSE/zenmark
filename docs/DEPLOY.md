# Deploying ZenMark on Cloudflare

Everything runs on one Cloudflare account: a Worker serves the app and the API,
D1 stores accounts and encrypted vaults, and Email Service sends sign-in links.
Nothing pauses for inactivity.

| Path | Purpose |
| --- | --- |
| `worker/index.ts` | Serves `dist/`, routes `/api/*`, attaches security headers |
| `worker/api.ts` | Magic-link sign-in, sessions, vault storage with optimistic locking |
| `migrations/` | D1 schema |
| `wrangler.jsonc` | Bindings: `DB`, `EMAIL`, `AUTH_LIMITER`, `ASSETS`; var `APP_ORIGIN` |
| `.github/workflows/deploy.yml` | Manual GitHub Actions workflow for testing, migration and deployment |

## Local development

```bash
npm install
npx wrangler d1 migrations apply zenmark --local
npm run cf:dev            # http://localhost:8787
```

`.dev.vars` (git-ignored) holds the local overrides:

```
APP_ORIGIN=http://localhost:8787
DEV_LOG_LINKS=1
```

With `DEV_LOG_LINKS=1` no email is sent: the sign-in link and code are printed
in the `wrangler dev` console. Use `localhost`, not `127.0.0.1`, so the
`__Host-` session cookie is accepted.

For UI work with hot reload, run `npm run cf:dev` and `npm run dev` side by
side: Vite on :3000 proxies `/api` to the Worker.

## Production releases

The `zenmark` Worker serves `zenmark.one` and redirects `www.zenmark.one` to
the apex. Both custom domains and the production `APP_ORIGIN` are already in
`wrangler.jsonc`. Keep `DEV_LOG_LINKS` local.

A push to `main` publishes the source on GitHub. Deploy the tested commit
separately. For an authenticated Wrangler session, check the selected
Cloudflare account and the active Worker version before publishing.

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run build:extension
npx wrangler whoami
npx wrangler deployments status
npx wrangler deploy --dry-run
npx wrangler deploy --keep-vars
```

For releases that include a D1 migration, review and apply the migration
with `npm run db:migrate` before publishing the version that depends on it.
A site or branding update needs no database changes.

Check `/`, `/apps`, `/guides`, `/security`, `/app`, a missing page, the sitemap
and the `www` redirect at the production domain. Verify the app loads its new
assets on a fresh visit and can still open its cached shell offline. To undo
a frontend-only release, use `npx wrangler rollback <previous-version-id>`.
Reverting the Worker leaves D1 data in place.

## GitHub Actions

`.github/workflows/deploy.yml` only runs on `workflow_dispatch`. It runs
type checking and tests, builds the site, applies pending D1 migrations and
deploys the Worker. It requires the following repository secrets.

| Secret | Where to get it |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | My Profile → API Tokens. Needs Workers Scripts:Edit and D1:Edit on this account |
| `CLOUDFLARE_ACCOUNT_ID` | Workers & Pages overview, right sidebar |

## Headers

`shared/security-headers.ts` is the single source of truth. `script-src` and
`connect-src` are `'self'` only: React, Tailwind and the Inter font are
bundled, and the API lives on the same origin. Adding a runtime CDN or a
third-party API would force the policy open; bundle the package instead.
