<p align="center">
  <a href="https://zenmark.one/">
    <picture>
      <source media="(max-width: 600px)" srcset="public/og.png">
      <img src="docs/images/zenmark.webp" width="100%" alt="ZenMark — an encrypted bookmark manager for every browser">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://zenmark.one/app"><strong>Open&nbsp;ZenMark</strong></a> ·
  <a href="#how-encryption-works">Encryption</a> ·
  <a href="#run-locally">Run&nbsp;locally</a>
</p>

# Encrypted bookmarks

Save a Lisbon apartment listing in Firefox on your laptop. Pull it up in Safari on your phone when you’re outside the building.

**ZenMark** is a free, open-source bookmark manager. It encrypts your library on your device before syncing. Open [zenmark.one](https://zenmark.one/) in any browser, even on a phone without extensions. Your bookmarks bar stays as it is.

<picture>
  <source media="(max-width: 600px)" srcset="docs/images/library-mobile.webp">
  <img src="docs/images/library.webp" width="100%" alt="ZenMark showing 25 sample bookmarks in four folders and the library root, with search and an Add bookmark button">
</picture>

Press <kbd>/</kbd> to search titles, URLs and folder names. In this example, typing **Lisbon** finds both the trip folder and the apartment listing. Press <kbd>Esc</kbd> to clear the search.

## Bring your bookmarks

1. **[Sign in](https://zenmark.one/app)** with the link or eight-digit code sent to your email.
2. **Create your vault.** Choose a passphrase of at least 10 characters and save the 32-character recovery key. ZenMark shows it once.
3. **Import your library.** [Export a bookmarks HTML file](https://zenmark.one/guides/export-bookmarks) and choose **Settings → Import a file**. On Chrome, Brave or Edge, the [extension](#browser-extension) can read the browser’s folders directly.

> [!IMPORTANT]
> Email gets you into your account. Your passphrase or recovery key unlocks the vault. If you lose both, nobody can reset it.

**Add the new ones** skips URLs you already have and reuses matching folders under the same parent. **Replace my whole vault** discards the current library. To take a copy with you, use **Settings → Export**. Anyone with that HTML file can read the links.

### On your other devices

- **[Android](https://zenmark.one/apps/android)** — Install the web app, then share a link to ZenMark from another app. Review the title and folder before saving.
- **[iPhone and iPad](https://zenmark.one/apps/iphone)** — In Safari, use **Share → Add to Home Screen**. Open the icon to unlock the same library.
- **[Desktop browsers](https://zenmark.one/apps)** — Open the web app in Chrome, Brave, Edge, Firefox or Safari, sign in and unlock your vault.

**Going offline?** You can unlock the last encrypted copy saved on that device. ZenMark stores the links. Reading the pages still takes a connection. If you make edits offline, keep ZenMark open until they sync.

## How encryption works

<a href="https://zenmark.one/#encryption">
  <img src="docs/images/vault-press.svg" width="100%" alt="The browser encrypts all 25 bookmarks and four folders together. The server receives one encrypted vault.">
</a>

[Try the press](https://zenmark.one/#encryption) · [Security model](SECURITY.md) · [Source code](lib/security.ts)

- **One vault key.** Your browser generates a random 256-bit key. On every save it compresses the whole library with gzip, then encrypts it with AES-256-GCM and a fresh IV.
- **Two ways to unlock it.** Your browser protects one copy of the vault key with a key derived from your passphrase (PBKDF2-HMAC-SHA256, 600,000 iterations). It protects another with a key derived from your recovery key (HKDF-SHA256).
- **What the server sees.** It stores the encrypted library and both wrapped keys. Your email, session metadata, vault size, version and save times are visible. Bookmark titles, URLs and folders stay encrypted. Your device draws site icons locally, keeping the list private from favicon services.

You still need to trust the device and the app code running in your browser. See [Privacy](https://zenmark.one/privacy) for the account data ZenMark keeps.

## When two devices save at once

Suppose your laptop and phone both open version 7 of the library. You save **Tram map** on the laptop and **Café list** on the phone.

<img src="docs/images/sync.svg" width="100%" alt="The laptop saves version 8. The phone resolves a version conflict locally and uploads version 9 with both new links.">

The laptop saves version 8 first. The phone still has version 7, so the server returns `409 Conflict`. The phone downloads and decrypts version 8, compares it with version 7 and its own edits, then encrypts the merged library and saves version 9.

Both new links survive. If you change the **same bookmark** on both devices, the device retrying the save keeps its edit. See the [merge rules](lib/vault-sync.ts) and [save loop](lib/vault-session.ts).

## Run locally

Use **Node.js 22** and npm. Clone the repository or [download and extract it](https://github.com/agenciaRSE/zenmark/archive/refs/heads/main.zip). In the project root, create `.dev.vars`. Git ignores this file.

```dotenv
APP_ORIGIN=http://localhost:8787
DEV_LOG_LINKS=1
```

Install the dependencies, apply the schema to **local D1** and start the Worker.

```sh
npm ci
npm run db:migrate:local
npm run cf:dev
```

Open [localhost:8787/app](http://localhost:8787/app) and enter a test address such as `reader@example.test`. With `DEV_LOG_LINKS=1`, Wrangler prints the sign-in link and code in your terminal and skips email delivery. Keep this setting local. Use `localhost` consistently for the session cookie.

For hot reload, leave the Worker running and start `npm run dev` in another terminal. Vite serves `/app` on port 3000 and proxies `/api` to port 8787.

## Browser extension

The optional Manifest V3 extension saves the current tab and imports bookmarks from Chrome, Brave and Edge. Automatic import checks for additions every 15 minutes while the vault is unlocked. It only copies from the browser into ZenMark.

1. Create a vault in the web app. By default, the extension connects to `https://zenmark.one`.
2. Run `npm run build:extension`. In your browser’s extensions page, enable **Developer mode**, choose **Load unpacked** and select `extension/dist/`.
3. Sign in with the emailed code, unlock the vault and import your bookmarks.

<details>
<summary>Connect the extension to your local Worker</summary>

Set `VITE_API_ORIGIN=http://localhost:8787` in the root `.env.local`. In your development copy of [the manifest](extension/public/manifest.json), set `host_permissions` to `["http://localhost/*"]`. Rebuild and reload the extension, then use the code printed by Wrangler.

Restore the production origin and permissions before packaging. `npm run package:extension` builds a versioned ZIP in `extension/`.

</details>

## Where the code lives

| Area | Start here |
| --- | --- |
| Public site | [Pages](site/pages/) and [layout](site/lib.mjs) render to static HTML through the [site builder](scripts/build-site.mjs), which also generates the sitemap and robots.txt. |
| Design | [Shared theme](site/theme.css), [motion](site/motion.css), [illustrations](site/figures/) and the [mark](public/icons/mark.svg). Use the wordmark for [dark](public/logo.svg) or [light](public/logo-on-light.svg) backgrounds. |
| Web app | [React 19 entry point](App.tsx) and [components](components/) in TypeScript with Tailwind CSS 4. The app handles `/app`, `/signin` and `/share`. |
| Offline access | The [service worker](pwa/sw.js) caches the app shell. The [offline cache](lib/offline-cache.ts) keeps the encrypted vault on the device. |
| Backend | One [Cloudflare Worker](worker/index.ts) serves assets and the [API](worker/api.ts). D1 holds [account and vault records](migrations/). Cloudflare Email Service sends sign-in links and codes. |
| Extension | The [background worker](extension/src/background/background.ts) shares the web app’s vault and sync logic. |

## Checks and releases

Run these checks before opening a pull request.

```sh
npm run typecheck
npm test
npm run build
npm run build:extension
```

The tests cover vault encryption, concurrent saves, offline storage and the extension service worker. `npm run preview` serves the built public pages from `dist/` without the Worker or API.

Pushing to `main` publishes the source. Cloudflare deployment is a separate step. Read the [deployment guide](docs/DEPLOY.md) before running production migrations (`npm run db:migrate`) or deploying the Worker (`npm run cf:deploy`).

To report a vulnerability, follow the [private reporting instructions](SECURITY.md#reporting).

## License

ZenMark is available under the [GNU Affero General Public License v3.0 only](LICENSE).
