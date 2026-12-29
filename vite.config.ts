import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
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

/**
 * Emits /sw.js from pwa/sw.js with the list of built files to precache, so
 * the app opens offline. The version is a hash of that list: a new build
 * installs a new worker and drops the old cache.
 */
function serviceWorker(): Plugin {
  return {
    name: 'zenmark-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter(f => f.startsWith('assets/')).map(f => `/${f}`).sort();
      const precache = [
        ...files, '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon.svg',
        '/logo.svg', '/icons/mark.svg', '/vault.webp',
      ];
      const version = crypto.createHash('sha256').update(precache.join(',')).digest('hex').slice(0, 12);
      const source = fs.readFileSync(path.resolve(__dirname, 'pwa/sw.js'), 'utf8')
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify(precache));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    }
  };
}

/** Dev server: serve the app for the same routes the Worker sends to it. */
function appRoutesInDev(): Plugin {
  return {
    name: 'zenmark-app-routes',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && /^\/(app|signin|share)(\/|\?|$)/.test(req.url)) req.url = '/app.html';
        next();
      });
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
    plugins: [react(), tailwindcss(), cspMetaTag(), serviceWorker(), appRoutesInDev()],
    build: {
      outDir: 'dist',
      sourcemap: false,
      // The app lives at /app; dist/index.html is the public site (scripts/build-site.mjs).
      rollupOptions: { input: path.resolve(__dirname, 'app.html') }
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.')
      }
    }
  };
});
