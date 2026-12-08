import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { buildCsp } from './shared/security-headers';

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
function cspMetaTag(): Plugin {
  return {
    name: 'zenmark-csp-meta',
    apply: 'build',
    transformIndexHtml(html) {
      const csp = buildCsp()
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

export default defineConfig(() => {
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
      // The API lives in the Worker: run `npm run cf:dev` alongside for /api.
      proxy: { '/api': 'http://127.0.0.1:8787' }
    },
    plugins: [react(), tailwindcss(), cspMetaTag()],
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
