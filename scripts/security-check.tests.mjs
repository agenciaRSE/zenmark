/**
 * Regression tests for lib/security.ts.
 *
 * Everything here relies only on WebCrypto and base64, both of which Node
 * provides. parseNetscapeHTML needs a DOM and is not covered.
 *
 * The first case is the one that matters most: vaults written by the previous
 * release used 100k PBKDF2 iterations with the account email as the salt, and
 * must keep decrypting now that new writes use 600k iterations and a random
 * salt. If that ever breaks, every existing user is locked out of their data.
 */

const {
  encryptData,
  decryptData,
  DecryptionError,
  isLegacyPayload,
  generateNetscapeHTML,
  sanitizeUrl,
  escapeHtml
} = await import(process.env.ZENMARK_SECURITY_BUNDLE);

const EMAIL = 'User@Example.COM';
const PW = 'correct horse battery staple';
const DATA = {
  bookmarks: [{ id: '1', title: 'a', url: 'https://a.test/' }],
  folders: []
};

const encoder = new TextEncoder();
const b64 = bytes => Buffer.from(bytes).toString('base64');

/** Reproduces exactly what the pre-upgrade code wrote, to test compatibility. */
async function buildLegacyPayload() {
  const key = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: encoder.encode(EMAIL.toLowerCase().trim()),
      iterations: 100000,
      hash: 'SHA-256'
    },
    await crypto.subtle.importKey('raw', encoder.encode(PW), 'PBKDF2', false, ['deriveKey']),
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(JSON.stringify(DATA))
  );

  return JSON.stringify({ iv: b64(iv), data: b64(new Uint8Array(ciphertext)), v: 1 });
}

/** Returns the error thrown by `fn`, or null if it resolved. */
async function caught(fn) {
  try {
    await fn();
    return null;
  } catch (error) {
    return error;
  }
}

export async function run() {
  let passed = 0;
  let failed = 0;

  const check = (name, condition, detail = '') => {
    if (condition) {
      passed++;
      console.log('PASS', name);
    } else {
      failed++;
      console.log('FAIL', name, detail);
    }
  };

  // --- Backwards compatibility ---------------------------------------------
  const legacy = await buildLegacyPayload();
  check(
    'v1 vault still decrypts',
    JSON.stringify(await decryptData(legacy, PW, EMAIL)) === JSON.stringify(DATA)
  );
  check('v1 detected as legacy', isLegacyPayload(legacy) === true);

  // --- Current format -------------------------------------------------------
  const v2 = await encryptData(DATA, PW);
  const parsed = JSON.parse(v2);
  check('new payload is v2 at 600k iterations', parsed.v === 2 && parsed.it === 600000);
  check('v2 not flagged legacy', isLegacyPayload(v2) === false);
  check(
    'v2 round-trips',
    JSON.stringify(await decryptData(v2, PW, EMAIL)) === JSON.stringify(DATA)
  );

  const second = JSON.parse(await encryptData(DATA, PW));
  check('salt is random per write', parsed.salt !== second.salt);
  check('iv is random per write', parsed.iv !== second.iv);

  // --- Failure modes must throw, never return an empty vault ----------------
  let error = await caught(() => decryptData(v2, 'wrong passphrase', EMAIL));
  check('wrong passphrase throws DecryptionError', error instanceof DecryptionError, String(error));

  error = await caught(() =>
    decryptData('{"v":2,"it":10,"salt":"AAAA","iv":"AAAA","data":"AAAA"}', PW, EMAIL)
  );
  check(
    'downgraded KDF parameters rejected',
    error instanceof DecryptionError && /weakened/.test(error.message),
    String(error)
  );

  error = await caught(() => decryptData('not json', PW, EMAIL));
  check('garbage payload throws', error instanceof DecryptionError);

  // A flipped bit must fail the GCM tag rather than decrypt to something.
  const tampered = JSON.parse(v2);
  const raw = Buffer.from(tampered.data, 'base64');
  raw[0] ^= 1;
  tampered.data = raw.toString('base64');
  error = await caught(() => decryptData(JSON.stringify(tampered), PW, EMAIL));
  check('tampered ciphertext rejected', error instanceof DecryptionError);

  // --- Export escaping ------------------------------------------------------
  const hostile = [
    {
      id: 'x',
      title: '</A><script>alert(1)</script>',
      url: 'https://evil.test/?a="onload="x',
      folderId: 'root',
      createdAt: Date.now()
    }
  ];
  const html = generateNetscapeHTML(hostile, []);
  check('export escapes title', !html.includes('<script>'), html);
  check('export escapes quotes in href', !/HREF="[^"]*"[^>]*onload/.test(html), html);

  // --- URL allowlist --------------------------------------------------------
  check('javascript: URL rejected', sanitizeUrl('javascript:alert(1)') === '');
  check('mixed-case javascript: URL rejected', sanitizeUrl('  JaVaScRiPt:alert(1)') === '');
  check('data: URL rejected', sanitizeUrl('data:text/html,<script>') === '');
  check('bare host gets https', sanitizeUrl('example.com') === 'https://example.com/');
  check('mailto allowed', sanitizeUrl('mailto:a@b.test') === 'mailto:a@b.test');
  check('escapeHtml handles ampersand', escapeHtml('a&b') === 'a&amp;b');

  console.log(`\n${passed} passed, ${failed} failed`);
  return failed;
}
