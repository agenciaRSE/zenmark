/**
 * Runner for the lib/security.ts regression tests.
 *
 * `npm run test:security`
 *
 * lib/security.ts is TypeScript, so it is bundled with esbuild into a temp file
 * first; the assertions themselves live in security-check.tests.mjs and import
 * whatever path this runner hands them.
 */
import { build } from 'esbuild';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = await mkdtemp(path.join(tmpdir(), 'zenmark-sec-'));

try {
  const entry = path.join(dir, 'entry.ts');
  const bundle = path.join(dir, 'security.mjs');

  await writeFile(
    entry,
    ['lib/security.ts', 'lib/vault-sync.ts', 'lib/vault-saves.ts', 'lib/offline-cache.ts', 'lib/api.ts']
      .map(file => `export * from ${JSON.stringify(path.resolve(file))};\n`)
      .join('')
  );
  await build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile: bundle
  });

  process.env.ZENMARK_SECURITY_BUNDLE = pathToFileURL(bundle).href;
  const { run } = await import('./security-check.tests.mjs');
  const failures = await run();

  process.exitCode = failures === 0 ? 0 : 1;
} finally {
  await rm(dir, { recursive: true, force: true });
}
