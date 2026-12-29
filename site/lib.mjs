// Shared layout and building blocks for the static pages in site/pages.
import { readFileSync } from 'node:fs';
import {
  ArrowRight, ArrowRightLeft, ArrowUpRight, ChevronDown, Compass, FileDown, Files, Folder, History,
  Laptop, LockKeyhole, Menu, MonitorUp, PanelsTopLeft, ShieldCheck, X
} from 'lucide-react';
import { brandIcon, icon } from './icons.mjs';

export const ORIGIN = 'https://zenmark.one';
export const APP = '/app';
export const GITHUB_ATTRS = 'href="https://github.com/agenciaRSE/zenmark" target="_blank" rel="noopener noreferrer" aria-label="ZenMark on GitHub (opens in a new tab)"';

const LOGO = '<img class="wordmark" src="/logo.svg" alt="ZenMark" width="374" height="80">';

export const esc = s =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const NAV = [
  ['/#how-it-works', 'How it works'],
  ['/security', 'Security'],
  ['/apps', 'Apps'],
  ['/guides', 'Guides'],
  ['/#faq', 'FAQ']
];

export const GUIDES = [
  ['/guides/sync-bookmarks-across-browsers', 'Sync bookmarks across browsers', 'Every way to keep one set of bookmarks in Chrome, Firefox, Safari, Edge and Brave, and where each one breaks.'],
  ['/guides/export-bookmarks', 'Export bookmarks from any browser', 'Step by step for Chrome, Edge, Brave, Firefox and Safari, plus what to do on a phone.'],
  ['/guides/transfer-bookmarks-to-new-computer', 'Move bookmarks to a new computer', 'Three ways to carry bookmarks to a new machine, and the folders where browsers keep them.'],
  ['/guides/backup-bookmarks', 'Back up and restore bookmarks', 'The backups your browser already makes, how to restore them, and a routine that takes two minutes a month.']
];

export const APPS = [
  ['/apps/android', 'Android', 'Install ZenMark on the home screen and share links to it from any app.'],
  ['/apps/iphone', 'iPhone and iPad', 'Add ZenMark to the home screen from Safari. It opens offline.'],
  ['/apps/browser-extension', 'Chrome, Brave and Edge', 'The extension imports every bookmark in one go and saves the page you are on.'],
  ['/apps/firefox', 'Firefox', 'Bring Firefox bookmarks in with one HTML file and keep them next to everything else.'],
  ['/apps/safari', 'Safari', 'Export from Safari on the Mac and open the same library on your iPhone.']
];

export function link(href, text) {
  return `<a href="${href}">${text}</a>`;
}

export function cta(label = 'Create your vault', href = APP, kind = 'primary') {
  const arrow = kind === 'primary' ? `<span class="arrow">${icon(ArrowRight, 18)}</span>` : '';
  return `<a class="btn btn-${kind} t-press" href="${href}">${label}${arrow}</a>`;
}

export function crumbs(items) {
  return `<nav class="crumbs" aria-label="Breadcrumb"><ol>${items
    .map(([href, name], i) =>
      i === items.length - 1 ? `<li aria-current="page">${esc(name)}</li>` : `<li><a href="${href}">${esc(name)}</a></li>`
    )
    .join('')}</ol></nav>`;
}

export function breadcrumbSchema(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([href, name], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: ORIGIN + (href === '/' ? '/' : href)
    }))
  };
}

/** FAQ block plus its FAQPage schema. `items` = [question, answerHtml][] */
export function faq(items) {
  const html = `<div class="faq">${items
    .map(([q, a]) => `<details><summary>${esc(q)}</summary><div class="answer">${a}</div></details>`)
    .join('')}</div>`;
  const schema = {
    '@type': 'FAQPage',
    mainEntity: items.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() }
    }))
  };
  return { html, schema };
}

const symbols = {
  '/apps/android': size => brandIcon('android', size),
  '/apps/iphone': size => brandIcon('apple', size),
  '/apps/browser-extension': size => brandIcon('chrome', size),
  '/apps/firefox': size => brandIcon('firefox', size),
  '/apps/safari': size => icon(Compass, size),
  '/guides/sync-bookmarks-across-browsers': size => icon(ArrowRightLeft, size),
  '/guides/export-bookmarks': size => icon(FileDown, size),
  '/guides/transfer-bookmarks-to-new-computer': size => icon(MonitorUp, size),
  '/guides/backup-bookmarks': size => icon(History, size)
};

