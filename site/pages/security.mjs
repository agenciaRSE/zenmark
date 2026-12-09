import { crumbs, breadcrumbSchema, faq, ctaBand, toc } from '../lib.mjs';

const trail = [['/', 'Home'], ['/security', 'Security']];

const questions = faq([
  ['Are browser bookmarks encrypted?', '<p>On your disk, usually not: Chrome, Edge and Brave keep them in a plain JSON file, Firefox in a SQLite database. When you turn on sync, Chrome and Edge encrypt them in transit and at rest, but with keys the company holds unless you set a separate sync passphrase. Firefox Sync is end-to-end encrypted with a key derived from your account password.</p>'],
  ['What if ZenMark is hacked?', '<p>The attacker gets email addresses, encrypted vaults and wrapped keys. Without your passphrase or recovery key the vaults are ciphertext. A strong passphrase matters here: 600,000 PBKDF2 rounds slow down guessing, they don&rsquo;t make &ldquo;password1&rdquo; safe.</p>'],
  ['Can ZenMark be forced to hand over my bookmarks?', '<p>We can be forced to hand over what we have: your email, the encrypted vault and when it was saved. We don&rsquo;t have a key that opens it, so there is nothing readable to give.</p>'],
  ['Why do I need both an email and a passphrase?', '<p>They do different jobs. The email proves the account is yours, so a stranger can&rsquo;t overwrite your vault. The passphrase decrypts it, and stays on your device. Keeping them apart means a stolen inbox is not enough to read your bookmarks.</p>']
]);

const body = `
<h2 id="the-short-version">The short version</h2>
<p>Your bookmarks are encrypted on your device, in the browser, before anything is uploaded. The key comes from a passphrase that never leaves that device. Our server stores two things per account: the encrypted vault and an encrypted copy of the key. Neither is readable without your passphrase or your recovery key.</p>
<p>That holds if our database leaks, if our hosting provider looks inside, or if someone with a court order asks us for your data. We would hand over ciphertext.</p>

<h2 id="sign-in-and-unlock">Signing in and unlocking are two different steps</h2>
<p>Most apps use one password for both. ZenMark splits them on purpose.</p>
<div class="table-wrap"><table>
<thead><tr><th>Step</th><th>What it proves</th><th>What you use</th><th>Sent to the server?</th></tr></thead>
<tbody>
<tr><td>Sign in</td><td>The email is yours</td><td>A link or 8-digit code, valid 15 minutes, single use</td><td>Yes</td></tr>
<tr><td>Unlock</td><td>You can decrypt the vault</td><td>Your vault passphrase</td><td><span class="yes">Never</span></td></tr>
</tbody></table></div>
<p>There is no account password to reuse, phish or leak. The sign-in link carries its token after the <code>#</code> in the address, a part browsers don&rsquo;t send to servers, so it never ends up in logs, and email scanners that open links in advance can&rsquo;t burn it.</p>

<h2 id="the-cryptography">The cryptography, in detail</h2>
<p>Nothing exotic. These are standard primitives from the browser&rsquo;s Web Crypto API, the same code paths banks and password managers rely on.</p>
<div class="table-wrap"><table>
<tbody>
<tr><td>Vault key</td><td>256 random bits, generated on your device</td></tr>
<tr><td>Passphrase to key</td><td>PBKDF2-HMAC-SHA256, 600,000 iterations, 16-byte random salt</td></tr>
<tr><td>Recovery key</td><td>160 random bits, shown once as 32 characters, derived with HKDF-SHA256</td></tr>
<tr><td>Key wrapping</td><td>AES-256-GCM, one wrapped copy per derived key</td></tr>
<tr><td>Vault</td><td>Compressed, then AES-256-GCM with a fresh 12-byte IV on every save</td></tr>
</tbody></table></div>
<p>600,000 iterations is the figure OWASP recommends for PBKDF2-SHA256. The app refuses stored settings below that number, so a tampered server can&rsquo;t quietly downgrade how your key is derived.</p>
<p>Changing your passphrase re-wraps the vault key; your bookmarks are not re-encrypted and the recovery key keeps working.</p>

<h2 id="what-we-can-see">What the server can see</h2>
<ul>
<li><strong>Your email address</strong>, to send sign-in links.</li>
<li><strong>The size of your vault and when it was saved.</strong> Not what is in it.</li>
<li><strong>Your IP address</strong>, briefly, to rate-limit the sign-in form. It is not stored.</li>
</ul>
<p>And what it can&rsquo;t: titles, URLs, folder names, how many bookmarks you have, your passphrase, your recovery key.</p>
<div class="callout"><p><strong>One detail people miss:</strong> most bookmark apps load site icons from a favicon service, which tells that service every URL you saved. ZenMark draws each icon from the site&rsquo;s name, on your device, and makes no outside request.</p></div>

<h2 id="two-devices">Two devices editing at once</h2>
<p>Every save says which version it was based on. If another device saved in between, the server rejects it, and your device merges the three copies (the last synced one, yours and the server&rsquo;s) before trying again. Add a bookmark on the phone while you rename a folder on the laptop, and both changes survive.</p>

<h2 id="the-limits">The limits, stated plainly</h2>
<p>Security pages that only list strengths aren&rsquo;t worth much. These are ours:</p>
<ul>
<li><strong>Lose the passphrase and the recovery key, lose the vault.</strong> No support ticket can fix it. Save the recovery key the day you create the vault.</li>
<li><strong>You trust the code we serve.</strong> Like every web app with end-to-end encryption, ZenMark runs code downloaded from our server. A malicious update could read your passphrase as you type it. Publishing the source is how you can hold us to account: it is public <a href="https://github.com/agenciaRSE/zenmark">on GitHub</a>.</li>
<li><strong>A compromised device is a compromised vault.</strong> Malware on your laptop can read what you can read. Encryption protects data on our side, not on a machine someone else controls.</li>
</ul>

<h2 id="hardening">Hardening around the app</h2>
<p>The page that handles your keys runs with a strict Content Security Policy: no inline scripts, no code from other domains, no requests to anywhere but zenmark.one. HSTS forces HTTPS, the app refuses to be framed, and sessions use <code>HttpOnly</code>, <code>Secure</code>, <code>SameSite=Strict</code> cookies. Sign-in codes allow 5 attempts each and at most 5 codes per hour per address.</p>
<p>When the source goes public, security reports go through private advisories on the repository, and we credit whoever finds a flaw in the fix.</p>

<h2 id="questions">Questions</h2>
${questions.html}
`;

export default {
  path: '/security',
  title: 'How ZenMark encrypts your bookmarks (end-to-end)',
  description:
    'Your bookmarks are encrypted on your device with AES-256-GCM and a key from your passphrase, which never reaches our server. What we store, what we see, and the limits.',
  schema: [breadcrumbSchema(trail), questions.schema],
  body: `
<section class="page-hero"><div class="wrap">
${crumbs(trail)}
<h1>Encrypted bookmarks, <em>for real.</em></h1>
<p class="lead">End-to-end encryption gets claimed a lot. Here is exactly what ZenMark encrypts, with what, where the keys live and what we can still see.</p>
</div></section>
<div class="wrap article"><article class="prose">${body}</article>${toc(body, 'Try it with your own bookmarks')}</div>
${ctaBand('Encrypted before it <em>leaves</em> your device.')}
`
};
