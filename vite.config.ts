import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { buildCsp } from './shared/security-headers';
import { DEFAULT_SUPABASE_URL } from './shared/app-config';

/**
 * Stamps the production CSP into index.html as a <meta> tag.
 *
 * The Cloudflare Worker sets the authoritative header; this is a fallback so
 * the built bundle is still protected under `vite preview` or any other static
 * host. It is production-only because Vite's dev server needs inline scripts
 * and eval for HMR.
 *
 * `frame-ancestors` is intentionally dropped here: it is ignored in <meta> and
 * is covered by the Worker's header plus X-Frame-Options.
 */
function cspMetaTag(supabaseUrl: string): Plugin {
  return {
    name: 'zenmark-csp-meta',
    apply: 'build',
    transformIndexHtml(html) {
      const csp = buildCsp({ supabaseUrl })
        .split('; ')
        .filter(directive => !directive.startsWith('frame-ancestors'))
        .join('; ');

      return {
        html,
        tags: [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: csp },
            injectTo: 'head-prepend'
          }
        ]
      };
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');

  // Falls back to the shared default so the bundle builds anywhere without
  // configuration. The CSP below is derived from the same value, so the
  // allowlist can never drift from the endpoint the client actually calls.
  const supabaseUrl = env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL;

  return {
    server: {
      port: 3000,
      host: '0.0.0.0'
    },
    plugins: [react(), tailwindcss(), cspMetaTag(supabaseUrl)],
    build: {
      outDir: 'dist',
      sourcemap: false
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.')
      }
    }
  };
});
