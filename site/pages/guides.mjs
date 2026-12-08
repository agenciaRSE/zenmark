import { crumbs, breadcrumbSchema, faq, ctaBand, cards, toc, GUIDES, ORIGIN } from '../lib.mjs';

const PUBLISHED = '2026-12-08';
const hubTrail = [['/', 'Home'], ['/guides', 'Guides']];

function guide({ path, name, title, description, h1, lead, body, questions }) {
  const trail = [...hubTrail, [path, name]];
  const q = questions ? faq(questions) : null;
  const full = body + (q ? `<h2 id="questions">Questions</h2>${q.html}` : '');
  return {
    path,
    title,
    description,
    ogType: 'article',
    updated: PUBLISHED,
    schema: [
      breadcrumbSchema(trail),
      {
        '@type': 'Article',
        headline: h1.replace(/<[^>]+>/g, ''),
        description,
        datePublished: PUBLISHED,
        dateModified: PUBLISHED,
        mainEntityOfPage: ORIGIN + path,
        author: { '@id': ORIGIN + '/#org' },
        publisher: { '@id': ORIGIN + '/#org' }
      },
      ...(q ? [q.schema] : [])
    ],
    body: `
<section class="page-hero"><div class="wrap">
${crumbs(trail)}
<p class="eyebrow">Guide</p>
<h1>${h1}</h1>
<p class="lead">${lead}</p>
<p class="meta">Updated 8 December 2026</p>
</div></section>
<div class="wrap article"><article class="prose">${full}
<div class="related"><h2>More guides</h2>${cards(GUIDES.filter(g => g[0] !== path))}</div>
</article>${toc(full, 'Keep one copy that opens everywhere')}</div>
${ctaBand('Stop moving bookmarks <em>around.</em>', 'Import them once into ZenMark and open the same library from every browser and phone. Free and end-to-end encrypted.')}
`
  };
}

const hub = {
  path: '/guides',
  title: 'Bookmark guides: sync, export, transfer and back up bookmarks',
  description:
    'Clear, tested guides for moving, syncing, exporting and backing up bookmarks in Chrome, Firefox, Safari, Edge and Brave, on computers and phones.',
  schema: [breadcrumbSchema(hubTrail)],
  body: `
<section class="page-hero"><div class="wrap">
${crumbs(hubTrail)}
<p class="eyebrow">Guides</p>
<h1>Bookmark problems, <em>solved.</em></h1>
<p class="lead">How to sync, export, move and back up bookmarks in every major browser. They work whether or not you use ZenMark, and we say so when another tool is the better answer.</p>
</div></section>
<section class="section section-flush"><div class="wrap">${cards(GUIDES)}</div></section>
${ctaBand()}
`
};

/* ---------------------------------------------------------------- */

