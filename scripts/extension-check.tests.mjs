/**
 * Behavioural tests for the extension's background service worker.
 *
 * The claim being checked is the one the product depends on: the vault
 * passphrase, the raw vault key and the decrypted bookmarks must never reach
 * `chrome.storage.local`, which persists to disk in cleartext. Everything else
 * guards the edges around that: what a locked vault refuses, which senders
 * are trusted, and that only ciphertext goes upstream.
 */

/** Minimal in-memory stand-in for the parts of the chrome API the worker uses. */
function makeChromeMock() {
  const area = () => {
    const data = new Map();
    return {
      _data: data,
      async get(keys) {
        if (keys === null || keys === undefined) return Object.fromEntries(data);
        if (typeof keys === 'string') return data.has(keys) ? { [keys]: data.get(keys) } : {};
        if (Array.isArray(keys)) {
          const out = {};
          for (const k of keys) if (data.has(k)) out[k] = data.get(k);
          return out;
        }
        const out = { ...keys };
        for (const k of Object.keys(keys)) if (data.has(k)) out[k] = data.get(k);
        return out;
      },
      async set(items) { for (const [k, v] of Object.entries(items)) data.set(k, v); },
      async remove(keys) { for (const k of [].concat(keys)) data.delete(k); },
      async clear() { data.clear(); }
    };
  };

  const listeners = { message: [], alarm: [] };

  return {
    listeners,
    runtime: {
      id: 'test-extension-id',
      getURL: path => `chrome-extension://test-extension-id/${path}`,
      onMessage: { addListener: fn => listeners.message.push(fn) }
    },
    storage: { local: area(), session: area(), sync: area() },
    alarms: {
      onAlarm: { addListener: fn => listeners.alarm.push(fn) },
      create() {},
      clear() {}
    },
    bookmarks: {
      async getTree() {
        return [{
          children: [{
            title: 'Bar',
            children: [
              { title: 'Good', url: 'https://good.test/page' },
              // Must be dropped: not an allowed scheme.
              { title: 'Bad', url: 'javascript:alert(1)' },
              { title: '<img src=x onerror=alert(1)>', url: 'https://titled.test/' }
            ]
          }]
        }];
      }
    }
  };
}

