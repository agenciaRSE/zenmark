import { figure as press } from '../figures/cipher-press.mjs';
import { cta, faq, cards, ctaBand, APPS, GUIDES, ORIGIN } from '../lib.mjs';

const rows = [
  ['G', 'Pull requests · zenmark', 'github.com/pulls', 'p7Qx0LmV2c9Rk1tYw8NfJbE3sZhUa6oDiG4yTq'],
  ['M', 'Flat in Lisbon, second option', 'idealista.pt/imovel/3381…', 'Hc2vW9eKr5uQjXo1LgN8mZp0tYbFs3aEdR7yVi'],
  ['C', 'Workers limits and pricing', 'developers.cloudflare.com/workers', 'Zk4nT1wQ8sGyBf6oPj3cLx0aVrM9uHe2DdN5qK'],
  ['R', 'Sourdough, 70% hydration', 'theperfectloaf.com/beginners…', 'Ue8bY3pLm0vQz6kTr1aGs9wJcX4nHf7oEiD2tB']
];

const ledger = `<div class="ledger" role="group" aria-label="The same four bookmarks, as you see them and as our server stores them">
<div class="ledger-col"><div class="ledger-label"><b>What you see</b><span>your device</span></div><ol>
${rows.map(([f, t, u]) => `<li><span class="fav" aria-hidden="true">${f}</span><span class="row-text"><span class="row-title">${t}</span><span class="row-url">${u}</span></span></li>`).join('')}
</ol></div>
<div class="ledger-col store"><div class="ledger-label"><b>What we store</b><span>AES-256-GCM</span></div><ol>
${rows.map(r => `<li><span class="cipher">${r[3]}…</span></li>`).join('')}
</ol></div>
<div class="ledger-foot">Encryption happens in your browser, with a key made from your passphrase. <strong>The passphrase never reaches us</strong>, so neither do your bookmarks.</div>
</div>`;