const sync = guide({
  path: '/guides/sync-bookmarks-across-browsers',
  name: 'Sync across browsers',
  title: 'How to sync bookmarks across browsers (Chrome, Firefox, Safari, Edge)',
  description:
    'Every way to keep the same bookmarks in Chrome, Firefox, Safari, Edge and Brave: built-in sync, iCloud, Floccus, xBrowserSync and a single library. What breaks and what to choose.',
  h1: 'How to sync bookmarks <em>across browsers</em>',
  lead: 'Syncing within one browser is solved. Syncing between Chrome and Firefox, or Safari and Edge, is where people lose folders. Here are the options that work, how each one fails, and which to pick.',
  body: `
<h2 id="one-browser">If you use one browser everywhere</h2>
<p>Use its own sync and stop reading. It is free, built in and well tested.</p>
<div class="table-wrap"><table>
<thead><tr><th>Browser</th><th>Turn it on</th><th>Account</th></tr></thead>
<tbody>
<tr><td>Chrome</td><td>Profile icon &rarr; Turn on sync</td><td>Google account</td></tr>
<tr><td>Edge</td><td>Settings &rarr; Profiles &rarr; Sync</td><td>Microsoft account</td></tr>
<tr><td>Firefox</td><td>Menu &rarr; Sign in to sync</td><td>Mozilla account</td></tr>
<tr><td>Safari</td><td>Settings &rarr; Apple ID &rarr; iCloud &rarr; Safari</td><td>Apple ID</td></tr>
<tr><td>Brave</td><td>Settings &rarr; Sync &rarr; Start a new sync chain</td><td>No account, a sync code</td></tr>
</tbody></table></div>
<p>Firefox Sync and Brave Sync are end-to-end encrypted by default. Chrome is only if you set a separate sync passphrase in its sync settings; otherwise Google holds the keys.</p>

<h2 id="why-it-breaks">Why cross-browser sync goes wrong</h2>
<p>Every browser organises bookmarks a little differently. Chrome has a Bookmarks bar and Other bookmarks; Firefox has a Bookmarks Toolbar, a Bookmarks Menu and Other Bookmarks; Safari has Favorites and the Bookmarks Menu; Edge calls them Favorites. A two-way sync tool has to map one structure onto the other and back, on every change.</p>
<p>Three things then tend to happen:</p>
<ul>
<li><strong>Duplicates.</strong> Both sides change at once, the tool can&rsquo;t decide, and keeps both. After a few months, whole folders appear twice.</li>
<li><strong>Zombie bookmarks.</strong> You delete something in one browser; the other browser, offline at the time, syncs it back.</li>
<li><strong>Broken built-in sync.</strong> Run a third-party sync next to Chrome Sync or iCloud and the two fight over the same bookmarks.</li>
</ul>
<p>None of this means the tools are bad. It means two-way sync between different browsers is a hard problem, and worth avoiding if you can.</p>

<h2 id="options">The options, compared</h2>
<div class="table-wrap"><table>
<thead><tr><th>Option</th><th>Browsers</th><th>Phones</th><th>Where data lives</th><th>Best for</th></tr></thead>
<tbody>
<tr><td>iCloud Bookmarks for Windows</td><td>Safari with Chrome, Edge or Firefox on Windows</td><td>iPhone (Safari)</td><td>iCloud</td><td>Mac or iPhone users with a Windows PC</td></tr>
<tr><td>Floccus</td><td>Chrome, Firefox, Edge, Brave and others</td><td>Android app</td><td>Your own Nextcloud, WebDAV, Google Drive or Git</td><td>People happy to run their own storage</td></tr>
<tr><td>xBrowserSync</td><td>Chrome, Firefox and Chromium browsers</td><td>Android app</td><td>Encrypted, on a public or self-hosted service</td><td>Anonymous sync without an account</td></tr>
<tr><td>Export and import</td><td>Any</td><td>No</td><td>A file you keep</td><td>A one-time move</td></tr>
<tr><td>ZenMark</td><td>Any, through the web app</td><td>Any phone browser</td><td>End-to-end encrypted vault</td><td>One library you open from anywhere</td></tr>
</tbody></table></div>

<h3>iCloud Bookmarks for Windows</h3>
<p>Install iCloud for Windows from the Microsoft Store, sign in, tick Bookmarks and choose Chrome, Edge or Firefox. Apple then offers its iCloud Bookmarks extension for that browser. It is the cleanest way to keep Safari and a Windows browser in step. It does nothing for Android or for a second Windows browser.</p>

<h3>Floccus</h3>
<p>An open-source extension that syncs each browser&rsquo;s real bookmarks through storage you choose: Nextcloud, any WebDAV server, Google Drive or a Git repository. It is flexible and actively maintained. You pay for that flexibility in setup time, and it is still two-way sync, so keep it as the only sync running in each browser.</p>

<h3>xBrowserSync</h3>
<p>An open-source extension that syncs encrypted bookmarks anonymously: you get a sync ID instead of an account. It covers Chrome and Firefox, with an Android app. Development has been quiet for a long time, so check the project&rsquo;s recent activity before trusting it with years of bookmarks.</p>

<h3>One library instead of sync</h3>
<p>This is the approach ZenMark takes. Rather than copying bookmarks into every browser, you keep them in one encrypted library and open it from whichever browser or phone you are on. Nothing is merged between browsers, so the three problems above don&rsquo;t arise. The trade-off is honest: the bookmarks don&rsquo;t appear in each browser&rsquo;s own bar.</p>

<h2 id="what-to-choose">What we would choose</h2>
<ul>
<li><strong>All Apple, plus a Windows PC:</strong> iCloud Bookmarks for Windows.</li>
<li><strong>You run a Nextcloud already:</strong> Floccus.</li>
<li><strong>A mix of browsers and phones, and you don&rsquo;t want to run a server:</strong> keep your main browser&rsquo;s own sync for its bar, and put the library you need everywhere in ZenMark.</li>
</ul>
<p>Whatever you pick, <a href="/guides/backup-bookmarks">export a backup first</a>. Sync tools replicate mistakes as faithfully as they replicate bookmarks.</p>
`,
  questions: [
    ['Can Chrome and Firefox share bookmarks natively?', '<p>No. Each syncs only with itself. Firefox can import Chrome&rsquo;s bookmarks once (Library &rarr; Import and Backup &rarr; Import Data from Another Browser), but it won&rsquo;t keep them in step afterwards.</p>'],
    ['Can I sync bookmarks between two Google accounts?', '<p>Not directly. Export from one profile and import into the other, or keep the shared set in a library both profiles can open.</p>'],
    ['Does syncing bookmarks share my history too?', '<p>Only if you allow it. Chrome, Edge and Firefox let you choose what syncs; untick History and Open tabs if you only want bookmarks.</p>']
  ]
});