export async function run() {
  let passed = 0;
  let failed = 0;
  const check = (name, condition, detail = '') => {
    if (condition) { passed++; console.log('PASS', name); }
    else { failed++; console.log('FAIL', name, detail); }
  };

  const chromeMock = makeChromeMock();
  globalThis.chrome = chromeMock;

  // The worker logs handled errors; several assertions below deliberately
  // trigger them, so quiet the channel rather than drown the results.
  console.error = () => {};

  const bundle = await import(process.env.ZENMARK_BACKGROUND_BUNDLE);
  const server = globalThis.__ZENMARK_SERVER;
  const { createVaultKeys, encryptVault } = bundle;

  const [onMessage] = chromeMock.listeners.message;
  const [onAlarm] = chromeMock.listeners.alarm;
  check('service worker registered a message listener', typeof onMessage === 'function');
  check('service worker registered an alarm listener', typeof onAlarm === 'function');

  const trusted = { id: 'test-extension-id' };
  const send = (message, sender = trusted) => new Promise(resolve => onMessage(message, sender, resolve));

  const EMAIL = 'user@example.test';
  const PASSPHRASE = 'correct horse battery staple';

  // The account's vault already exists, created on the website.
  const created = await createVaultKeys(PASSPHRASE);
  server.vault = { keys: created.keys, blob: await encryptVault({ bookmarks: [], folders: [] }, created.vaultKey), version: 1 };
  const rawVaultKey = Buffer.from(created.vaultKey).toString('base64');

  // --- Sender trust -----------------------------------------------------------
  let reply = await send({ type: 'GET_SESSION' }, { id: 'some-other-extension' });
  check('message from another extension is rejected', /untrusted/i.test(reply?.error ?? ''), JSON.stringify(reply));

  reply = await send({ type: 'GET_SESSION' }, { id: 'test-extension-id', tab: { id: 1 }, url: 'https://evil.example/' });
  check('message from a web page tab is rejected', /untrusted/i.test(reply?.error ?? ''), JSON.stringify(reply));

  reply = await send({ type: 'GET_SESSION' }, { id: 'test-extension-id', tab: { id: 1 }, url: 'chrome-extension://test-extension-id/options/index.html' });
  check('the options page, open in a tab, is trusted', !reply?.error, JSON.stringify(reply));

  // --- Locked vault -----------------------------------------------------------
  reply = await send({ type: 'GET_SESSION' });
  check('signed-out extension reports no email', reply?.email === null && reply?.unlocked === false, JSON.stringify(reply));

  reply = await send({ type: 'SAVE_BOOKMARK', payload: { title: 'x', url: 'https://x.test/', folderId: 'root' } });
  check('locked vault refuses SAVE_BOOKMARK', /locked/i.test(reply?.error ?? ''), JSON.stringify(reply));

  reply = await send({ type: 'IMPORT_BROWSER_BOOKMARKS', payload: { overwrite: true } });
  check('locked vault refuses import', /locked/i.test(reply?.error ?? ''), JSON.stringify(reply));

  await chromeMock.storage.sync.set({ syncEnabled: true });
  await onAlarm({ name: 'auto-sync' });
  check('auto-sync writes nothing while locked', server.calls.every(c => c[0] !== 'putVault'));

  reply = await send({ type: 'NOT_A_REAL_TYPE' });
  check('unknown message type is an error', Boolean(reply?.error), JSON.stringify(reply));

  // --- Sign in, then unlock ---------------------------------------------------
  await send({ type: 'START_SIGNIN', payload: { email: EMAIL } });
  reply = await send({ type: 'VERIFY_CODE', payload: { email: EMAIL, code: '00000000' } });
  check('wrong code surfaces an error', /not right/i.test(reply?.error ?? ''), JSON.stringify(reply));

  reply = await send({ type: 'VERIFY_CODE', payload: { email: EMAIL, code: '12345678' } });
  check('right code signs in', reply?.success === true, JSON.stringify(reply));

  reply = await send({ type: 'GET_SESSION' });
  check('signed in but still locked', reply?.email === EMAIL && reply?.unlocked === false, JSON.stringify(reply));

  reply = await send({ type: 'UNLOCK', payload: { passphrase: 'wrong passphrase' } });
  check('wrong passphrase is refused', /wrong passphrase/i.test(reply?.error ?? ''), JSON.stringify(reply));
  check('nothing unlocked after a wrong passphrase', Object.keys(await chromeMock.storage.session.get(null)).length === 0);

  reply = await send({ type: 'UNLOCK', payload: { passphrase: PASSPHRASE } });
  check('right passphrase unlocks the vault', reply?.success === true, JSON.stringify(reply));

  // --- The core claim ---------------------------------------------------------
  const localDump = JSON.stringify(await chromeMock.storage.local.get(null));
  const sessionDump = JSON.stringify(await chromeMock.storage.session.get(null));
  check('passphrase is stored nowhere', !localDump.includes(PASSPHRASE) && !sessionDump.includes(PASSPHRASE));
  check('vault key is absent from chrome.storage.local', !localDump.includes(rawVaultKey), localDump.slice(0, 300));
  check('vault key is held in chrome.storage.session', sessionDump.includes(rawVaultKey));
  check('account email is absent from chrome.storage.local', !localDump.includes(EMAIL), localDump.slice(0, 300));

  // --- Import sanitisation and dedupe -------------------------------------------
  reply = await send({ type: 'IMPORT_BROWSER_BOOKMARKS', payload: { overwrite: false } });
  check('unlocked import succeeds', reply?.success === true, JSON.stringify(reply)?.slice(0, 200));

  const imported = reply?.vault?.bookmarks ?? [];
  check('javascript: bookmark dropped on import', !imported.some(b => /^javascript:/i.test(b.url)), JSON.stringify(imported));
  check('valid bookmark kept on import', imported.some(b => b.url === 'https://good.test/page'), JSON.stringify(imported));
  check('angle brackets stripped from imported title', !imported.some(b => b.title.includes('<')), JSON.stringify(imported));

  reply = await send({ type: 'IMPORT_BROWSER_BOOKMARKS', payload: { overwrite: false } });
  check('importing again duplicates nothing', reply?.vault?.bookmarks?.length === imported.length && reply?.vault?.folders?.length === 1, JSON.stringify(reply?.vault)?.slice(0, 200));

  const afterImportLocal = JSON.stringify(await chromeMock.storage.local.get(null));
  check('decrypted bookmarks absent from chrome.storage.local', !afterImportLocal.includes('good.test'), afterImportLocal.slice(0, 300));

  // --- What reaches the cloud is ciphertext -----------------------------------
  check('vault is uploaded encrypted', !JSON.stringify(server.vault).includes('good.test'), JSON.stringify(server.vault).slice(0, 200));
  check('server version advanced with each save', server.vault.version === 3, String(server.vault.version));

  // --- Lock and logout ----------------------------------------------------------
  await send({ type: 'LOCK' });
  reply = await send({ type: 'GET_SESSION' });
  check('lock keeps the sign-in but drops the key', reply?.email === EMAIL && reply?.unlocked === false, JSON.stringify(reply));
  check('lock clears session storage', !JSON.stringify(await chromeMock.storage.session.get(null)).includes(rawVaultKey));

  await send({ type: 'UNLOCK', payload: { passphrase: PASSPHRASE } });
  await send({ type: 'LOGOUT' });
  check('logout clears session storage', Object.keys(await chromeMock.storage.session.get(null)).length === 0);
  check('logout drops the API token', !JSON.stringify(await chromeMock.storage.local.get(null)).includes('session-token'));

  reply = await send({ type: 'GET_SESSION' });
  check('signed out after logout', reply?.email === null && reply?.unlocked === false, JSON.stringify(reply));

  console.log(`\n${passed} passed, ${failed} failed`);
  return failed;
}
