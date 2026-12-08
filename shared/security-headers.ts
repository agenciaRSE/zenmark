/**
 * Single source of truth for the app's Content-Security-Policy and the rest of
 * the security response headers.
 *
 * It is imported by both the Cloudflare Worker (which sets the real headers on
 * every response) and the Vite build (which stamps an equivalent <meta> CSP
 * into the production HTML, so `vite preview` and any other static host that
 * may serve the bundle are covered too).
 */

export interface SecurityHeaderOptions {
  /** Origin of the Supabase project, e.g. https://xxxx.supabase.co */
  supabaseUrl: string;
}

const toOrigin = (value: string): string => {
  try {
    return new URL(value).origin;
  } catch {
    throw new Error(`Not a valid absolute URL: ${value}`);
  }
};

/**
 * Builds the CSP.
 *
 * Everything the page needs is served from its own origin: React, Supabase's
 * client, Tailwind's compiled stylesheet and the Inter font are all bundled.
 * That is what lets `script-src` stay at plain 'self' with no 'unsafe-inline'
 * and no 'unsafe-eval'.
 */
export function buildCsp({ supabaseUrl }: SecurityHeaderOptions): string {
  const supabaseOrigin = toOrigin(supabaseUrl);
  const supabaseWs = `wss://${new URL(supabaseOrigin).host}`;

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'base-uri': ["'self'"],
    'object-src': ["'none'"],
    'frame-ancestors': ["'none'"],
    'form-action': ["'self'"],
    'script-src': ["'self'"],
    'style-src': ["'self'"],
    // React writes inline `style` attributes (e.g. computed indentation).
    // Attribute styles cannot execute script, so this is scoped to -attr only
    // and never widens `style-src` itself.
    'style-src-attr': ["'unsafe-inline'"],
    // data: covers the inline SVG favicon and any asset Vite inlines.
    'img-src': ["'self'", 'data:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'", supabaseOrigin, supabaseWs],
    'manifest-src': ["'self'"],
    'worker-src': ["'self'"],
    'frame-src': ["'none'"]
  };

  const serialized = Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');

  return `${serialized}; upgrade-insecure-requests`;
}

/**
 * Headers applied to every HTML/document response.
 */
export function buildSecurityHeaders(options: SecurityHeaderOptions): Record<string, string> {
  return {
    'Content-Security-Policy': buildCsp(options),

    // Two years, subdomains included, preload-eligible.
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',

    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',

    // The app needs none of these; deny them so a compromised dependency
    // cannot silently ask for them.
    'Permissions-Policy': [
      'accelerometer=()',
      'autoplay=()',
      'camera=()',
      'display-capture=()',
      'encrypted-media=()',
      'fullscreen=(self)',
      'geolocation=()',
      'gyroscope=()',
      'magnetometer=()',
      'microphone=()',
      'midi=()',
      'payment=()',
      'usb=()',
      'xr-spatial-tracking=()',
      'interest-cohort=()'
    ].join(', '),

    // Process isolation: keeps the vault out of reach of cross-origin openers
    // and stops other origins from reading this response as a subresource.
    // COEP is deliberately not set — the app needs no cross-origin isolation
    // and require-corp only adds ways for the page to break.
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin'
  };
}