/* ---------------------------------------------------------------- */

const exportGuide = guide({
  path: '/guides/export-bookmarks',
  name: 'Export bookmarks',
  title: 'How to export bookmarks from Chrome, Edge, Brave, Firefox and Safari',
  description:
    'Export your bookmarks to an HTML file in Chrome, Edge, Brave, Firefox or Safari in under a minute, plus what to do on Android and iPhone, where there is no export button.',
  h1: 'How to export bookmarks from <em>any browser</em>',
  lead: 'Every desktop browser exports bookmarks to the same kind of HTML file, and every browser can import it. It takes about thirty seconds. Phones are the exception, and there is a way around that too.',
  body: `
<h2 id="chrome">Chrome</h2>
<ol>
<li>Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>O</kbd> (<kbd>&#8984;</kbd> + <kbd>Option</kbd> + <kbd>B</kbd> on a Mac) to open the Bookmark manager.</li>
<li>Click the three dots at the top right of the blue bar, not the one in the browser toolbar.</li>
<li>Choose <strong>Export bookmarks</strong> and save the file.</li>
</ol>
<p>The file is named <code>bookmarks_</code> plus the date. If you use several Chrome profiles, each one exports separately: switch profile first.</p>

<h2 id="edge">Edge</h2>
<ol>
<li>Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>O</kbd> to open Favorites.</li>
<li>Click the three dots (<strong>More options</strong>) at the top of the page.</li>
<li>Choose <strong>Export favorites</strong>.</li>
</ol>

<h2 id="brave">Brave</h2>
<ol>
<li>Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>O</kbd> to open the Bookmarks manager.</li>
<li>Click the three dots at the top right of the page.</li>
<li>Choose <strong>Export bookmarks</strong>.</li>
</ol>
<p>Brave is built on Chromium, so this matches Chrome. The same goes for Vivaldi and Opera, with their own menu names.</p>

<h2 id="firefox">Firefox</h2>
<ol>
<li>Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>O</kbd> (<kbd>&#8984;</kbd> + <kbd>Shift</kbd> + <kbd>O</kbd> on a Mac) to open the Library.</li>
<li>Click <strong>Import and Backup</strong>.</li>
<li>Choose <strong>Export Bookmarks to HTML&hellip;</strong></li>
</ol>
<div class="callout"><p><strong>Watch out:</strong> the <strong>Backup&hellip;</strong> option in the same menu writes a <code>.json</code> file that only Firefox can read. For anything else, use Export to HTML.</p></div>

<h2 id="safari">Safari (Mac)</h2>
<ol>
<li>Open the <strong>File</strong> menu.</li>
<li>Choose <strong>Export</strong> &rarr; <strong>Bookmarks&hellip;</strong></li>
<li>Save <code>Safari Bookmarks.html</code>.</li>
</ol>

<h2 id="phones">Android and iPhone</h2>
<p>Chrome, Safari, Firefox and Brave on phones have no export option. Your choices:</p>
<ul>
<li><strong>Your phone syncs with a computer browser</strong> (Chrome sync, iCloud, Firefox Sync, a Brave sync chain): turn sync on, wait a minute, and export on the computer.</li>
<li><strong>No computer:</strong> there is no clean way. Copying links one by one is the honest answer for a few; for many, borrow a computer for ten minutes and sign in to the same browser account.</li>
</ul>

<h2 id="the-file">What is inside the file</h2>
<p>All browsers use the same format, inherited from Netscape Navigator in the 1990s. Open it in a text editor and you will see it starts with <code>&lt;!DOCTYPE NETSCAPE-Bookmark-file-1&gt;</code>, followed by nested lists: one <code>&lt;DT&gt;&lt;H3&gt;</code> per folder and one <code>&lt;DT&gt;&lt;A HREF&gt;</code> per bookmark, with the date it was added.</p>
<p>That is why it travels so well. It is also why some extras stay behind:</p>
<ul>
<li><strong>Included:</strong> titles, addresses, folders and their order, dates added.</li>
<li><strong>Usually lost:</strong> tags and keywords (Firefox), notes, and the exact toolbar each folder came from.</li>
<li><strong>Never included:</strong> history, passwords, open tabs.</li>
</ul>
<p>Treat the file as private. It lists every site you saved, in plain text.</p>

<h2 id="then">What to do with it</h2>
<p>Import it into another browser (look for <strong>Import bookmarks</strong> in its bookmark manager), keep it as a <a href="/guides/backup-bookmarks">backup</a>, or drop it into <a href="/app">ZenMark</a>, which reads it in your browser, encrypts it and puts the same library on your phone.</p>
`,
  questions: [
    ['Does exporting delete my bookmarks?', '<p>No. Exporting only writes a copy; everything stays in the browser.</p>'],
    ['Can I export only one folder?', '<p>Not from the browsers themselves; they always export everything. Export the lot, import it where you need it, and delete what you don&rsquo;t want there.</p>'],
    ['How do I export bookmarks and passwords together?', '<p>They are separate. Bookmarks export as HTML; passwords export as a CSV from the browser&rsquo;s password manager. That CSV is unencrypted: delete it as soon as you have imported it.</p>']
  ]
});

