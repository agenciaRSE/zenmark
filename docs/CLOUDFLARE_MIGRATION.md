# Migrating ZenMark from Vercel to a Cloudflare Worker

The app is a static Vite SPA that talks directly to Supabase. There is no
server-side code to port. What the Worker adds over a plain static host is
control of the response headers — chiefly a strict `Content-Security-Policy`,
`Strict-Transport-Security` and `frame-ancestors`, none of which can be
expressed from a `<meta>` tag alone.

Nothing in this repository has switched DNS or touched the Vercel project. The
Vercel deployment keeps serving `zenmark.one` until you complete step 5 below,
which is also the rollback path.

## What is in the repo

| Path | Purpose |
| --- | --- |
| `worker/index.ts` | Serves `dist/` and attaches the security headers |
| `wrangler.jsonc` | Worker config: assets binding, SPA fallback, `SUPABASE_URL` var |
| `shared/security-headers.ts` | The CSP and header set, shared by the Worker and the build |
| `.github/workflows/deploy.yml` | Build + deploy on push to `main` |

## Prerequisites

- A Cloudflare account with `zenmark.one` on it as a zone (the domain must be
  using Cloudflare nameservers before a custom domain route can be attached).
- `wrangler` is already a dev dependency — `npx wrangler login` is enough.

## 1. Configure the build

```bash
cp .env.example .env.local
```

Both Supabase variables are optional — the build falls back to the defaults in
`shared/app-config.ts`, which is deliberate: the Vercel project is the rollback
path and must keep building without extra configuration. Set them only to point
a build at a different Supabase project.

They are compiled into the client bundle and are public by design: the
publishable key only grants what Supabase row-level security allows. Never put a
`service_role` key in a `VITE_` variable.

`SUPABASE_URL` in `wrangler.jsonc` must match `VITE_SUPABASE_URL`. It is used
only to build the CSP `connect-src` allowlist; if they disagree the app will be
blocked from reaching its own backend.

## 2. Run it locally

```bash
npm run cf:dev      # builds, then serves the Worker on http://127.0.0.1:8787
```

Confirm the headers are present:

```bash
curl -sI http://127.0.0.1:8787/ | grep -i -E 'content-security|strict-transport|x-frame'
```

## 3. First deploy (workers.dev only — no DNS change)

```bash
npx wrangler login
npm run cf:deploy
```

This publishes to `zenmark.<your-subdomain>.workers.dev`. Verify there before
going near the real domain:

- The landing page renders and the browser console is free of CSP violations.
- Sign in, load a vault, add a bookmark, and confirm it syncs.
- Export bookmarks and re-import the file.
- DevTools → Network shows requests to your own origin and to Supabase only.

## 4. Point Supabase at the new origin

In the Supabase dashboard → Authentication → URL Configuration, add the
workers.dev URL to **Redirect URLs** so password-recovery links work during
testing. `VITE_APP_ORIGIN` pins which origin those links are minted for, so set
it to whichever origin you are testing.

## 5. Attach the custom domain (the actual cutover)

Only once step 3 passes. Uncomment the `routes` block in `wrangler.jsonc`:

```jsonc
"routes": [
  { "pattern": "zenmark.one", "custom_domain": true },
  { "pattern": "www.zenmark.one", "custom_domain": true }
]
```

Then `npm run cf:deploy`. Cloudflare provisions the certificate and takes over
the hostname; propagation is typically a minute or two.

Set `VITE_APP_ORIGIN=https://www.zenmark.one` and rebuild so recovery links
point at production.

**Rollback:** remove the `routes` block, redeploy, and re-point the DNS records
at Vercel. The Vercel project is untouched, so its deployment resumes serving
immediately. Keep it in place for at least a few days.

## 6. Decommission Vercel

Once Cloudflare has served production traffic without incident:

- Remove `zenmark.one` and `www.zenmark.one` from the Vercel project's domains.
- Delete the Vercel project, or leave it as a staging target.

## Continuous deployment

`.github/workflows/deploy.yml` deploys on push to `main`. It needs two
repository secrets:

| Secret | Where to get it |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | Cloudflare dashboard → My Profile → API Tokens → *Edit Cloudflare Workers* template |
| `CLOUDFLARE_ACCOUNT_ID` | Workers & Pages overview, right sidebar |

Only the two Cloudflare secrets are required; the Supabase values default to
`shared/app-config.ts`.

Scope the API token to this Worker. It can deploy code to your account, so it
should not be a global key.

## Notes on the headers

`shared/security-headers.ts` is the single source of truth. The Worker sets the
real headers; the Vite build injects an equivalent `<meta>` CSP into the
production HTML so the bundle stays protected under `vite preview` or any other
static host.

`script-src` is plain `'self'` — no `'unsafe-inline'`, no `'unsafe-eval'`. That
is only possible because React, the Supabase client, Tailwind and the Inter
font are all bundled rather than fetched from `esm.sh`, `cdn.tailwindcss.com`
and Google Fonts at runtime. If you reintroduce a CDN dependency you will have
to weaken the policy, so prefer adding the package to `package.json`.
