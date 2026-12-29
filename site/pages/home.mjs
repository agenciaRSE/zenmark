import { readFileSync } from 'node:fs';
import { figure as press } from '../figures/cipher-press.mjs';
import {
  ArrowRight, ArrowRightLeft, BookmarkCheck, CircleCheck, CirclePlay, Compass, FileDown, Fingerprint,
  History, KeyRound, Laptop, LockKeyhole, MailCheck, Monitor, MonitorSmartphone, MonitorUp, Server,
  Share, ShieldCheck, Smartphone, WifiOff
} from 'lucide-react';
import { brandIcon, icon } from '../icons.mjs';
import { cta, faq, esc, ctaBand, APPS, GUIDES, ORIGIN } from '../lib.mjs';
import { rows } from '../figures/samples.mjs';

// The text and the sample ciphertext are visible even when scripts are disabled.
const ledger = `<section class="wrap comparison" id="how-it-works" aria-label="The same bookmarks on your device and in encrypted storage">
<div class="ledger">
  <div class="ledger-panel device">
    <div class="ledger-label">${icon(Monitor, 19)}<h2>What you see</h2><span>Your device</span></div>
    <ol>${rows.map(([letter, title, url]) => `<li><span class="monogram" aria-hidden="true">${letter}</span>
      <span class="row-text"><span>${title}</span><span class="row-url">${url}</span></span></li>`).join('')}</ol>
  </div>
  <div class="seal" aria-hidden="true">
    <svg class="traces" viewBox="0 0 170 256" preserveAspectRatio="none" fill="none">
      ${rows.map((_, i) => {
        const y = 32 + 64 * i;
        const line = `M0 ${y} H16 C61 ${y} 37 128 85 128 S109 ${y} 154 ${y} H170`;
        return `<g><path d="${line}"/><path class="pulse" d="${line}" pathLength="100"/></g>`;
      }).join('')}
    </svg>
    <span>${icon(LockKeyhole, 23)}</span>
  </div>
  <div class="ledger-panel server">
    <div class="ledger-label">${icon(Server, 19)}<h2>What we store</h2><span>AES-256-GCM</span></div>
    <ol aria-label="Sample ciphertext">${rows.map(([, , , cipher]) =>
      `<li>${icon(LockKeyhole, 15)}<span class="cipher">${cipher}…</span></li>`).join('')}</ol>
  </div>
</div>
<p class="ledger-foot">Encryption happens in your browser, with a key made from your passphrase. <strong>The passphrase never reaches us</strong>, so neither do your bookmarks.</p>
</section>`;

// The small illustrations use the same local marks as the platform list.
const imports = `<div class="step-art import-art" aria-hidden="true">
  <span>${brandIcon('chrome')}</span><span>${brandIcon('firefox')}</span><span>${brandIcon('brave')}</span>
</div>`;
const passphrase = `<div class="step-art key-art" aria-hidden="true">
  <div>${icon(KeyRound, 18)}<span>••••••••</span>${icon(CircleCheck, 17)}</div>
</div>`;
const devices = `<div class="step-art devices-art" aria-hidden="true">
  <span>${icon(BookmarkCheck, 28)}</span><span>${icon(BookmarkCheck, 17)}</span>
</div>`;

const more = label => `<span class="more">${label} ${icon(ArrowRight, 16)}</span>`;

const platforms = {
  '/apps/android': brandIcon('android', 30),
  '/apps/iphone': brandIcon('apple', 25),
  '/apps/browser-extension': brandIcon('chrome', 26),
  '/apps/firefox': brandIcon('firefox', 27),
  '/apps/safari': icon(Compass, 29)
};

const apps = APPS.map(([href, title, text]) => `
  <a class="platform" href="${href}">
    <span class="platform-logo">${platforms[href]}</span>
    <div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>
    ${more('Set up')}
  </a>`).join('');

const guideIcons = [ArrowRightLeft, FileDown, MonitorUp, History];
const guides = GUIDES.map(([href, title, text], i) => `
  <a class="guide" href="${href}">
    ${icon(guideIcons[i], 24)}
    <div><h3>${esc(title)}</h3><p>${esc(text)}</p>${more('Read')}</div>
  </a>`).join('');

