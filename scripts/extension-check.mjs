/**
 * Runner for the extension background service-worker tests.
 *
 * `npm run test:extension`
 *
 * The service worker is bundled with esbuild — with the Supabase-backed
 * CloudAPI swapped for an in-memory stub — and then exercised against a mock
 * `chrome` API. This checks the security-relevant behaviour (where secrets are
 * stored, what a locked vault refuses, which senders are trusted) without
 * needing a browser.
 */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = await mkdtemp(path.join(tmpdir(), 'zenmark-ext-'));

/** Replaces the Supabase client with a stub so no network call is attempted. */
const stubCloudApi = {
  name: 'stub-cloud-api',
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: /(^|\/)lib\/api$/ }, () => ({
      path: 'cloud-api-stub',
      namespace: 'stub'
    }));
    pluginBuild.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
      contents: `
        export const CloudAPI = {
          calls: [],
          _vault: null,
          async login(email, password) {
            CloudAPI.calls.push(['login', email]);
            if (password === 'wrong') throw new Error('Invalid login credentials');
            return { email, name: 'Test', accountType: 'personal' };
          },
          async register() { CloudAPI.calls.push(['register']); return {}; },
          async signOut() { CloudAPI.calls.push(['signOut']); },
          async saveVault(blob) { CloudAPI.calls.push(['saveVault']); CloudAPI._vault = blob; return true; },
          async fetchVault() { CloudAPI.calls.push(['fetchVault']); return CloudAPI._vault; },
        };
        // Exposed so the test can inspect what the worker sent upstream.
        globalThis.__ZENMARK_CLOUD_API = CloudAPI;
      `,
      loader: 'js'
    }));
  }
};

try {
  const bundle = path.join(dir, 'background.mjs');

  await build({
    entryPoints: [path.resolve('extension/src/background/background.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile: bundle,
    plugins: [stubCloudApi]
  });

  await writeFile(path.join(dir, 'package.json'), '{"type":"module"}');

  process.env.ZENMARK_BACKGROUND_BUNDLE = pathToFileURL(bundle).href;
  const { run } = await import('./extension-check.tests.mjs');
  const failures = await run();

  process.exitCode = failures === 0 ? 0 : 1;
} finally {
  await rm(dir, { recursive: true, force: true });
}
