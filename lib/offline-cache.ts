import { ApiError, type Api, type StoredVault } from './api';

/**
 * Keeps the last vault this device saw in localStorage, so the app opens and
 * unlocks offline. Only what the server already stores is kept: the wrapped
 * keys and the encrypted blob, plus the account email. Nothing readable.
 *
 * Signing out or deleting the account wipes it. Locking does not.
 */

const KEY = 'zm_offline_v1';

interface Cached {
  email: string;
  vault: StoredVault | null;
}

function read(): Cached | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Cached) : null;
  } catch {
    return null;
  }
}

function write(value: Cached) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Storage full or disabled: the app still works online.
  }
}

export function clearOfflineCache() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

const isNetworkError = (err: unknown) => err instanceof ApiError && err.status === 0;

export function withOfflineCache(api: Api): Api & { offline: () => boolean } {
  let offline = false;

  // A fresh sign-in does not pass through me() again until the next reload.
  // Associate the encrypted copy with the verified email on both entry paths.
  function remember<T extends { email: string }>(account: T): T {
    offline = false;
    if (read()?.email !== account.email) write({ email: account.email, vault: null });
    return account;
  }

  return {
    ...api,

    offline: () => offline,
    verifyCode: (...args) => api.verifyCode(...args).then(remember),
    verifyLink: token => api.verifyLink(token).then(remember),

    async me() {
      try {
        const me = await api.me();
        offline = false;
        if (!me) {
          clearOfflineCache();
          return null;
        }
        return remember(me);
      } catch (err) {
        const cached = read();
        if (isNetworkError(err) && cached) {
          offline = true;
          return { email: cached.email };
        }
        throw err;
      }
    },

    async getVault() {
      try {
        const vault = await api.getVault();
        offline = false;
        const cached = read();
        if (cached) write({ ...cached, vault });
        return vault;
      } catch (err) {
        const cached = read();
        if (isNetworkError(err) && cached?.vault) {
          offline = true;
          return cached.vault;
        }
        throw err;
      }
    },

    async putVault(vault: StoredVault) {
      const res = await api.putVault(vault);
      offline = false;
      const cached = read();
      if (cached) write({ ...cached, vault: { ...vault, version: res.version } });
      return res;
    },

    async logout() {
      clearOfflineCache();
      return api.logout();
    },

    async deleteAccount(email: string) {
      const res = await api.deleteAccount(email);
      clearOfflineCache();
      return res;
    }
  };
}
