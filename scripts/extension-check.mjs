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

/**
 * Replaces the background's `createApi` with an in-memory server, so no
 * network call is attempted. Only the background's own import is swapped
 * (`../../../lib/api`); lib/vault-session keeps the real module for ApiError.
 */
const stubCloudApi = {
  name: 'stub-cloud-api',
  setup(pluginBuild) {
    pluginBuild.onResolve({ filter: /\/lib\/api$/ }, args =>
      args.importer.includes('background') ? { path: 'cloud-api-stub', namespace: 'stub' } : undefined
    );
    pluginBuild.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
      contents: `
        const server = { calls: [], token: 'session-token', code: '12345678', email: null, vault: null };
        // Exposed so the test can seed the vault and inspect what was sent upstream.
        globalThis.__ZENMARK_SERVER = server;
        export function createApi({ getToken }) {
          const authed = async () => {
            if ((await getToken()) !== server.token || !server.email) throw new Error('Not signed in');
          };
          return {
            async startSignIn(email) { server.calls.push(['start', email]); server.email = email; return { ok: true }; },
            async verifyCode(email, code) {
              server.calls.push(['verify', email]);
              if (code !== server.code) throw new Error('That code is not right.');
              return { email, token: server.token };
            },
            async me() { try { await authed(); return { email: server.email }; } catch { return null; } },
            async logout() { server.calls.push(['logout']); },
            async getVault() { await authed(); return server.vault; },
            async putVault(vault) {
              await authed();
              server.calls.push(['putVault']);
              server.vault = { ...vault, version: vault.version + 1 };
              return { version: server.vault.version };
            }
          };
        }
      `,
      loader: 'js'
    }));
  }
};

try {
  const bundle = path.join(dir, 'background.mjs');
  const entry = path.join(dir, 'entry.ts');

  // The worker itself, plus the crypto the test needs to seed a vault the
  // way the website would have created it.
  await writeFile(
    entry,
    `import ${JSON.stringify(path.resolve('extension/src/background/background.ts'))};\n` +
      `export { createVaultKeys, encryptVault } from ${JSON.stringify(path.resolve('lib/security.ts'))};\n`
  );

  await build({
    entryPoints: [entry],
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
