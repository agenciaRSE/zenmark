/**
 * ZenMark API: magic-link sign-in and encrypted vault storage on D1.
 *
 * The server authenticates an email address and stores two opaque strings per
 * user (wrapped keys and the encrypted vault). It never receives the vault
 * passphrase, the recovery key or the vault key.
 *
 * Auth
 *   POST /api/auth/start   { email }                 -> 202, emails a link and an 8-digit code
 *   POST /api/auth/verify  { token } | { email, code, client }
 *                                                     -> web: session cookie; extension: bearer token
 *   POST /api/auth/logout
 *   GET  /api/me                                      -> { email }
 * Vault
 *   GET  /api/vault                                   -> { keys, blob, version } | 404
 *   PUT  /api/vault        { keys, blob, version }    -> { version } | 409 { version }
 *   DELETE /api/account    { email }
 */

export interface ApiEnv {
  DB: D1Database;
  EMAIL?: SendEmail;
  AUTH_LIMITER?: RateLimit;
  /** Canonical site origin, used for links in emails and the CSRF check. */
  APP_ORIGIN: string;
  /** Local development only: log sign-in links instead of sending email. */
  DEV_LOG_LINKS?: string;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const LOGIN_TTL = 15 * MINUTE;
const SESSION_TTL = 90 * DAY;
const MAX_CODE_ATTEMPTS = 5;
const MAX_LINKS_PER_HOUR = 5;
// D1 caps a row at 2 MB. The vault is gzipped before encryption, so this
// holds tens of thousands of bookmarks.
// shortcut: whole vault in one row; move the blob to R2 if real vaults approach this.
const MAX_VAULT_CHARS = 1_900_000;
const MAX_KEYS_CHARS = 4_000;
const COOKIE = '__Host-zm_session';
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

class HttpError extends Error {
  constructor(public status: number, message: string, public body?: Record<string, unknown>) {
    super(message);
  }
}

const json = (body: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers }
  });

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (value: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomCode(): string {
  // Bias from the modulo is below 1e-9 per digit string; irrelevant at 5 attempts.
  return String(crypto.getRandomValues(new Uint32Array(1))[0] % 100_000_000).padStart(8, '0');
}

const normaliseEmail = (value: unknown) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

async function readJson(request: Request, limit = 16_000): Promise<Record<string, any>> {
  const length = Number(request.headers.get('Content-Length') || 0);
  if (length > limit) throw new HttpError(413, 'Request too large');
  const text = await request.text();
  if (text.length > limit) throw new HttpError(413, 'Request too large');
  try {
    const body = JSON.parse(text || '{}');
    if (!body || typeof body !== 'object') throw new Error();
    return body;
  } catch {
    throw new HttpError(400, 'Body must be a JSON object');
  }
}

function sessionCookie(token: string, maxAgeSeconds: number) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAgeSeconds}`;
}

function readSessionToken(request: Request): { token: string; viaCookie: boolean } | null {
  const auth = request.headers.get('Authorization');
  if (auth?.startsWith('Bearer ')) return { token: auth.slice(7).trim(), viaCookie: false };
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return match ? { token: match[1], viaCookie: true } : null;
}

async function requireUser(request: Request, env: ApiEnv) {
  const session = readSessionToken(request);
  if (!session) throw new HttpError(401, 'Not signed in');

  // Cookies are sent automatically, so a state-changing request that relies on
  // one must come from our own pages. SameSite=Strict already blocks this;
  // the Origin check is the second layer.
  if (session.viaCookie && request.method !== 'GET') {
    const origin = request.headers.get('Origin');
    if (origin !== new URL(request.url).origin && origin !== env.APP_ORIGIN) {
      throw new HttpError(403, 'Cross-origin request refused');
    }
  }

  const row = await env.DB.prepare(
    `SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  )
    .bind(await sha256(session.token), Date.now())
    .first<{ id: string; email: string }>();
  if (!row) throw new HttpError(401, 'Session expired');
  return { ...row, tokenHash: await sha256(session.token) };
}

