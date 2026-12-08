import type { VaultKeys } from './security';

/**
 * Client for the ZenMark Worker API (worker/api.ts). Shared by the web app,
 * which authenticates with an HttpOnly cookie, and the extension, which sends
 * a bearer token.
 */

export class ApiError extends Error {
  constructor(public status: number, message: string, public body: Record<string, any> = {}) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface StoredVault {
  keys: VaultKeys;
  blob: string;
  version: number;
}

interface ApiOptions {
  /** API origin. Empty for same-origin (the web app). */
  base?: string;
  /** Bearer token source for clients that cannot use the cookie. */
  getToken?: () => Promise<string | null>;
}

export function createApi({ base = '', getToken }: ApiOptions = {}) {
  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const token = await getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;

    let res: Response;
    try {
      res = await fetch(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: base ? 'omit' : 'same-origin'
      });
    } catch {
      throw new ApiError(0, 'You are offline or ZenMark is unreachable.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`, data);
    return data as T;
  }

  return {
    startSignIn: (email: string) => call<{ ok: true }>('POST', '/api/auth/start', { email }),

    verifyLink: (token: string) => call<{ email: string }>('POST', '/api/auth/verify', { token }),

    verifyCode: (email: string, code: string, client: 'web' | 'extension' = 'web') =>
      call<{ email: string; token?: string }>('POST', '/api/auth/verify', { email, code, client }),

    logout: () => call<{ ok: true }>('POST', '/api/auth/logout'),

    /** The signed-in email, or null when there is no valid session. */
    async me(): Promise<{ email: string } | null> {
      try {
        return await call<{ email: string }>('GET', '/api/me');
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },

    /** The stored vault, or null when this account has none yet. Throws on any other failure. */
    async getVault(): Promise<StoredVault | null> {
      try {
        return await call<StoredVault>('GET', '/api/vault');
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      }
    },

    /**
     * Saves the vault if the server copy is still at `version`.
     * Throws ApiError 409 (with `body.version`) when another device saved first.
     */
    putVault: (vault: StoredVault) => call<{ version: number }>('PUT', '/api/vault', vault),

    deleteAccount: (email: string) => call<{ ok: true }>('DELETE', '/api/account', { email })
  };
}

export type Api = ReturnType<typeof createApi>;
