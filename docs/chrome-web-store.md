# Chrome Web Store listing

Everything the Developer Dashboard asks for, ready to paste. The package is
`extension/zenmark-extension-<version>.zip`, built with
`npm run package:extension`.

## Store listing

**Name:** ZenMark

**Summary (132 characters max):**
Your bookmarks, end-to-end encrypted, on every browser and phone. Import once, save pages, search your whole library.

**Category:** Productivity (Workflow & Planning)

**Language:** English

**Description:**

ZenMark keeps one library of bookmarks that opens in any browser and on any phone, including the ones that can't run extensions. It is encrypted on your device before it leaves, so our server holds ciphertext and nothing else.

This extension connects Chrome, Brave or Edge to your ZenMark vault:

- Import every bookmark and folder from this browser in one click. Duplicates are skipped.
- Save the page you are on, straight into the folder you choose.
- Search your whole library from the toolbar.
- Optionally, add new bookmarks from this browser to your vault automatically.

How the privacy works:

- You sign in with an emailed code. There is no account password.
- Your vault is unlocked with a passphrase that never leaves your device. It is turned into an AES-256-GCM key in the browser, and only encrypted data is sent to zenmark.one.
- The unlocked key is kept in memory and wiped when the browser closes.
- No analytics, no ads, no favicon services, no third-party servers.

ZenMark is free. Your bookmarks open at zenmark.one on any other browser, and the site installs as an app on Android and iPhone.

How the encryption works: https://zenmark.one/security

**Homepage URL:** https://zenmark.one/apps/browser-extension

**Support URL:** https://zenmark.one/apps/browser-extension

## Graphics

Made by the extension tour and kept in `docs/store/`:

| Asset | Size | File |
| --- | --- | --- |
| Store icon | 128 × 128 | `extension/public/icons/icon128.png` |
| Screenshots | 1280 × 800 | `docs/store/screenshot-*.png` |
| Small promo tile | 440 × 280 | `docs/store/promo-small.png` |

## Privacy practices

**Single purpose:**
Keep the user's bookmarks in their end-to-end encrypted ZenMark library: import this browser's bookmarks into it, save the current page to it and search it.

**Permission justifications:**

- `bookmarks`: reads this browser's bookmarks and folders when the user imports them, or when they turn on automatic adding of new bookmarks. They are encrypted in the browser before upload.
- `storage`: keeps the sign-in token (local), the unlocked vault key in memory (session, wiped when the browser closes) and the automatic-adding setting (sync).
- `alarms`: runs automatic adding every 15 minutes, only if the user turns it on.
- `activeTab`: reads the address and title of the open tab when the user presses "Save page" in the popup.
- Host permission `https://zenmark.one/*`: the extension's own API, to sign in and to store the encrypted vault.

**Remote code:** No. All code is in the package.

**Data usage (tick):**

- Personally identifiable information: yes, the email address, used to sign in.
- Website content: no. Web history: no. (Bookmarks are encrypted on the device; the server cannot read them.)
- Authentication information: yes, the sign-in session token.

Certify: not sold to third parties; not used for unrelated purposes; not used for creditworthiness or lending.

**Privacy policy URL:** https://zenmark.one/privacy

## Submitting

1. Register a developer account at https://chrome.google.com/webstore/devconsole (one-time fee, paid by the account owner).
2. Add item, upload the zip, fill the sections above, submit for review.
3. Once published, put the store link on `/apps/browser-extension` and in the app's empty state.