export const more = label => `<span class="more">${label} ${icon(ArrowRight, 16)}</span>`;
export const pageSymbol = (path, size = 26) => symbols[path](size);

export function cards(list, action = 'Read') {
  const platform = list[0][0].startsWith('/apps/');
  return `<div class="guides${platform ? ' app-cards' : ''}">${list.map(([href, title, text]) => `
  <a class="guide" href="${href}">
    ${pageSymbol(href, platform ? 28 : 24)}
    <div><h3>${esc(title)}</h3><p>${esc(text)}</p>${more(action)}</div>
  </a>`).join('')}</div>`;
}

const art = { '/apps': 'devices', '/guides': 'guides', '/security': 'security' };
const guideSources = {
  '/guides/sync-bookmarks-across-browsers': PanelsTopLeft,
  '/guides/export-bookmarks': Folder,
  '/guides/transfer-bookmarks-to-new-computer': Laptop,
  '/guides/backup-bookmarks': Files
};

function illustration(path) {
  if (art[path]) {
    return `<div class="page-art" aria-hidden="true"><img src="/${art[path]}.webp" width="1536" height="1024" fetchpriority="high" alt=""></div>`;
  }
  if (!symbols[path]) return '';
  const source = guideSources[path];
  return `<div class="diagram" aria-hidden="true">
    <span class="chip">${source ? icon(source, 38) : pageSymbol(path, 40)}</span>
    <span class="connection">${icon(source ? ArrowRight : LockKeyhole, 17)}</span>
    <span class="chip">${source ? pageSymbol(path, 40) : '<img src="/icons/mark.svg" width="36" height="45" alt="">'}</span>
  </div>`;
}

export function intro(trail, heading, lead, detail = '') {
  const path = trail.at(-1)[0];
  const type = art[path] ? 'overview' : symbols[path] ? 'topic' : 'legal';
  return `<section class="page-hero ${type}">
    <div class="wrap">
      <div class="page-intro">
        ${crumbs(trail)}
        <h1>${heading}</h1>
        ${lead ? `<p class="lead">${lead}</p>` : ''}
        ${detail}
      </div>
      ${illustration(path)}
    </div>
  </section>`;
}

// These are static, authored tables. Retain the real column headers for assistive
// technology and repeat them beside each value in the narrow stacked layout.
function responsiveTables(html) {
  return html.replace(/<table>([\s\S]*?)<\/table>/g, (_, content) => {
    const headers = [...content.matchAll(/<th>(.*?)<\/th>/g)].map(([, heading]) => heading);
    if (!headers.length) return `<table class="properties">${content.replace(/<tr><td>(.*?)<\/td>/g, '<tr><th scope="row">$1</th>')}</table>`;
    const columns = content.replaceAll('<th>', '<th scope="col">');
    const rows = columns.replace(/<tr><td>(.*?)<\/tr>/g, (_, cells) => {
      let i = 0;
      const row = ('<td>' + cells).replace(/<td>/g, () => {
        const name = headers[i++];
        return i === 1 ? '<td>' : `<td><span class="cell-label" aria-hidden="true">${name}</span>`;
      });
      if (i !== headers.length) throw new Error('Unexpected column count in public table');
      return `<tr>${row}</tr>`;
    });
    return `<table class="comparison-table">${rows}</table>`;
  });
}

export function related(title, list, action) {
  return `<section class="related"><div class="wrap">
    <h2>${title}</h2>${cards(list, action)}
  </div></section>`;
}

export const articleScript = readFileSync(new URL('./article.js', import.meta.url), 'utf8');

/** Table of contents from the article's h2 ids. */
export function toc(body, ctaText) {
  const items = [...body.matchAll(/<h2 id="([^"]+)">(.*?)<\/h2>/g)];
  const links = items.map(([, id, text]) => `<li><a href="#${id}">${text.replace(/<[^>]+>/g, '')}</a></li>`);
  return `<aside class="toc" aria-label="On this page">
    <details open><summary>On this page ${icon(ChevronDown, 16)}</summary><ol>${links.join('')}</ol></details>
    ${ctaText ? `<div class="toc-cta">
      ${icon(ShieldCheck, 20)}
      <strong>${ctaText}</strong>
      <span>Free, encrypted on your device, no extension needed on the phone.</span>
      ${cta('Create your vault')}
    </div>` : ''}
  </aside>`;
}