/* ---------------------------------------------------------------- */

const transfer = guide({
  path: '/guides/transfer-bookmarks-to-new-computer',
  name: 'Move to a new computer',
  title: 'How to transfer bookmarks to a new computer (all browsers)',
  description:
    'Move bookmarks to a new PC or Mac with browser sync, an HTML file, or by copying the bookmarks file itself. Exact file locations for Chrome, Edge, Brave, Firefox and Safari.',
  h1: 'How to move bookmarks to a <em>new computer</em>',
  lead: 'Three methods, from the easiest to the one that rescues bookmarks from a laptop that no longer boots. Pick the first one that fits your situation.',
  body: `
<h2 id="sync">1. Sign in to the same browser</h2>
<p>If the old computer had sync turned on, this is the whole job: install the browser on the new machine, sign in with the same account, and wait. Chrome, Edge, Firefox and Safari bring your bookmarks back within a minute or two.</p>
<p>Not sure sync was on? Before wiping the old computer, check: in Chrome open <code>chrome://settings/syncSetup</code>, in Firefox the menu shows your account name at the top.</p>

<h2 id="file">2. Export to a file and import it</h2>
<p>Use this when changing browser, when you don&rsquo;t want to sign in, or when sync was off.</p>
<ol>
<li>On the old computer, <a href="/guides/export-bookmarks">export bookmarks to HTML</a>.</li>
<li>Copy the file to the new one: a USB stick, your cloud drive, or email it to yourself.</li>
<li>In the new browser, find <strong>Import bookmarks</strong> (in Chrome: Bookmark manager &rarr; three dots &rarr; Import bookmarks) and select the file.</li>
</ol>
<p>Imported bookmarks land in a folder called something like &ldquo;Imported&rdquo;. Drag its contents to the bar if you want them where they were.</p>

<h2 id="copy-the-file">3. Copy the browser&rsquo;s bookmarks file</h2>
<p>For when the old computer won&rsquo;t start but its drive can still be read, or when you are restoring from a full backup. Close the browser on both machines first.</p>

<h3>Chrome</h3>
<code class="path">Windows  %LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\Bookmarks
macOS    ~/Library/Application Support/Google/Chrome/Default/Bookmarks
Linux    ~/.config/google-chrome/Default/Bookmarks</code>

<h3>Edge</h3>
<code class="path">Windows  %LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\Default\\Bookmarks
macOS    ~/Library/Application Support/Microsoft Edge/Default/Bookmarks</code>

<h3>Brave</h3>
<code class="path">Windows  %LOCALAPPDATA%\\BraveSoftware\\Brave-Browser\\User Data\\Default\\Bookmarks
macOS    ~/Library/Application Support/BraveSoftware/Brave-Browser/Default/Bookmarks</code>

<h3>Firefox</h3>
<code class="path">Windows  %APPDATA%\\Mozilla\\Firefox\\Profiles\\&lt;profile&gt;\\places.sqlite
macOS    ~/Library/Application Support/Firefox/Profiles/&lt;profile&gt;/places.sqlite</code>
<p>Firefox keeps bookmarks and history in the same <code>places.sqlite</code>, so copying it also moves your history. The profile folder has a random name ending in <code>.default-release</code>; <code>about:profiles</code> shows which one is in use.</p>

<h3>Safari</h3>
<code class="path">macOS    ~/Library/Safari/Bookmarks.plist</code>

<div class="callout"><p><strong>Several profiles?</strong> In Chrome, Edge and Brave, <code>Default</code> is only the first profile. Others live next to it as <code>Profile 1</code>, <code>Profile 2</code> and so on.</p></div>
<p>Copy the file into the same place on the new computer, replacing the empty one the browser created, then open the browser. Chromium browsers keep a <code>Bookmarks.bak</code> next to it: copy that too as a spare.</p>

<h2 id="next-time">Next time, skip the move</h2>
<p>Computers change every few years; bookmarks shouldn&rsquo;t have to be carried each time. If they live in a library you open from any browser, a new machine needs one thing: open the page and unlock it. That is what <a href="/app">ZenMark</a> is for.</p>
`,
  questions: [
    ['Do bookmarks transfer with Windows backup or Migration Assistant?', '<p>Migration Assistant on the Mac moves your whole user folder, browser bookmarks included. Windows has no full equivalent; sign in to your browser&rsquo;s sync or export a file before you switch.</p>'],
    ['Can I move bookmarks from Chrome to Firefox on the new computer?', '<p>Yes. Firefox can import directly from Chrome when both are on the same machine: Library &rarr; Import and Backup &rarr; Import Data from Another Browser. Across two machines, use an HTML file.</p>']
  ]
});