function signInEmail(link: string, code: string) {
  const text = [
    'Sign in to ZenMark',
    '',
    `Open this link: ${link}`,
    '',
    `Or enter this code: ${code.slice(0, 4)} ${code.slice(4)}`,
    '',
    'The link and code expire in 15 minutes and work once.',
    'If you did not ask to sign in, ignore this email.'
  ].join('\n');

  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#18181b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" style="max-width:440px;background:#fff;border-radius:16px;padding:32px">
<tr><td style="font-size:20px;font-weight:700;padding-bottom:16px">Sign in to ZenMark</td></tr>
<tr><td style="padding-bottom:24px"><a href="${link}" style="display:inline-block;background:#18181b;color:#fff;text-decoration:none;font-weight:600;padding:14px 28px;border-radius:10px">Sign in</a></td></tr>
<tr><td style="font-size:14px;color:#52525b;padding-bottom:8px">Or enter this code:</td></tr>
<tr><td style="font-size:28px;font-weight:700;letter-spacing:6px;font-family:ui-monospace,Menlo,monospace;padding-bottom:24px">${code.slice(0, 4)} ${code.slice(4)}</td></tr>
<tr><td style="font-size:13px;color:#71717a">The link and code expire in 15 minutes and work once. If you did not ask to sign in, ignore this email.</td></tr>
</table></td></tr></table></body></html>`;

  return { text, html };
}

async function startSignIn(request: Request, env: ApiEnv) {
  const body = await readJson(request);
  const email = normaliseEmail(body.email);
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email address');

  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (env.AUTH_LIMITER && !(await env.AUTH_LIMITER.limit({ key: `start:${ip}` })).success) {
    throw new HttpError(429, 'Too many sign-in requests. Wait a minute and try again.');
  }

  const now = Date.now();
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM login_tokens WHERE email = ? AND created_at > ?')
    .bind(email, now - 60 * MINUTE)
    .first<{ n: number }>();
  if ((recent?.n ?? 0) >= MAX_LINKS_PER_HOUR) {
    throw new HttpError(429, 'Too many sign-in emails for this address. Try again in an hour.');
  }

  const token = randomToken();
  const code = randomCode();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM login_tokens WHERE expires_at < ?').bind(now),
    env.DB.prepare(
      'INSERT INTO login_tokens (token_hash, email, code_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)'
    ).bind(await sha256(token), email, await sha256(`${email}:${code}`), now, now + LOGIN_TTL)
  ]);

  // The token travels in the fragment: it is never sent to the server by the
  // browser, never logged, and link scanners that prefetch the URL cannot
  // consume it. The page POSTs it to /api/auth/verify.
  const link = `${env.APP_ORIGIN}/signin#t=${token}`;

  if (env.DEV_LOG_LINKS === '1') {
    console.log(`[dev] sign-in for ${email}: ${link}  code ${code}`);
  } else {
    if (!env.EMAIL) throw new HttpError(503, 'Email sending is not configured');
    const { text, html } = signInEmail(link, code);
    await env.EMAIL.send({
      to: email,
      from: { email: 'login@zenmark.one', name: 'ZenMark' },
      subject: `Your ZenMark sign-in code: ${code.slice(0, 4)} ${code.slice(4)}`,
      text,
      html
    });
  }

  return json({ ok: true }, 202);
}

async function verifySignIn(request: Request, env: ApiEnv) {
  const body = await readJson(request);
  const client = body.client === 'extension' ? 'extension' : 'web';
  const now = Date.now();

  let email: string;
  if (typeof body.token === 'string' && body.token) {
    const row = await env.DB.prepare('SELECT email FROM login_tokens WHERE token_hash = ? AND expires_at > ?')
      .bind(await sha256(body.token), now)
      .first<{ email: string }>();
    if (!row) throw new HttpError(400, 'This sign-in link has expired or was already used. Request a new one.');
    email = row.email;
  } else {
    email = normaliseEmail(body.email);
    const code = typeof body.code === 'string' ? body.code.replace(/\D/g, '') : '';
    if (!EMAIL_RE.test(email) || code.length !== 8) throw new HttpError(400, 'Enter the 8-digit code from the email');

    const row = await env.DB.prepare(
      `SELECT token_hash, code_hash, attempts FROM login_tokens
       WHERE email = ? AND expires_at > ? ORDER BY created_at DESC LIMIT 1`
    )
      .bind(email, now)
      .first<{ token_hash: string; code_hash: string; attempts: number }>();
    if (!row || row.attempts >= MAX_CODE_ATTEMPTS) {
      throw new HttpError(400, 'This code has expired. Request a new one.');
    }
    if ((await sha256(`${email}:${code}`)) !== row.code_hash) {
      await env.DB.prepare('UPDATE login_tokens SET attempts = attempts + 1 WHERE token_hash = ?')
        .bind(row.token_hash)
        .run();
      throw new HttpError(400, 'That code is not right. Check the email and try again.');
    }
  }

  // Single use: every pending link and code for this address dies here.
  await env.DB.prepare('DELETE FROM login_tokens WHERE email = ?').bind(email).run();

  await env.DB.prepare('INSERT OR IGNORE INTO users (id, email, created_at) VALUES (?, ?, ?)')
    .bind(crypto.randomUUID(), email, now)
    .run();
  const user = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>();
  if (!user) throw new HttpError(500, 'Could not create the account');

  const session = randomToken();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, client, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
      .bind(await sha256(session), user.id, client, now, now + SESSION_TTL)
  ]);

  if (client === 'extension') return json({ email, token: session });
  return json({ email }, 200, { 'Set-Cookie': sessionCookie(session, SESSION_TTL / 1000) });
}

