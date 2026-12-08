import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Build for the browser extension.
 *
 * This exists because Manifest V3 forbids remote code, and the previous
 * extension loaded React, Tailwind and the Supabase client straight from
 * cdn.tailwindcss.com and esm.sh at runtime. Everything is now bundled from
 * the same sources as the web app.
 *
 * Output layout (extension/dist), matching extension/public/manifest.json:
 *   background.js          service worker, unhashed so the manifest can name it
 *   popup/index.html       action popup
 *   options/index.html     options page
 *   assets/*               hashed chunks, styles and fonts
 *   icons/*                copied from extension/public
 */
export default defineConfig(() => {
  return {
    root: path.resolve(__dirname, 'extension/src'),
    // Relative asset URLs: extension pages are not served from a site root.
    base: './',
    publicDir: path.resolve(__dirname, 'extension/public'),
    envDir: __dirname,
    plugins: [react(), tailwindcss()],
    build: {
      outDir: path.resolve(__dirname, 'extension/dist'),
      emptyOutDir: true,
      sourcemap: false,
      target: 'esnext',
      // Chrome loads extension pages from disk; preload hints add nothing and
      // only complicate the CSP.
      modulePreload: false,
      rollupOptions: {
        input: {
          popup: path.resolve(__dirname, 'extension/src/popup/index.html'),
          options: path.resolve(__dirname, 'extension/src/options/index.html'),
          background: path.resolve(__dirname, 'extension/src/background/background.ts')
        },
        output: {
          entryFileNames: chunk =>
            chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]'
        }
      }
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.')
      }
    }
  };
});
