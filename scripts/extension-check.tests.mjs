/**
 * Behavioural tests for the extension's background service worker.
 *
 * The claim being checked is the one the product depends on: the master
 * passphrase and the decrypted vault must never reach `chrome.storage.local`,
 * which persists to disk in cleartext. Everything else here guards the edges
 * around that — what a locked vault refuses, and which senders are trusted.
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
        // Object form: keys are defaults.
        const out = { ...keys };
        for (const k of Object.keys(keys)) if (data.has(k)) out[k] = data.get(k);
        return out;
      },
      async set(items) { for (const [k, v] of Object.entries(items)) data.set(k, v); },
      async remove(key) { data.delete(key); },
      async clear() { data.clear(); }
    };
  };

  const listeners = { message: [], alarm: [] };

  return {
    listeners,
    runtime: {
      id: 'test-extension-id',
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
  const realError = console.error;
  console.error = () => {};

  await import(process.env.ZENMARK_BACKGROUND_BUNDLE);
  const CloudAPI = globalThis.__ZENMARK_CLOUD_API;

  const [onMessage] = chromeMock.listeners.message;
  const [onAlarm] = chromeMock.listeners.alarm;
  check('service worker registered a message listener', typeof onMessage === 'function');
  check('service worker registered an alarm listener', typeof onAlarm === 'function');

  const trusted = { id: 'test-extension-id' };
  const send = (message, sender = trusted) =>
    new Promise(resolve => onMessage(message, sender, resolve));

  const PASSPHRASE = 'correct horse battery staple';

  // --- Sender trust -----------------------------------------------------------
  let reply = await send({ type: 'GET_SESSION' }, { id: 'some-other-extension' });
  check('message from another extension is rejected', /untrusted/i.test(reply?.error ?? ''), JSON.stringify(reply));

  reply = await send({ type: 'GET_SESSION' }, { id: 'test-extension-id', tab: { id: 1 } });
  check('message from a tab is rejected', /untrusted/i.test(reply?.error ?? ''), JSON.stringify(reply));

  // --- Locked vault -----------------------------------------------------------
  reply = await send({ type: 'GET_SESSION' });
  check('locked vault reports no user', reply?.user === null, JSON.stringify(reply));

  reply = await send({ type: 'SAVE_BOOKMARK', payload: { title: 'x', url: 'https://x.test/', folderId: 'root' } });
  check('locked vault refuses SAVE_BOOKMARK', /locked/i.test(reply?.error ?? ''), JSON.stringify(reply));

  reply = await send({ type: 'IMPORT_CHROME_BOOKMARKS', payload: { overwrite: true } });
  check('locked vault refuses import', /locked/i.test(reply?.error ?? ''), JSON.stringify(reply));

  await onAlarm({ name: 'auto-sync' });
  check('auto-sync writes nothing while locked', CloudAPI.calls.every(c => c[0] !== 'saveVault'));

  reply = await send({ type: 'NOT_A_REAL_TYPE' });
  check('unknown message type is an error', Boolean(reply?.error), JSON.stringify(reply));

  // --- Unlocking --------------------------------------------------------------
  reply = await send({ type: 'LOGIN', payload: { email: 'user@example.test', password: 'wrong' } });
  check('bad credentials surface an error', /invalid login/i.test(reply?.error ?? ''), JSON.stringify(reply));

  reply = await send({ type: 'LOGIN', payload: { email: 'user@example.test', password: PASSPHRASE } });
  check('good credentials unlock the vault', reply?.success === true, JSON.stringify(reply));

  // --- The core claim ---------------------------------------------------------
  const localDump = JSON.stringify(await chromeMock.storage.local.get(null));
  const sessionDump = JSON.stringify(await chromeMock.storage.session.get(null));

  check('passphrase is absent from chrome.storage.local', !localDump.includes(PASSPHRASE), localDump.slice(0, 300));
  check('passphrase is held in chrome.storage.session', sessionDump.includes(PASSPHRASE));
  check('account email is absent from chrome.storage.local', !localDump.includes('user@example.test'), localDump.slice(0, 300));

  // --- Import sanitisation ----------------------------------------------------
  reply = await send({ type: 'IMPORT_CHROME_BOOKMARKS', payload: { overwrite: true } });
  check('unlocked import succeeds', reply?.success === true, JSON.stringify(reply)?.slice(0, 200));

  const imported = reply?.vault?.bookmarks ?? [];
  check('javascript: bookmark dropped on import', !imported.some(b => /^javascript:/i.test(b.url)), JSON.stringify(imported));
  check('valid bookmark kept on import', imported.some(b => b.url === 'https://good.test/page'), JSON.stringify(imported));
  check('angle brackets stripped from imported title', !imported.some(b => b.title.includes('<')), JSON.stringify(imported));

  const afterImportLocal = JSON.stringify(await chromeMock.storage.local.get(null));
  check('decrypted bookmarks absent from chrome.storage.local', !afterImportLocal.includes('good.test'), afterImportLocal.slice(0, 300));

  // --- What reaches the cloud is ciphertext -----------------------------------
  const stored = CloudAPI._vault;
  check('vault is uploaded encrypted', typeof stored === 'string' && !stored.includes('good.test'), String(stored).slice(0, 200));
  const parsedBlob = JSON.parse(stored);
  check('uploaded vault uses current KDF parameters', parsedBlob.v === 2 && parsedBlob.it === 600000, stored.slice(0, 120));

  // --- Logout clears everything ----------------------------------------------
  await send({ type: 'LOGOUT' });
  const afterLogout = JSON.stringify(await chromeMock.storage.session.get(null));
  check('logout clears session storage', !afterLogout.includes(PASSPHRASE), afterLogout.slice(0, 200));

  reply = await send({ type: 'GET_SESSION' });
  check('vault is locked again after logout', reply?.user === null, JSON.stringify(reply));

  console.log(`\n${passed} passed, ${failed} failed`);
  return failed;
}