/* ---------------------------------------------------------------- */

const backup = guide({
  path: '/guides/backup-bookmarks',
  name: 'Back up and restore',
  title: 'How to back up and restore bookmarks in Chrome, Firefox, Edge and Safari',
  description:
    'The bookmark backups your browser already keeps, how to restore deleted bookmarks in Chrome, Firefox, Edge and Safari, and a two-minute monthly routine that covers the rest.',
  h1: 'How to back up and <em>restore</em> bookmarks',
  lead: 'Bookmarks disappear in the dullest ways: a profile reset, a sync conflict, a folder dragged into the bin. Browsers keep some backups already. Here is where they are, how to restore them, and what to add.',
  body: `
<h2 id="right-now">Just deleted something?</h2>
<p>Act before closing the browser:</p>
<ul>
<li><strong>Chrome, Edge, Brave:</strong> in the Bookmark manager, press <kbd>Ctrl</kbd> + <kbd>Z</kbd> (<kbd>&#8984;</kbd> + <kbd>Z</kbd>). It undoes deletions made in that window.</li>
<li><strong>Firefox:</strong> in the Library window, <kbd>Ctrl</kbd> + <kbd>Z</kbd> works too, and the daily backups below go back further.</li>
<li><strong>Synced devices:</strong> switch off Wi-Fi on your other devices so they don&rsquo;t sync the deletion everywhere while you fix it.</li>
</ul>

<h2 id="chrome">Chrome, Edge and Brave: Bookmarks.bak</h2>
<p>Chromium browsers keep exactly one backup: <code>Bookmarks.bak</code>, in the same folder as the <code>Bookmarks</code> file (paths in our <a href="/guides/transfer-bookmarks-to-new-computer#copy-the-file">transfer guide</a>). It is rewritten when the browser starts, so it usually holds your bookmarks as they were at the start of the current session.</p>
<p>To restore from it:</p>
<ol>
<li>Close the browser completely, including the icon in the system tray.</li>
<li>Rename <code>Bookmarks</code> to <code>Bookmarks.old</code>.</li>
<li>Make a copy of <code>Bookmarks.bak</code> and rename the copy to <code>Bookmarks</code>.</li>
<li>Open the browser. If sync is on, turn it off first, or the server copy may overwrite your rescue.</li>
</ol>
<p>Restarting the browser before doing this can replace the backup with the damaged version. One chance; take it calmly.</p>

<h2 id="firefox">Firefox: 15 daily backups</h2>
<p>Firefox is the generous one. It saves a compressed backup each day you use it, in the <code>bookmarkbackups</code> folder of your profile, and keeps the last 15.</p>
<ol>
<li>Open the Library (<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>O</kbd>).</li>
<li><strong>Import and Backup</strong> &rarr; <strong>Restore</strong>.</li>
<li>Pick a date. Restoring replaces all current bookmarks with that day&rsquo;s.</li>
</ol>
<p>Export to HTML first, so you can bring back anything added after the backup date.</p>

<h2 id="safari">Safari</h2>
<p>Safari keeps no backup of its own. Your options are Time Machine (restore <code>~/Library/Safari/Bookmarks.plist</code> with Safari closed) and, if you use iCloud, the Data Recovery section of iCloud.com&rsquo;s account settings, which has offered restoring bookmarks from earlier versions. Check what your account shows there today.</p>

<h2 id="routine">A routine that covers the rest</h2>
<p>Browser backups are short-lived and stay on the same computer. A real backup leaves the machine. Ours takes two minutes, once a month:</p>
<ol>
<li><a href="/guides/export-bookmarks">Export bookmarks to HTML</a> from your main browser.</li>
<li>Name the file with the date, like <code>bookmarks-2026-12.html</code>.</li>
<li>Drop it into a cloud folder that keeps file history.</li>
</ol>
<p>Keep the last 12. They are small: 5,000 bookmarks fit in about 1 MB.</p>
<div class="callout"><p><strong>Sync is not a backup.</strong> Chrome Sync, iCloud and Firefox Sync copy deletions to every device within seconds. They protect you from losing a laptop, not from losing a folder.</p></div>
<p>ZenMark adds a second copy that lives apart from your browsers: an encrypted library that a browser reset or a sync conflict can&rsquo;t touch, which you can export back to HTML at any time.</p>
`,
  questions: [
    ['How do I recover bookmarks after Chrome was reset?', '<p>A Chrome reset keeps bookmarks. If they vanished after a profile was removed, turn on sync with the same Google account to bring them back, or restore the <code>Bookmarks</code> file from a computer backup.</p>'],
    ['Why did my bookmarks disappear after an update?', '<p>Usually the browser opened a different or new profile. Check the profile icon or <code>about:profiles</code> in Firefox before restoring anything: your bookmarks are often still there, in the other profile.</p>']
  ]
});

export default [hub, sync, exportGuide, transfer, backup];
