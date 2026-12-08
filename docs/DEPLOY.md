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
| `.github/workflows/deploy.yml` | Test, migrate, deploy on push to `main` |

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

## First production deploy

Do these in order. Steps 3 and 4 need the domain on Cloudflare.

1. **Log in:** `npx wrangler login`.
2. **Create the database:** `npx wrangler d1 create zenmark`, paste the
   returned `database_id` into `wrangler.jsonc`, then `npm run db:migrate`.
3. **Move DNS to Cloudflare:** add `zenmark.one` as a zone (Free plan), then
   at Porkbun replace the nameservers with the two Cloudflare gives you. Wait
   until the zone shows *Active*. Production keeps being served by Vercel
   meanwhile, as long as the imported DNS records still point at it.
4. **Enable email sending:** `npx wrangler email sending enable zenmark.one`.
   It adds the SPF/DKIM records. Sign-in mail is sent from
   `login@zenmark.one`.
5. **Deploy to workers.dev and test:**
   `npx wrangler deploy --var APP_ORIGIN:https://zenmark.<subdomain>.workers.dev`
   Sign in with a real address, create a vault, add a bookmark, reload and
   unlock, and test on a phone.
6. **Cut over:** uncomment `routes` in `wrangler.jsonc` and `npm run cf:deploy`.
   Cloudflare issues the certificate and takes over both hostnames; `www`
   redirects to the apex.
7. **Retire Vercel:** remove the domains from the Vercel project and delete it.

**Rollback before step 7:** comment `routes` out, redeploy, and point the DNS
records back at Vercel.

## Continuous deployment

`.github/workflows/deploy.yml` runs typecheck and tests, applies pending D1
migrations, builds and deploys on every push to `main`. Repository secrets:

| Secret | Where to get it |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | My Profile → API Tokens. Needs Workers Scripts:Edit and D1:Edit on this account |
| `CLOUDFLARE_ACCOUNT_ID` | Workers & Pages overview, right sidebar |

## Headers

`shared/security-headers.ts` is the single source of truth. `script-src` and
`connect-src` are `'self'` only: React, Tailwind and the Inter font are
bundled, and the API lives on the same origin. Adding a runtime CDN or a
third-party API would force the policy open; bundle the package instead.