const questions = faq([
  ['Is ZenMark free?', '<p>Yes. There is no paid plan, no ads and no tracking. ZenMark is open source (AGPL-3.0) and the full code is public <a href="https://github.com/agenciaRSE/zenmark">on GitHub</a>, so anyone can check what the app does with their data.</p>'],
  ['Can you see my bookmarks?', '<p>No. Your vault is encrypted on your device before it is uploaded, with a key derived from a passphrase we never receive. What we can see is your email address, the size of your vault and when it was last saved. That is all the server has.</p>'],
  ['What happens if I forget my passphrase?', '<p>When you create a vault, ZenMark shows a recovery key once: 32 characters you save somewhere safe. With it you can open the vault and set a new passphrase. If you lose both, nobody can open the vault, us included. That is the price of real end-to-end encryption, and we would rather say it up front.</p>'],
  ['Does it work on iPhone and Android?', '<p>Yes. ZenMark runs in the phone browser you already have, and you can add it to the home screen so it opens like an app, even offline. On Android it also appears in the share menu. <a href="/apps">See every platform</a>.</p>'],
  ['Does it sync back into Chrome or Firefox bookmarks?', '<p>No, and on purpose. ZenMark keeps one library that you open from any browser, instead of copying bookmarks into each browser&rsquo;s own bar. Two-way sync between browsers is where duplicates and lost folders come from. If you need it anyway, our <a href="/guides/sync-bookmarks-across-browsers">sync guide</a> compares the tools that do it.</p>'],
  ['How do I get my bookmarks in?', '<p>From Chrome, Brave or Edge, the extension imports everything in one click. From Firefox, Safari or anything else, export an HTML file and drop it into ZenMark. <a href="/guides/export-bookmarks">How to export from each browser</a>.</p>'],
  ['Can I leave whenever I want?', '<p>Yes. Export your library as a standard bookmarks HTML file at any time; every browser can import it. Deleting your account erases the encrypted vault from our database at once.</p>']
]);

