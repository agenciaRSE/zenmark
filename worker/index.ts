/**
 * ZenMark on Cloudflare Workers.
 *
 * The Worker sits in front of the static assets so every response carries the
 * security headers defined in shared/security-headers.ts. Vercel served the
 * bundle with no headers at all beyond its defaults, and a <meta> CSP cannot
 * express `frame-ancestors` or HSTS — hence the Worker rather than a plain
 * static deployment.
 *
 * There is no backend here on purpose: vaults are encrypted in the browser and
 * stored in Supabase, so this Worker never handles plaintext or credentials.
 */

import { buildSecurityHeaders } from '../shared/security-headers';

export interface Env {
  /** Static assets binding, configured in wrangler.jsonc. */
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** Supabase project origin, used to build the CSP `connect-src`. */
  SUPABASE_URL: string;
}

/** Header set is identical for every request; build it once per isolate. */
let cachedHeaders: { key: string; value: Record<string, string> } | null = null;

function securityHeadersFor(supabaseUrl: string): Record<string, string> {
  if (!cachedHeaders || cachedHeaders.key !== supabaseUrl) {
    cachedHeaders = { key: supabaseUrl, value: buildSecurityHeaders({ supabaseUrl }) };
  }
  return cachedHeaders.value;
}

/**
 * Vite emits content-hashed filenames under /assets/, so those can be cached
 * forever. Everything else — chiefly index.html, which is what pins the
 * current bundle — must be revalidated so a deploy takes effect immediately.
 */
function cacheControlFor(pathname: string): string {
  return pathname.startsWith('/assets/')
    ? 'public, max-age=31536000, immutable'
    : 'public, max-age=0, must-revalidate';
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!env.SUPABASE_URL) {
      return new Response('Server misconfigured: SUPABASE_URL is not set', { status: 500 });
    }

    // A static site has nothing to accept. Rejecting the rest keeps the
    // surface honest instead of letting the assets handler answer them.
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { Allow: 'GET, HEAD' }
      });
    }

    const url = new URL(request.url);
    const assetResponse = await env.ASSETS.fetch(request);

    const headers = new Headers(assetResponse.headers);
    for (const [name, value] of Object.entries(securityHeadersFor(env.SUPABASE_URL))) {
      headers.set(name, value);
    }
    headers.set('Cache-Control', cacheControlFor(url.pathname));

    // Cloudflare adds this on its own edge responses; drop it so the version
    // of the stack is not advertised.
    headers.delete('Server');

    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers
    });
  }
};
