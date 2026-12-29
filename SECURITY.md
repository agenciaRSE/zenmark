# Security model

## The claim

The operator cannot read your bookmarks. The server authenticates an email
address and stores two opaque strings per account: the wrapped vault keys and
the encrypted vault. It never receives the vault passphrase, the recovery key
or the vault key.

That holds against a curious or compromised backend and database. It does
**not** hold against script running on the app's own origin, which can read
secrets from memory; hence the transport hardening below. It also does not
protect against a malicious update of the web app itself: as with any
web-delivered E2E product, you trust the code the server ships.

## Sign-in and unlock are separate

| Step | Proves | Secret | Leaves the device? |
| --- | --- | --- | --- |
| Sign in | You own the email | One-time link or 8-digit code | Yes, to the server |
| Unlock | You may decrypt | Vault passphrase | Never |

Sign-in: `POST /api/auth/start` emails a link and a code, valid 15 minutes and
single use. The link carries its token in the URL fragment, so the browser never
sends it in a request line, it is not logged, and mail scanners that prefetch
links cannot consume it; the page posts it to `/api/auth/verify`. Codes allow 5
attempts per issued code, at most 5 codes per address per hour, and 10 requests
per minute per IP. Tokens and codes are stored as SHA-256 hashes only.

Sessions: 256-bit random tokens, stored hashed, 90 days. The web app gets an
`__Host-` cookie (`HttpOnly; Secure; SameSite=Strict`) and every cookie-backed
write must also carry a same-origin `Origin` header. The extension gets a
bearer token instead.

## Cryptography

| | |
| --- | --- |
| Vault key | 256 random bits, generated on the device |
| Passphrase KDF | PBKDF2-HMAC-SHA256, 600,000 iterations, 16-byte random salt |
| Recovery key | 160 random bits, shown once as 32 base32 characters; HKDF-SHA256 |
| Key wrapping | AES-256-GCM, one copy under each derived key |
| Vault | gzip, then AES-256-GCM with a fresh 12-byte IV on every write |

The client refuses stored KDF parameters below 600,000 iterations, so a
tampered server copy cannot downgrade the derivation. Changing the passphrase
re-wraps the vault key; the recovery key keeps working. Losing both the
passphrase and the recovery key loses the vault: nobody can reset it.

`decryptVault` throws rather than returning a placeholder: callers use the
result to decide whether the vault is loaded, and a silent empty result would
let a failure overwrite the stored vault with nothing.

## Concurrent devices

Every write names the version it was based on. The server applies it only if
that is still the current version (`UPDATE … WHERE version = ?`); otherwise it
answers 409 and the client merges three-way (last synced, local, server) and
retries. A device can no longer silently overwrite another's changes.

## Transport and headers

`shared/security-headers.ts` is the single source of truth. `script-src` and
`connect-src` are `'self'` with no `'unsafe-inline'` or `'unsafe-eval'`. Also
set: HSTS (2 years, preload-eligible), `frame-ancestors 'none'` +
`X-Frame-Options: DENY`, `nosniff`, `strict-origin-when-cross-origin`, a
deny-by-default `Permissions-Policy`, and COOP/CORP `same-origin`.

## Data outside the vault

- **Account:** email, creation time, session and login-token hashes.
- **Vault size and save times** are visible to the server.
- **Nothing goes to third parties.** Bookmark icons are drawn from the hostname
  locally instead of being fetched from a favicon service, which would disclose
  every URL in the vault.

## Browser extension

The vault key and the decrypted vault live in `chrome.storage.session`:
in memory, wiped when the browser closes, unreadable from content scripts. The
passphrase is used once to unwrap the key and is never stored. The API session
token lives in `chrome.storage.local`; it signs in but cannot decrypt.

Permissions: `storage`, `bookmarks`, `alarms`, `activeTab`, and host access to
`https://zenmark.one/*` only.

## Reporting

Keep vulnerability details out of public issues. If GitHub does not offer a
private reporting option on this repository, [ask the operator](https://zenmark.one/privacy#operator)
for a private channel before sharing technical details.
