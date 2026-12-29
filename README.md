# ZenMark

Your bookmarks, end-to-end encrypted, on every browser and phone.

Import them once from Chrome, Brave, Edge or Firefox with the extension, then
open them anywhere, including a phone browser that has no extensions. The vault
is encrypted on the device with a passphrase the server never sees.

## Stack

- Vite + React 19 + TypeScript, Tailwind v4 (compiled, no CDN)
- Cloudflare Workers: one Worker serves the app and the API (`/api/*`)
- Cloudflare D1: accounts, sessions and encrypted vaults
- Cloudflare Email Service: passwordless sign-in links and codes
- Browser extension (Manifest V3) for Chromium browsers

## Layout

- `scripts/build-site.mjs` renders `site/pages/*.mjs` to static HTML using the
  shared layout in `site/lib.mjs`. It also writes `sitemap.xml` and `robots.txt`.
  The home page loads `site/home.css` and small scripts for the navigation and
  encryption illustrations. Its content and links work without JavaScript.
  Lucide icons render at build time.
- The React app is `app.html` + `App.tsx`, served at `/app`, `/signin` (the
  link in sign-in emails) and `/share` (share target).

## Run locally

Node.js 20+.

```bash
npm install
npx wrangler d1 migrations apply zenmark --local
npm run cf:dev        # http://localhost:8787, sign-in links print in the console
```

Details, and the production deploy, in [docs/DEPLOY.md](docs/DEPLOY.md).

## Scripts

| Script | What it does |
| --- | --- |
| `npm run cf:dev` | Build, then serve the Worker and a local D1 on :8787 |
| `npm run dev` | Vite with hot reload on :3000 (proxies `/api` to :8787) |
| `npm run build` | Production bundle into `dist/` |
| `npm run preview` | Preview the public pages from the last build, without the Worker or API |
| `npm run typecheck` | `tsc` for the app and extension, then for the Worker |
| `npm test` | Crypto, merge and extension service-worker tests |
| `npm run db:migrate` | Apply D1 migrations to production |
| `npm run cf:deploy` | Build and deploy the Worker |
| `npm run build:extension` | Build the extension into `extension/dist/` |

## Browser extension

```bash
npm run build:extension
```

Load `extension/dist/` unpacked (chrome://extensions → Developer mode → Load
unpacked). Sign in with the emailed code, unlock with the vault passphrase,
then import the browser's bookmarks. Create the vault on the website first.

To point a build at a local Worker: `VITE_API_ORIGIN=http://localhost:8787`
in `.env.local`, and add that origin to `host_permissions` in
`extension/public/manifest.json`.

## Security model

See [SECURITY.md](SECURITY.md).

## License

ZenMark is open source under the [GNU Affero General Public License v3.0](LICENSE). If you run a modified version as a service, you must publish its source to its users.
