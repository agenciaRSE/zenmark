// Builds the public site (site/pages/*.mjs) into dist/ after `vite build`.
// Pages are plain HTML with hashed stylesheets and self-hosted fonts. A page
// may add `scripts` (source strings), written as hashed files under /assets/.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { layout, ORIGIN } from '../site/lib.mjs';
import { ISO_CSS } from '../site/vendor/anatomy/iso-kit.mjs';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'dist');
const assetsDir = path.join(dist, 'assets');
fs.mkdirSync(assetsDir, { recursive: true });

const hashed = (name, buf) => {
  const ext = path.extname(name);
  const file = `${path.basename(name, ext)}-${crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8)}${ext}`;
  fs.writeFileSync(path.join(assetsDir, file), buf);
  return file;
};

// Fonts referenced from site.css by their plain names.
const fonts = {
  'instrument-serif-400.woff2': 'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2',
  'instrument-serif-400-italic.woff2': 'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2',
  'inter-wght.woff2': 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  'jetbrains-mono-wght.woff2': 'node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2'
};
const readSite = file => fs.readFileSync(path.join(root, 'site', file), 'utf8');
let css = readSite('site.css') + readSite('motion.css');
const homeCss = ISO_CSS + readSite('figures/figures.css') + readSite('home.css');
const fontUrls = {};
for (const [name, src] of Object.entries(fonts)) {
  const file = hashed(name, fs.readFileSync(path.join(root, src)));
  fontUrls[name] = `/assets/${file}`;
  css = css.replaceAll(`./${name}`, `/assets/${file}`);
}
const assets = {
  css: `/assets/${hashed('site.css', Buffer.from(css))}`,
  homeCss: `/assets/${hashed('home.css', Buffer.from(homeCss))}`,
  mono: fontUrls['jetbrains-mono-wght.woff2'],
  serif: fontUrls['instrument-serif-400.woff2'],
  inter: fontUrls['inter-wght.woff2']
};

const pagesDir = path.join(root, 'site/pages');
const pages = [];
for (const file of fs.readdirSync(pagesDir).filter(f => f.endsWith('.mjs')).sort()) {
  const page = (await import(pathToFileURL(path.join(pagesDir, file)).href)).default;
  for (const p of Array.isArray(page) ? page : [page]) pages.push(p);
}

const seen = new Set();
for (const page of pages) {
  if (seen.has(page.path)) throw new Error(`Duplicate path ${page.path}`);
  seen.add(page.path);
  if (!page.title || !page.description) throw new Error(`${page.path}: title and description are required`);
  if (/—/.test(page.body + page.title + page.description)) throw new Error(`${page.path}: em dash in copy`);
  const out = page.path === '/' ? 'index.html' : page.path === '/404' ? '404.html' : `${page.path.slice(1)}.html`;
  page.scriptUrls = (page.scripts || []).map(src => `/assets/${hashed('figure.js', Buffer.from(src))}`);
  const target = path.join(dist, out);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, layout(page, assets));
}

const today = new Date().toISOString().slice(0, 10);
const indexable = pages.filter(p => !p.noindex).sort((a, b) => a.path.localeCompare(b.path));
fs.writeFileSync(
  path.join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable
    .map(p => `  <url><loc>${ORIGIN}${p.path === '/' ? '/' : p.path}</loc><lastmod>${p.updated || today}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`
);
fs.writeFileSync(
  path.join(dist, 'robots.txt'),
  // The app routes stay crawlable so search engines can read their noindex header.
  `User-agent: *\nDisallow: /api/\n\nSitemap: ${ORIGIN}/sitemap.xml\n`
);

console.log(`site: ${pages.length} pages, ${indexable.length} in sitemap`);
