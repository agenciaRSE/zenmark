/**
 * Regression tests for vault security, syncing, and the offline cache.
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
  createVaultSaves,
  mergeImport,
  withOfflineCache,
  ApiError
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

  // Save before locking, including edits made during an earlier write.
  const blank = { bookmarks: [], folders: [] };
  const draft = { bookmarks: [bm('one', 'https://one.test/')], folders: [] };
  const extra = bm('other-device', 'https://other.test/');
  const statuses = [];
  const writes = [];
  const errors = [];
  const redraws = [];
  let release;
  let offline = false;
  const saves = createVaultSaves(blank, async data => {
    writes.push(data);
    if (writes.length === 1) return new Promise(resolve => { release = resolve; });
    if (offline) throw new Error('Offline');
    return data;
  }, status => statuses.push(status), data => redraws.push(data), message => errors.push(message));
  saves.stage(blank);
  await saves.flush();
  check('opening the vault does not trigger a write', !saves.hasChanges() && !writes.length);
  saves.stage(draft);
  check('pending edits count before the debounce timer fires', saves.hasChanges() && statuses.at(-1) === 'saving');
  const firstWrite = saves.flush();
  saves.stage(blank); // undo immediately
  check('lock waits for the current write instead of racing it', firstWrite === saves.flush() && writes.length === 1);
  release({ ...draft, bookmarks: [...draft.bookmarks, extra] });
  const result = await firstWrite;
  check('undo during a save preserves a remote addition', same(result.bookmarks, [extra]) && same(writes[1], result));
  check('the UI receives the merged result once', same(redraws, [result]) && !saves.hasChanges());
  saves.stage(result);
  await saves.flush();
  check('displaying a merged vault does not write it again', writes.length === 2);
  offline = true;
  saves.stage(draft);
  check('a failed save stops locking and keeps pending changes',
    (await saves.flush()) === null && saves.hasChanges() && statuses.at(-1) === 'unsaved' && same(errors, ['Offline']));
  offline = false;
  check('reconnecting resends the draft and clears the warning',
    same(await saves.flush(), draft) && same(writes.at(-1), draft) && statuses.at(-1) === 'saved' && !saves.hasChanges());

  // A new account can go offline before the first reload. Use an isolated store.
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    }
  });
  try {
    const disconnected = async () => { throw new ApiError(0, 'Offline'); };
    const api = withOfflineCache({
      me: disconnected,
      getVault: disconnected,
      verifyCode: async email => ({ email, token: 'ephemeral' }),
      verifyLink: async () => ({ email: 'second@example.test' }),
      putVault: async () => ({ version: 1 }),
      logout: async () => {}
    });
    const first = 'first@example.test';
    const copy = { keys, blob: await encryptVault(DATA, vaultKey), version: 0 };
    await api.verifyCode(first, '00000000');
    await api.putVault(copy);
    check('first session can reopen offline', (await api.me())?.email === first && (await api.getVault())?.version === 1);
    check('offline storage contains only the email and sealed vault',
      same([...storage.values()].map(s => JSON.parse(s)), [{ email: first, vault: { ...copy, version: 1 } }]));
    await api.verifyLink('test-link');
    check('a different account cannot see the previous cached vault', !!await caught(() => api.getVault()));
    await api.putVault(copy);
    check('link sign-in also supports the first offline reload', (await api.getVault())?.blob === copy.blob);
    await api.logout();
    check('signing out clears the cached copy', storage.size === 0);
  } finally {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  }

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