const questions = faq([
  ['Is ZenMark free?', '<p>Yes. There is no paid plan, no ads and no tracking. The full source code goes public on GitHub with the launch, so anyone can check what the app does with their data.</p>'],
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
  scripts: [press.script],
  body: `
<section class="hero"><div class="wrap">
<p class="eyebrow">Encrypted bookmark manager</p>
<h1>Your bookmarks on every browser. <em>Readable only by you.</em></h1>
<p class="lead">ZenMark keeps one library of bookmarks that opens in any browser and on any phone, including the ones that can&rsquo;t run extensions. It is encrypted on your device before it leaves, so our server holds ciphertext and nothing else.</p>
<div class="hero-actions">${cta()}${cta('How the encryption works', '/security', 'ghost')}</div>
<p class="hero-note">Free. No password to sign in: we email you a link.</p>
${ledger}
</div></section>

<section class="section"><div class="wrap story">
<blockquote>It started with a bookmark saved on the laptop and needed on a phone that <em>couldn&rsquo;t reach it.</em></blockquote>
<div>
<p>Brave on the desktop had the link. Brave on the phone had no extensions and no way to get it. Browser sync only works when every device runs the same browser and you trust that company with the whole list.</p>
<p>Most people don&rsquo;t live like that. You use Chrome at work, Firefox at home, Safari on the iPhone, and your bookmarks end up scattered across three accounts. ZenMark fixes that with a boring, solid idea: keep the bookmarks in one place, encrypt them properly, and make that place open anywhere a web page opens.</p>
<p>No new browser to switch to. No company reading your reading list.</p>
</div>
</div></section>

<section class="section"><div class="wrap">
<div class="section-head"><p class="eyebrow">Under the hood</p><h2>Sealed on your device, <em>before</em> it travels.</h2><p>Every bookmark is encrypted in your browser with a key only your passphrase can make. What reaches our server is already sealed, and it stays that way.</p></div>
<div class="iso figure-wrap">${press.html}</div>
</div></section>

<section class="section"><div class="wrap">
<div class="section-head"><p class="eyebrow">How it works</p><h2>Set it up once. Then <em>forget</em> about it.</h2></div>
<ol class="steps">
<li><h3>Bring your bookmarks</h3><p>The extension for Chrome, Brave and Edge imports every folder in one click. From Firefox or Safari, export one HTML file and drop it in.</p></li>
<li><h3>Choose a passphrase</h3><p>It turns into your encryption key on your device, through 600,000 rounds of PBKDF2. You also get a recovery key, shown once.</p></li>
<li><h3>Open it anywhere</h3><p>Go to zenmark.one on any browser, or add it to your phone&rsquo;s home screen. It keeps working offline with the last copy you opened.</p></li>
</ol>
</div></section>

<section class="section"><div class="wrap">
<div class="section-head"><p class="eyebrow">What you get</p><h2>Small on purpose. <em>Solid</em> where it counts.</h2></div>
<div class="grid">
<div><span class="tag">Phone</span><h3>Share to ZenMark</h3><p>On Android, install it and it shows up in the share menu. Send a link from YouTube, Reddit or any app and it lands in your library.</p></div>
<div><span class="tag">Offline</span><h3>Opens without signal</h3><p>The last encrypted copy stays on the device, so you can unlock and browse your bookmarks on a plane.</p></div>
<div><span class="tag">Sign-in</span><h3>No password to steal</h3><p>You sign in with a link or an 8-digit code sent by email. Your passphrase only unlocks the vault and never leaves the device.</p></div>
<div><span class="tag">Devices</span><h3>Two devices, no lost edits</h3><p>Edit on the laptop and the phone at the same time. ZenMark merges both changes instead of letting the last save win.</p></div>
<div><span class="tag">Privacy</span><h3>No favicon leaks</h3><p>Icons are drawn from the site&rsquo;s name on your device. Fetching them from a favicon service would hand someone your whole list.</p></div>
<div><span class="tag">Exit</span><h3>Export in one click</h3><p>Your library downloads as a standard bookmarks file that Chrome, Firefox, Safari and Edge all import. No lock-in.</p></div>
</div>
</div></section>

<section class="section"><div class="wrap">
<div class="section-head"><p class="eyebrow">Every device</p><h2>Wherever a web page opens, <em>your bookmarks</em> open.</h2><p>No app store needed. Each page explains how to set it up on that device and what works there.</p></div>
${cards(APPS, 'Set up')}
</div></section>

<section class="section"><div class="wrap">
<div class="section-head"><p class="eyebrow">Straight answers</p><h2>What ZenMark <em>doesn&rsquo;t</em> do</h2><p>Knowing the limits before you import 2,000 bookmarks saves everyone time.</p></div>
<ul class="nope">
<li><strong>It doesn&rsquo;t write into your browser&rsquo;s bookmark bar.</strong>Your library lives in ZenMark. The browsers keep their own bookmarks untouched.</li>
<li><strong>It can&rsquo;t reset your vault.</strong>Lose the passphrase and the recovery key, and the vault stays locked for good. We have no back door.</li>
<li><strong>It isn&rsquo;t a read-later app.</strong>ZenMark saves links, not copies of articles. For offline reading, keep your reader app.</li>
<li><strong>It doesn&rsquo;t tag with AI.</strong>Folders and search, done well. Sending your links to a model would defeat the encryption.</li>
</ul>
</div></section>

<section class="section"><div class="wrap">
<div class="section-head"><p class="eyebrow">Questions</p><h2>Asked before you sign up</h2></div>
${questions.html}
</div></section>

<section class="section"><div class="wrap">
<div class="section-head"><p class="eyebrow">Guides</p><h2>Bookmark problems, <em>solved</em> without us</h2><p>Practical guides that work with or without ZenMark.</p></div>
${cards(GUIDES)}
</div></section>

${ctaBand()}
`
};