export default {
  path: '/',
  title: 'ZenMark: encrypted bookmark manager for every browser and phone',
  ogTitle: 'ZenMark: your bookmarks on every browser, readable only by you',
  description:
    'Import your bookmarks once from Chrome, Brave, Edge, Firefox or Safari and open them on any browser or phone. End-to-end encrypted, free, no tracking.',
  schema: [
    {
      '@type': 'SoftwareApplication',
      name: 'ZenMark',
      url: ORIGIN + '/',
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Web, Android, iOS, Windows, macOS, Linux',
      description: 'End-to-end encrypted bookmark manager that opens in any browser and on any phone.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
    },
    questions.schema
  ],
  scripts: [readFileSync(new URL('../home.js', import.meta.url), 'utf8'), press.script],
  body: `
<section class="hero">
<div class="wrap hero-split">
  <div class="hero-copy">
    <p class="product-label">${icon(ShieldCheck, 16)} Encrypted bookmark manager</p>
    <h1>Your bookmarks <span>on every browser.</span> <em>Readable only by you.</em></h1>
    <p class="lead">ZenMark keeps one library of bookmarks that opens in any browser and on any phone, including the ones that can&rsquo;t run extensions. It is encrypted on your device before it leaves, so our server holds ciphertext and nothing else.</p>
    <div class="hero-actions">${cta()}${cta(icon(CirclePlay, 18) + 'How the encryption works', '#encryption', 'ghost')}</div>
    <p class="hero-note">Free. No password to sign in: we email you a link.</p>
  </div>
  <div class="vault-art" aria-hidden="true">
    <img src="/vault.webp" width="1254" height="1254" fetchpriority="high" alt="">
  </div>
</div>
</section>

${ledger}

<section class="section"><div class="wrap story">
<blockquote><span class="story-symbol" aria-hidden="true">${icon(Laptop, 24)}<i></i>${icon(LockKeyhole, 15)}<i></i>${icon(Smartphone, 21)}</span>It started with a bookmark saved on the laptop and needed on a phone that <em>couldn&rsquo;t reach it.</em></blockquote>
<div>
<p>Brave on the desktop had the link. Brave on the phone had no extensions and no way to get it. Browser sync only works when every device runs the same browser and you trust that company with the whole list.</p>
<p>Most people don&rsquo;t live like that. You use Chrome at work, Firefox at home, Safari on the iPhone, and your bookmarks end up scattered across three accounts. ZenMark fixes that with a boring, solid idea: keep the bookmarks in one place, encrypt them properly, and make that place open anywhere a web page opens.</p>
<p>No new browser to switch to. No company reading your reading list.</p>
</div>
</div></section>

<section class="section" id="encryption"><div class="wrap encryption">
<div class="section-head">
  <p class="kicker">Under the hood</p>
  <h2>Sealed on your device, <em>before it travels.</em></h2>
  <p>Every bookmark is encrypted in your browser with a key only your passphrase can make. What reaches our server is already sealed, and it stays that way.</p>
  <a class="text-link" href="/security">How the encryption works ${icon(ArrowRight, 17)}</a>
</div>
<div class="iso figure-wrap">${press.html}</div>
</div></section>

<section class="section"><div class="wrap">
<div class="section-head"><h2>Set it up once. <em>Then forget about it.</em></h2></div>
<ol class="steps">
<li>${imports}<h3>Bring your bookmarks</h3><p>The extension for Chrome, Brave and Edge imports every folder in one click. From Firefox or Safari, export one HTML file and drop it in.</p></li>
<li>${passphrase}<h3>Choose a passphrase</h3><p>It turns into your encryption key on your device, through 600,000 rounds of PBKDF2. You also get a recovery key, shown once.</p></li>
<li>${devices}<h3>Open it anywhere</h3><p>Go to zenmark.one on any browser, or add it to your phone&rsquo;s home screen. It keeps working offline with the last copy you opened.</p></li>
</ol>
</div></section>

<section class="section"><div class="wrap">
<div class="section-head"><h2>Small on purpose. <em>Solid where it counts.</em></h2></div>
<div class="features">
<div><span class="tag">${icon(Share, 19)} Phone</span><h3>Share to ZenMark</h3><p>On Android, install it and it shows up in the share menu. Send a link from YouTube, Reddit or any app and it lands in your library.</p></div>
<div><span class="tag">${icon(WifiOff, 19)} Offline</span><h3>Opens without signal</h3><p>The last encrypted copy stays on the device, so you can unlock and browse your bookmarks on a plane.</p></div>
<div><span class="tag">${icon(MailCheck, 19)} Sign-in</span><h3>No password to steal</h3><p>You sign in with a link or an 8-digit code sent by email. Your passphrase only unlocks the vault and never leaves the device.</p></div>
<div><span class="tag">${icon(MonitorSmartphone, 19)} Devices</span><h3>Two devices, no lost edits</h3><p>Edit on the laptop and the phone at the same time. ZenMark merges both changes instead of letting the last save win.</p></div>
<div><span class="tag">${icon(Fingerprint, 19)} Privacy</span><h3>No favicon leaks</h3><p>Icons are drawn from the site&rsquo;s name on your device. Fetching them from a favicon service would hand someone your whole list.</p></div>
<div><span class="tag">${icon(FileDown, 19)} Exit</span><h3>Export in one click</h3><p>Your library downloads as a standard bookmarks file that Chrome, Firefox, Safari and Edge all import. No lock-in.</p></div>
</div>
</div></section>

<section class="section"><div class="wrap split">
<div class="section-head"><h2>Wherever a web page opens, <em>your bookmarks open.</em></h2><p>No app store needed. Each page explains how to set it up on that device and what works there.</p></div>
<div class="platforms">${apps}</div>
</div></section>

<section class="section limits"><div class="wrap">
<div class="section-head"><h2>What ZenMark <em>doesn&rsquo;t do</em></h2><p>Knowing the limits before you import 2,000 bookmarks saves everyone time.</p></div>
<ul class="limit-list">
<li><strong>It doesn&rsquo;t write into your browser&rsquo;s bookmark bar.</strong>Your library lives in ZenMark. The browsers keep their own bookmarks untouched.</li>
<li><strong>It can&rsquo;t reset your vault.</strong>Lose the passphrase and the recovery key, and the vault stays locked for good. We have no back door.</li>
<li><strong>It isn&rsquo;t a read-later app.</strong>ZenMark saves links, not copies of articles. For offline reading, keep your reader app.</li>
<li><strong>It doesn&rsquo;t tag with AI.</strong>Folders and search, done well. Sending your links to a model would defeat the encryption.</li>
</ul>
</div></section>

<section class="section" id="faq"><div class="wrap split">
<div class="section-head"><p class="kicker">Questions</p><h2>Asked before you sign up</h2></div>
${questions.html}
</div></section>

<section class="section"><div class="wrap">
<div class="section-head"><h2>Bookmark problems, <em>solved without us</em></h2><p>Practical guides that work with or without ZenMark.</p></div>
<div class="guides">${guides}</div>
</div></section>

${ctaBand('One library. <em>Every browser.</em>')}
`
};
