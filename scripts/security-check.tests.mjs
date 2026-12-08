/**
 * Regression tests for lib/security.ts and lib/vault-sync.ts.
 *
 * Everything here relies only on WebCrypto, CompressionStream and base64, all
 * of which Node provides. parseNetscapeHTML needs a DOM and is not covered.
 */

const {
  createVaultKeys,
  unlockWithPassphrase,
  unlockWithRecoveryKey,
  changePassphrase,
  encryptVault,
  decryptVault,
  formatRecoveryKey,
  parseRecoveryKey,
  DecryptionError,
  generateNetscapeHTML,
  sanitizeUrl,
  escapeHtml,
  mergeVaults,
  mergeImport
} = await import(process.env.ZENMARK_SECURITY_BUNDLE);

const PW = 'correct horse battery staple';
const DATA = {
  bookmarks: [{ id: '1', title: 'a', url: 'https://a.test/', folderId: 'root', createdAt: 1 }],
  folders: []
};

/** Returns the error thrown by `fn`, or null if it resolved. */
async function caught(fn) {
  try {
    await fn();
    return null;
  } catch (error) {
    return error;
  }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const bm = (id, url, folderId = 'root', title = id) => ({ id, title, url, folderId, createdAt: 1 });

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

  // --- Key model --------------------------------------------------------------
  const { keys, vaultKey, recoveryKey } = await createVaultKeys(PW);
  check('keys are v3 at 600k iterations', keys.v === 3 && keys.it === 600000);
  check('stored keys hold no raw vault key', !JSON.stringify(keys).includes(Buffer.from(vaultKey).toString('base64')));
  check('recovery key is 8 groups of 4', /^([A-Z2-7]{4}-){7}[A-Z2-7]{4}$/.test(recoveryKey), recoveryKey);

  check('passphrase unwraps the vault key', same([...await unlockWithPassphrase(keys, PW)], [...vaultKey]));
  check(
    'recovery key unwraps the vault key, sloppy formatting accepted',
    same([...await unlockWithRecoveryKey(keys, ` ${recoveryKey.toLowerCase().replace(/-/g, ' ')} `)], [...vaultKey])
  );
  check('base32 round-trips', same([...parseRecoveryKey(formatRecoveryKey(vaultKey.slice(0, 20)))], [...vaultKey.slice(0, 20)]));

  let error = await caught(() => unlockWithPassphrase(keys, 'wrong passphrase'));
  check('wrong passphrase throws DecryptionError', error instanceof DecryptionError, String(error));

  error = await caught(() => unlockWithRecoveryKey(keys, 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA'));
  check('wrong recovery key throws DecryptionError', error instanceof DecryptionError, String(error));

  error = await caught(() => unlockWithPassphrase({ ...keys, it: 1000 }, PW));
  check('downgraded KDF parameters rejected', error instanceof DecryptionError && /weakened/.test(error.message), String(error));

  const rotated = await changePassphrase(keys, vaultKey, 'a brand new passphrase');
  check('new passphrase unlocks after change', same([...await unlockWithPassphrase(rotated, 'a brand new passphrase')], [...vaultKey]));
  check('old passphrase stops working after change', (await caught(() => unlockWithPassphrase(rotated, PW))) instanceof DecryptionError);
  check('recovery key survives a passphrase change', same([...await unlockWithRecoveryKey(rotated, recoveryKey)], [...vaultKey]));

  // --- Vault payload ----------------------------------------------------------
  const blob = await encryptVault(DATA, vaultKey);
  check('vault round-trips', same(await decryptVault(blob, vaultKey), DATA));
  check('vault is not plaintext', !blob.includes('a.test'));
  check('iv is random per write', JSON.parse(blob).iv !== JSON.parse(await encryptVault(DATA, vaultKey)).iv);

  error = await caught(() => decryptVault(blob, crypto.getRandomValues(new Uint8Array(32))));
  check('wrong vault key throws', error instanceof DecryptionError);

  error = await caught(() => decryptVault('not json', vaultKey));
  check('garbage payload throws', error instanceof DecryptionError);

  const tampered = JSON.parse(blob);
  const raw = Buffer.from(tampered.data, 'base64');
  raw[0] ^= 1;
  tampered.data = raw.toString('base64');
  error = await caught(() => decryptVault(JSON.stringify(tampered), vaultKey));
  check('tampered ciphertext rejected', error instanceof DecryptionError);

  // --- Three-way merge (409 conflict) ------------------------------------------
  const base = { bookmarks: [bm('a', 'https://a/'), bm('b', 'https://b/'), bm('c', 'https://c/')], folders: [] };
  const local = { bookmarks: [bm('a', 'https://a/', 'root', 'A edited here'), bm('c', 'https://c/'), bm('l', 'https://l/')], folders: [] };
  const remote = { bookmarks: [bm('a', 'https://a/'), bm('b', 'https://b/'), bm('r', 'https://r/', 'gone-folder')], folders: [] };
  const merged = mergeVaults(base, local, remote);
  const ids = merged.bookmarks.map(b => b.id).sort().join('');
  check('merge keeps both sides\' additions and honours both deletions', ids === 'alr', ids);
  check('merge keeps the local edit', merged.bookmarks.find(b => b.id === 'a')?.title === 'A edited here');
  check('merge rescues a bookmark whose folder vanished', merged.bookmarks.find(b => b.id === 'r')?.folderId === 'root');

  // --- Import without duplicates ----------------------------------------------
  const vault = { bookmarks: [bm('x', 'https://x/', 'f1')], folders: [{ id: 'f1', name: 'Work', parentId: null, createdAt: 1 }] };
  const imported = {
    folders: [{ id: 'n1', name: 'work', parentId: null, createdAt: 2 }, { id: 'n2', name: 'Docs', parentId: 'n1', createdAt: 2 }],
    bookmarks: [bm('i1', 'https://x/', 'n1'), bm('i2', 'https://y/', 'n2')]
  };
  const once = mergeImport(vault, imported);
  check('import reuses a same-named folder', once.folders.length === 2 && once.folders.find(f => f.name === 'Docs')?.parentId === 'f1', JSON.stringify(once.folders));
  check('import skips URLs already in the vault', once.bookmarks.length === 2);
  check('importing twice changes nothing', same(mergeImport(once, imported), once));

  // --- Export escaping ------------------------------------------------------
  const hostile = [{ id: 'x', title: '</A><script>alert(1)</script>', url: 'https://evil.test/?a="onload="x', folderId: 'root', createdAt: Date.now() }];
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
