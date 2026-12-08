/**
 * ZenMark on Cloudflare Workers.
 *
 * /api/* is the backend (worker/api.ts: magic-link sign-in and encrypted vault
 * storage on D1). Everything else is the static SPA from ./dist, served with
 * the security headers from shared/security-headers.ts. A <meta> CSP cannot
 * express `frame-ancestors` or HSTS, hence headers set here.
 */

import { buildSecurityHeaders } from '../shared/security-headers';
import { handleApi, type ApiEnv } from './api';

export interface Env extends ApiEnv {
  /** Static assets binding, configured in wrangler.jsonc. */
  ASSETS: Fetcher;
}

const securityHeaders = buildSecurityHeaders();

/** Routes served by the React app (app.html). /signin is in every sign-in email. */
const APP_ROUTE = /^\/(app(\/.*)?|signin|share)$/;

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

function withSecurityHeaders(response: Response, cacheControl?: string): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
  if (cacheControl) headers.set('Cache-Control', cacheControl);
  // Do not advertise the stack.
  headers.delete('Server');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // One canonical host: sign-in links and cookies are minted for APP_ORIGIN.
    if (url.hostname === 'www.zenmark.one') {
      url.hostname = 'zenmark.one';
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname.startsWith('/api/')) {
      return withSecurityHeaders(await handleApi(request, env, url.pathname));
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    // The app shell answers its own routes; everything else is the static site.
    if (APP_ROUTE.test(url.pathname)) {
      const shell = await env.ASSETS.fetch(new Request(new URL('/app', url), request));
      return withSecurityHeaders(shell, cacheControlFor('/app'));
    }

    return withSecurityHeaders(await env.ASSETS.fetch(request), cacheControlFor(url.pathname));
  }
} satisfies ExportedHandler<Env>;