async function getVault(request: Request, env: ApiEnv) {
  const user = await requireUser(request, env);
  const row = await env.DB.prepare('SELECT keys, blob, version FROM vaults WHERE user_id = ?')
    .bind(user.id)
    .first<{ keys: string; blob: string; version: number }>();
  if (!row) return json({ error: 'No vault yet' }, 404);
  return json({ keys: JSON.parse(row.keys), blob: row.blob, version: row.version });
}

async function putVault(request: Request, env: ApiEnv) {
  const user = await requireUser(request, env);
  const body = await readJson(request, MAX_VAULT_CHARS + MAX_KEYS_CHARS + 1_000);
  const keys = JSON.stringify(body.keys ?? null);
  if (!body.keys || typeof body.keys !== 'object' || keys.length > MAX_KEYS_CHARS) {
    throw new HttpError(400, 'Missing vault keys');
  }
  if (typeof body.blob !== 'string' || !body.blob || body.blob.length > MAX_VAULT_CHARS) {
    throw new HttpError(413, 'The vault is too large to store');
  }
  const expected = body.version;
  if (!Number.isInteger(expected) || expected < 0) throw new HttpError(400, 'Missing vault version');

  const now = Date.now();
  // Optimistic concurrency: the write only lands if nobody saved since this
  // client last read. Otherwise the client merges and retries.
  const result =
    expected === 0
      ? await env.DB.prepare(
          'INSERT OR IGNORE INTO vaults (user_id, keys, blob, version, updated_at) VALUES (?, ?, ?, 1, ?)'
        )
          .bind(user.id, keys, body.blob, now)
          .run()
      : await env.DB.prepare(
          'UPDATE vaults SET keys = ?, blob = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND version = ?'
        )
          .bind(keys, body.blob, now, user.id, expected)
          .run();

  if (result.meta.changes === 1) return json({ version: expected + 1 });

  const current = await env.DB.prepare('SELECT version FROM vaults WHERE user_id = ?')
    .bind(user.id)
    .first<{ version: number }>();
  return json({ error: 'The vault changed on another device', version: current?.version ?? 0 }, 409);
}

async function deleteAccount(request: Request, env: ApiEnv) {
  const user = await requireUser(request, env);
  const body = await readJson(request);
  if (normaliseEmail(body.email) !== user.email) {
    throw new HttpError(400, 'Type your email address to confirm');
  }
  await env.DB.batch([
    env.DB.prepare('DELETE FROM vaults WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id),
    env.DB.prepare('DELETE FROM login_tokens WHERE email = ?').bind(user.email),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id)
  ]);
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
}

async function route(request: Request, env: ApiEnv, path: string): Promise<Response> {
  const method = request.method;
  if (path === '/api/health' && method === 'GET') return json({ ok: true });
  if (path === '/api/auth/start' && method === 'POST') return startSignIn(request, env);
  if (path === '/api/auth/verify' && method === 'POST') return verifySignIn(request, env);
  if (path === '/api/auth/logout' && method === 'POST') {
    const session = readSessionToken(request);
    if (session) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(session.token)).run();
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', 0) });
  }
  if (path === '/api/me' && method === 'GET') {
    const user = await requireUser(request, env);
    return json({ email: user.email });
  }
  if (path === '/api/vault' && method === 'GET') return getVault(request, env);
  if (path === '/api/vault' && method === 'PUT') return putVault(request, env);
  if (path === '/api/account' && method === 'DELETE') return deleteAccount(request, env);
  throw new HttpError(404, 'Not found');
}

export async function handleApi(request: Request, env: ApiEnv, path: string): Promise<Response> {
  try {
    return await route(request, env, path);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message, ...err.body }, err.status);
    console.error('API error', err);
    return json({ error: 'Something went wrong on our side. Try again.' }, 500);
  }
}