export function ctaBand(title = 'One library. <em>Every browser.</em>', text = 'Free, end-to-end encrypted, and ready in about two minutes. You only need an email address.') {
  return `<section class="section cta-band"><div class="wrap"><h2>${title}</h2><p>${text}</p><div class="hero-actions">${cta()}${cta('See the apps', '/apps', 'ghost')}</div></div></section>`;
}

function header(path) {
  const navLinks = NAV.map(([href, name]) => {
    const current = path === href ? 'page' : path.startsWith(href + '/') ? 'location' : '';
    const target = path === '/' && href.startsWith('/#') ? href.slice(1) : href;
    return `<a href="${target}"${current ? ` aria-current="${current}"` : ''}>${name}</a>`;
  }).join('');
  return `<header class="site-header"><div class="wrap">
<a class="brand" href="/" aria-label="ZenMark home">${LOGO}</a>
<nav class="nav" aria-label="Main">${navLinks}</nav>
<div class="header-actions">
<a class="github t-press t-press--icon" ${GITHUB_ATTRS}>${brandIcon('github', 20)}</a>
<a href="${APP}" class="open-app t-press">Open app ${icon(ArrowUpRight, 16)}</a>
<button type="button" class="menu t-press t-press--icon" popovertarget="navigation" aria-label="Menu">${icon(Menu, 22)}${icon(X, 22)}</button>
</div>
<nav id="navigation" class="menu-panel" aria-label="Mobile" popover>${navLinks}<a ${GITHUB_ATTRS}>GitHub ${icon(ArrowUpRight, 16)}</a></nav>
</div></header>`;
}

function footer(path) {
  // Maker credit on the home page only: a sitewide link adds nothing for readers.
  const maker = path === '/' ? ' &middot; Made by <a href="https://agenciarse.com/en/custom-software/" target="_blank" rel="noopener">AGENCIA RSE</a>' : '';
  const list = arr => `<ul>${arr.map(([h, n]) => `<li><a href="${h}">${n}</a></li>`).join('')}</ul>`;
  return `<footer class="site-footer"><div class="wrap">
<div class="footer-grid">
<div><a class="brand" href="/">${LOGO}</a><p>An encrypted bookmark manager that opens in every browser and on every phone. Free, no ads, no trackers.</p></div>
<div><h2>Product</h2>${list([[APP, 'Open the app'], ['/apps', 'All apps'], ['/security', 'Security'], ['/apps/browser-extension', 'Browser extension']])}</div>
<div><h2>Guides</h2>${list(GUIDES.map(([h, t]) => [h, t]))}</div>
<div><h2>Legal</h2>${list([['/privacy', 'Privacy'], ['/terms', 'Terms']])}</div>
</div>
<div class="footer-base"><span>&copy; ${new Date().getFullYear()} ZenMark${maker}</span><span>Encrypted on your device. Stored as ciphertext.</span></div>
</div></footer>`;
}

/**
 * Full HTML document.
 * page: { path, title, description, body, schema?: object[], ogType?, noindex? }
 */
export function layout(page, assets) {
  const url = ORIGIN + (page.path === '/' ? '/' : page.path);
  const graph = [
    {
      '@type': 'Organization',
      '@id': ORIGIN + '/#org',
      name: 'ZenMark',
      url: ORIGIN + '/',
      logo: ORIGIN + '/icons/icon-512.png'
    },
    { '@type': 'WebSite', '@id': ORIGIN + '/#site', name: 'ZenMark', url: ORIGIN + '/', publisher: { '@id': ORIGIN + '/#org' } },
    ...(page.schema || [])
  ];
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
${page.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta name="theme-color" content="#070909">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/svg+xml" href="/icons/icon.svg">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preload" href="${assets.mono}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${assets.inter}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${assets.css}">
<link rel="stylesheet" href="${page.path === '/' ? assets.homeCss : assets.pagesCss}">
<meta property="og:type" content="${page.ogType || 'website'}">
<meta property="og:site_name" content="ZenMark">
<meta property="og:title" content="${esc(page.ogTitle || page.title)}">
<meta property="og:description" content="${esc(page.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ORIGIN}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${header(page.path)}
<main id="main">
${responsiveTables(page.body)}
</main>
${footer(page.path)}
${(page.scriptUrls || []).map(src => `<script src="${src}" defer></script>`).join('')}
</body>
</html>
`;
}
