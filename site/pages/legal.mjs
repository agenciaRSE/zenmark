import { intro, articleScript, breadcrumbSchema, cta, toc } from '../lib.mjs';

const UPDATED = '8 December 2026';

function legal(path, name, title, description, h1, body) {
  const trail = [['/', 'Home'], [path, name]];
  return {
    path,
    title,
    description,
    schema: [breadcrumbSchema(trail)],
    scripts: [articleScript],
    body: `
${intro(trail, h1, '', `<p class="meta">Last updated ${UPDATED}</p>`)}
<div class="wrap article"><article class="prose">${body}</article>${toc(body)}</div>
`
  };
}

const privacy = legal(
  '/privacy',
  'Privacy',
  'Privacy policy | ZenMark',
  'What ZenMark collects (an email address, an encrypted vault), what it never sees (your bookmarks, your passphrase), who hosts it and how to delete everything.',
  'Privacy policy',
  `
<p>ZenMark is built so that we can&rsquo;t read your bookmarks. This page lists the little we do handle, why, and for how long.</p>
<h2 id="operator">Who is responsible for your data</h2>
<p>The data controller is <strong>Diego Meijide Garcia</strong>, a self-employed professional trading as AGENCIA RSE.</p>
<ul>
<li>Tax ID (NIF): 47381046B &middot; EU VAT number: ES47381046B</li>
<li>Address: Plaza Agramar 3, 15172 Oleiros (A Coru&ntilde;a), Spain</li>
<li>Email: <a href="mailto:legal@openvault.pro">legal@openvault.pro</a></li>
</ul>

<h2 id="collect">What we collect</h2>
<ul>
<li><strong>Your email address</strong>, to send you sign-in links and codes. It is the only personal detail we ask for.</li>
<li><strong>Your encrypted vault</strong> and the encrypted copies of its key. We can&rsquo;t decrypt them: the key comes from your passphrase, which never reaches us. See <a href="/security">how the encryption works</a>.</li>
<li><strong>Technical records</strong> that come with an account: when it was created, when the vault was last saved and its size, and hashed session and sign-in tokens.</li>
<li><strong>Your IP address</strong>, held briefly in memory to limit abuse of the sign-in form. We don&rsquo;t store it.</li>
</ul>

<h2 id="not-collect">What we don&rsquo;t do</h2>
<ul>
<li>No analytics, no advertising, no tracking pixels, no third-party scripts on any page.</li>
<li>No selling, renting or sharing of your data.</li>
<li>No favicon services or link previews: nothing in your vault is ever sent to another company.</li>
</ul>

<h2 id="extension">The browser extension</h2>
<p>The ZenMark extension for Chrome, Brave and Edge reads this browser&rsquo;s bookmarks only when you ask it to import them, or every 15 minutes if you turn on automatic adding in its settings. It reads the address and title of the open tab only when you press <em>Save page</em>. Everything it reads is encrypted inside the browser before it is sent to zenmark.one, and it talks to no other server.</p>
<p>It stores a sign-in token in the browser&rsquo;s extension storage. The unlocked vault key is kept in the browser&rsquo;s memory only and is wiped when the browser closes. Your passphrase is never stored. The extension does not read the pages you visit, your history or anything else.</p>

<h2 id="storage">Where data is stored</h2>
<p>ZenMark runs on Cloudflare: the app and API on Cloudflare Workers, the database on Cloudflare D1 in Western Europe, and sign-in emails through Cloudflare Email Service. Cloudflare processes this data on our behalf and only ever sees the encrypted vault.</p>

<h2 id="cookies">Cookies and local storage</h2>
<p>One cookie keeps you signed in to the app. It is strictly necessary, lasts up to 90 days, and is sent only to zenmark.one. The public pages of this site set no cookies at all.</p>
<p>The app also keeps the last encrypted copy of your vault in your browser&rsquo;s local storage so it can open offline. Signing out removes it.</p>

<h2 id="retention">How long we keep it</h2>
<p>Account data and the encrypted vault stay until you delete your account. Sign-in links and codes expire after 15 minutes; sessions after 90 days.</p>

<h2 id="rights">Your rights</h2>
<p>You can export your bookmarks at any time from Settings, and delete your account from Settings too: the encrypted vault and account records are erased from the database straight away. If you are in the EU or UK, you also have the rights of access, correction, restriction, objection and portability under the GDPR, and the right to complain to your data protection authority (in Spain, the AEPD). To use any of them, write to the email above.</p>

<h2 id="changes">Changes</h2>
<p>If this policy changes in a way that matters, we will say so in the app before it applies.</p>
`
);

const terms = legal(
  '/terms',
  'Terms',
  'Terms of use | ZenMark',
  'The terms for using ZenMark: a free, end-to-end encrypted bookmark manager. Your responsibilities, ours, and what happens if you lose your passphrase.',
  'Terms of use',
  `
<p>These terms apply when you create a ZenMark account. They are short because the service is simple.</p>

<h2 id="operator">Who runs ZenMark</h2>
<p>ZenMark is run by <strong>Diego Meijide Garcia</strong>, a self-employed professional trading as AGENCIA RSE.</p>
<ul>
<li>Tax ID (NIF): 47381046B &middot; EU VAT number: ES47381046B</li>
<li>Address: Plaza Agramar 3, 15172 Oleiros (A Coru&ntilde;a), Spain</li>
<li>Email: <a href="mailto:legal@openvault.pro">legal@openvault.pro</a></li>
</ul>

<h2 id="service">The service</h2>
<p>ZenMark stores an encrypted library of bookmarks that you can open from any browser or phone. It is free. We may change or end features, and we will give at least 30 days&rsquo; notice in the app before closing the service, so you can export your bookmarks.</p>

<h2 id="keys">Your passphrase and recovery key</h2>
<p>You are the only holder of your vault passphrase and recovery key. We don&rsquo;t have them and can&rsquo;t reset them. If you lose both, your vault can&rsquo;t be opened by anyone, and we can&rsquo;t recover it.</p>

<h2 id="use">Acceptable use</h2>
<p>Don&rsquo;t use ZenMark to break the law, to attack the service or other users, or to store material that is illegal where you live. Don&rsquo;t try to get around the sign-in limits or overload the service. We may suspend accounts that do.</p>

<h2 id="data">Your data</h2>
<p>Your bookmarks are yours. You can export them as a standard HTML file and delete your account at any time from Settings. Deleting the account erases the encrypted vault from our database at once. See the <a href="/privacy">privacy policy</a> for what we hold.</p>

<h2 id="warranty">No warranty</h2>
<p>ZenMark is provided as it is, without warranties. Keep your own backups: export your library now and then, as you would with anything important. To the extent the law allows, we are not liable for indirect losses or lost data.</p>

<h2 id="changes">Changes</h2>
<p>If these terms change in a way that matters, we will tell you in the app before the change applies.</p>
`
);

const notFound = {
  path: '/404',
  noindex: true,
  title: 'Page not found | ZenMark',
  description: 'This page does not exist.',
  body: `
<section class="not-found"><div class="wrap">
<img src="/icons/mark.svg" width="48" height="60" alt=""><p class="meta">404</p>
<h1>This link went <em>nowhere.</em></h1>
<p class="lead">Ironic, on a bookmark site. The page may have moved, or the address has a typo.</p>
<div class="hero-actions">${cta('Back to the home page', '/', 'ghost')}${cta('Open the app')}</div>
</div></section>
`
};

export default [privacy, terms, notFound];
