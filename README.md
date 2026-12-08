<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# ZenMark — The Sovereign Bookmark Manager

A bookmark manager whose vault is encrypted in the browser. The server stores
ciphertext and never sees the master passphrase.

## Stack

- Vite + React 19 + TypeScript, Tailwind v4 (compiled, not the CDN build)
- Supabase for auth and for storing the encrypted vault blob
- Cloudflare Workers for hosting, so every response carries a strict CSP

## Run locally

**Prerequisites:** Node.js 20+

```bash
npm install
cp .env.example .env.local   # fill in the Supabase values
npm run dev
```

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on :3000 |
| `npm run build` | Production bundle into `dist/` |
| `npm run typecheck` | `tsc --noEmit` across app, worker and extension |
| `npm run test:security` | Crypto backward-compatibility and output-escaping tests |
| `npm run test:extension` | Extension service-worker tests (secret storage, locked-vault behaviour) |
| `npm run cf:dev` | Build, then serve through the Cloudflare Worker locally |
| `npm run cf:deploy` | Build and deploy the Worker |
| `npm run build:extension` | Build the browser extension into `extension/dist/` |

## Configuration

Copy `.env.example` to `.env.local`. **All three variables are optional** — the
build falls back to the defaults in `shared/app-config.ts`, so a fresh clone
builds with no setup. Set them to point a build at a different Supabase project.

They are compiled into the client bundle and are public by design: the Supabase
publishable key only grants what row-level security allows. **Never put a
`service_role` key or any other secret in a `VITE_` variable.**

`SUPABASE_URL` in `wrangler.jsonc` must match `VITE_SUPABASE_URL`; it is what
the Worker allows in the CSP `connect-src`.

## Deployment

Hosted on Cloudflare Workers. See
[docs/CLOUDFLARE_MIGRATION.md](docs/CLOUDFLARE_MIGRATION.md) for the deploy
steps, the custom-domain cutover and the rollback path.

## Security model

See [SECURITY.md](SECURITY.md).

## Browser extension

```bash
npm run build:extension
```

Then load `extension/dist/` as an unpacked extension (chrome://extensions →
Developer mode → Load unpacked). Everything is bundled; Manifest V3 forbids
remote code, so nothing is fetched from a CDN at runtime.

The vault locks when the browser closes: the master passphrase is held in
`chrome.storage.session` and never written to disk. Sign in again from the
popup to unlock.
