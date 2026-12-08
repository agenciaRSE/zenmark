# Security model

## Threat model

ZenMark's claim is that the operator cannot read your bookmarks. The vault is
encrypted in the browser with a key derived from the master passphrase; the
server stores an opaque blob.

That claim holds against a curious or compromised backend. It does **not**
hold against script execution on the app's own origin — anything running there
can read the passphrase out of memory. That is why the transport hardening
below matters as much as the cryptography.

## Cryptography

| | |
| --- | --- |
| KDF | PBKDF2-HMAC-SHA256, 600,000 iterations, 16-byte random salt |
| Cipher | AES-256-GCM, 12-byte random IV per write |
| Payload | `{ v, kdf, it, salt, iv, data }` |

Vaults written before this change (`v1`) used 100,000 iterations and the
account email as the salt. They are still readable: `decryptData` reads the
parameters from the payload. Every write emits `v2`, so a vault is upgraded
the first time it is saved after signing in.

`decryptData` throws rather than returning a placeholder. Callers use its
result to decide whether the vault is loaded, and a silent empty result
previously meant a failed decryption would be synced back as an empty vault,
destroying the stored data.

## Transport and headers

`shared/security-headers.ts` is the single source of truth. The Cloudflare
Worker sets the real headers; the Vite build injects an equivalent `<meta>` CSP
so the bundle is protected under any static host.

`script-src` is `'self'` with no `'unsafe-inline'` and no `'unsafe-eval'`. This
is only possible because React, the Supabase client, Tailwind and the Inter
font are compiled into the bundle. Reintroducing a runtime CDN dependency would
force the policy back open — add the package to `package.json` instead.

Also set: HSTS (2 years, preload-eligible), `frame-ancestors 'none'` +
`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin`, a deny-by-default
`Permissions-Policy`, and `Cross-Origin-Opener-Policy`/`-Resource-Policy` at
`same-origin`.

## Data handled outside the vault

- **Supabase auth session** — persisted by `supabase-js` (localStorage in the
  web app, `chrome.storage.local` in the extension). This is the login session,
  not the encryption key.
- **`zenmark_session` in localStorage** — a bare flag deciding which view to
  render on reload. It used to hold the account email and name.
- **Nothing is sent to third parties.** Bookmark icons are rendered from the
  hostname locally; they were previously fetched from `google.com/s2/favicons`,
  which disclosed every URL in an end-to-end encrypted vault to Google.

## Browser extension

The master passphrase and the decrypted vault live in `chrome.storage.session`:
in-memory, wiped when the browser closes, unreadable from content scripts. They
were previously written to `chrome.storage.local`, which persists to disk in
cleartext — anyone with the browser profile could read both the bookmarks and
the passphrase that decrypts the cloud copy.

The consequence is intentional: **the vault locks on browser restart** and the
user signs in again.

Permissions are `storage`, `bookmarks`, `alarms`, `activeTab`. The `tabs`
permission and `host_permissions: *://*/*` — which granted read access to every
site the user visits — have been removed.

## Server-side controls this repo does not cover

The client is only half the story. Verify in the Supabase dashboard that:

- Row-level security is **enabled** on `vaults`, `organizations`,
  `organization_members` and `profiles`, with policies restricting each row to
  its owner. The client filters by `user_id`, but that is defence in depth, not
  the control.
- The `invite_team_member` RPC is `SECURITY DEFINER` and checks that the caller
  is an owner or admin of the organization it is invited into. Without that
  check any authenticated user can invite themselves into any team.
- Redirect URLs are restricted to the production origins.
- Email confirmation is required for sign-up.

## Reporting

Open a private security advisory on the repository rather than a public issue.
