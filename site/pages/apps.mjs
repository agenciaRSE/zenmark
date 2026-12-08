import { crumbs, breadcrumbSchema, faq, ctaBand, cards, toc, cta, APPS } from '../lib.mjs';

const hubTrail = [['/', 'Home'], ['/apps', 'Apps']];

function appPage({ path, name, title, description, h1, lead, body, questions, related }) {
  const trail = [...hubTrail, [path, name]];
  const q = questions ? faq(questions) : null;
  const full = body + (q ? `<h2 id="questions">Questions</h2>${q.html}` : '');
  return {
    path,
    title,
    description,
    schema: [breadcrumbSchema(trail), ...(q ? [q.schema] : [])],
    body: `
<section class="page-hero"><div class="wrap">
${crumbs(trail)}
<p class="eyebrow">ZenMark for ${name}</p>
<h1>${h1}</h1>
<p class="lead">${lead}</p>
<div class="hero-actions">${cta('Open ZenMark')}</div>
</div></section>
<div class="wrap article"><article class="prose">${full}
<div class="related"><h2>Also on</h2>${cards(APPS.filter(a => a[0] !== path && (!related || related.includes(a[0]))), 'Set up')}</div>
</article>${toc(full, 'Your bookmarks, on this device')}</div>
${ctaBand()}
`
  };
}

const hub = {
  path: '/apps',
  title: 'ZenMark apps: bookmarks on Android, iPhone, Chrome, Firefox and Safari',
  description:
    'One encrypted bookmark library for Android, iPhone, iPad, Chrome, Brave, Edge, Firefox and Safari. What works on each device and how to set it up.',
  schema: [breadcrumbSchema(hubTrail)],
  body: `
<section class="page-hero"><div class="wrap">
${crumbs(hubTrail)}
<p class="eyebrow">Apps</p>
<h1>One library. <em>Every</em> device you own.</h1>
<p class="lead">ZenMark is a web app, so there is nothing to download from a store. On phones you add it to the home screen and it behaves like an app: its own icon, full screen, and it opens without signal.</p>
</div></section>
<section class="section section-flush"><div class="wrap">
${cards(APPS, 'Set up')}
<div class="table-wrap">
<table>
<thead><tr><th>Device</th><th>Bring bookmarks in</th><th>Open your library</th><th>Home screen app</th><th>Save from the share menu</th></tr></thead>
<tbody>
<tr><td><a href="/apps/browser-extension">Chrome, Brave, Edge</a></td><td>Extension, one click</td><td><span class="yes">Yes</span></td><td>Yes, on desktop</td><td>Extension saves the current tab</td></tr>
<tr><td><a href="/apps/firefox">Firefox</a></td><td>HTML file</td><td><span class="yes">Yes</span></td><td><span class="no">No</span></td><td><span class="no">No</span></td></tr>
<tr><td><a href="/apps/safari">Safari on Mac</a></td><td>HTML file</td><td><span class="yes">Yes</span></td><td>Yes, Add to Dock</td><td><span class="no">No</span></td></tr>
<tr><td><a href="/apps/android">Android</a></td><td>Add one by one, or import on a computer</td><td><span class="yes">Yes</span></td><td><span class="yes">Yes</span></td><td><span class="yes">Yes</span></td></tr>
<tr><td><a href="/apps/iphone">iPhone and iPad</a></td><td>Import on a computer</td><td><span class="yes">Yes</span></td><td><span class="yes">Yes</span></td><td><span class="no">Not yet, iOS doesn&rsquo;t allow it</span></td></tr>
</tbody></table></div>
<p>The rule of thumb: import once from the computer where your bookmarks live today, then open the same library everywhere else.</p>
</div></section>
${ctaBand()}
`
};

const android = appPage({
  path: '/apps/android',
  name: 'Android',
  title: 'Bookmark manager for Android: encrypted, works offline',
  description:
    'Open your Chrome, Brave or Firefox bookmarks on Android, even in browsers without extensions. Install ZenMark on the home screen and share links to it from any app.',
  h1: 'A bookmark manager for Android that <em>any browser</em> can open.',
  lead: 'Brave and Chrome on Android don&rsquo;t run extensions, and their bookmarks stay locked to their own account. ZenMark puts your whole library on the phone, encrypted, and adds itself to the share menu.',
  body: `
<h2 id="install">Install it on your home screen</h2>
<ol>
<li>Open <strong>zenmark.one/app</strong> in Chrome, Brave, Edge or Samsung Internet.</li>
<li>Sign in with your email and unlock your vault once.</li>
<li>Open the browser menu (<kbd>&#8942;</kbd>) and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>. The wording changes from browser to browser.</li>
</ol>
<p>ZenMark now has its own icon and opens full screen, without the address bar. It takes less than 1 MB.</p>

<h2 id="share">Save links from any app</h2>
<p>Once installed, ZenMark shows up in Android&rsquo;s share menu. Watching a video, reading a thread, looking at a flat on a property app: tap <strong>Share</strong>, pick <strong>ZenMark</strong>, and the Add bookmark form opens with the title and link filled in. Choose a folder and save.</p>
<p>Some apps share text plus a link (&ldquo;Look at this https://&hellip;&rdquo;). ZenMark pulls the link out and uses the rest as the title.</p>
<div class="callout"><p><strong>Share menu missing?</strong> It appears for apps installed from Chrome and most Chromium browsers. If you only added a shortcut, remove it and use Install app instead.</p></div>

<h2 id="offline">Offline</h2>
<p>The last copy of your vault stays on the phone, still encrypted. On a plane or in the metro, open ZenMark, type your passphrase and your bookmarks are there. Edits made offline save as soon as you&rsquo;re back online, as long as the app stays open.</p>

<h2 id="get-bookmarks-in">Getting your desktop bookmarks onto the phone</h2>
<p>Android browsers can&rsquo;t export bookmarks, so the import happens on a computer: with the <a href="/apps/browser-extension">extension</a> for Chrome, Brave and Edge, or with an HTML file from any browser (<a href="/guides/export-bookmarks">how to export</a>). Everything you import on the computer is on the phone the next time you unlock.</p>

<h2 id="brave">If you use Brave on Android</h2>
<p>This is the case ZenMark was built for. Brave Sync works between Brave installs, but it can&rsquo;t reach your Chrome or Firefox bookmarks and it needs a sync chain on every device. With ZenMark, Brave on the phone just opens a web page: the bookmarks don&rsquo;t depend on which browser you use.</p>
`,
  questions: [
    ['How do I see my Chrome bookmarks on Android?', '<p>Inside Chrome, open the menu and tap Bookmarks; with Chrome sync on, your desktop bookmarks appear under &ldquo;Mobile bookmarks&rdquo; and the desktop folders. To see them in another browser, import them into ZenMark on the computer and open ZenMark on the phone.</p>'],
    ['Is there an APK or a Play Store app?', '<p>No. ZenMark installs from the browser as a web app. It updates itself and asks for no Android permissions.</p>'],
    ['Does it work on an Android tablet?', '<p>Yes, same steps. On wider screens the folder list stays open next to your bookmarks.</p>']
  ]
});

const iphone = appPage({
  path: '/apps/iphone',
  name: 'iPhone',
  title: 'Bookmark manager for iPhone and iPad: your desktop bookmarks in Safari',
  description:
    'See your Chrome, Firefox or Brave bookmarks on iPhone and iPad. Add ZenMark to the home screen from Safari: encrypted, and it opens offline.',
  h1: 'All your bookmarks on the iPhone, <em>not just Safari&rsquo;s.</em>',
  lead: 'iCloud brings Safari bookmarks to the iPhone. It does nothing for the ones in Chrome on your work laptop or Firefox at home. ZenMark holds all of them in one encrypted library that opens from the home screen.',
  body: `
<h2 id="install">Add ZenMark to the home screen</h2>
<ol>
<li>Open <strong>zenmark.one/app</strong> in Safari.</li>
<li>Sign in with your email. If the link from the email opens in another app, type the 8-digit code instead.</li>
<li>Tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li>
</ol>
<p>From iOS 16.4, Chrome, Edge and Firefox on the iPhone can add it to the home screen too, from their own share menu.</p>

<h2 id="offline">It opens without signal</h2>
<p>The last copy of your vault is kept on the iPhone, encrypted. Unlock it with your passphrase on the underground or on a plane, and everything is there.</p>

<h2 id="saving">Saving new bookmarks</h2>
<p>Apple doesn&rsquo;t let web apps appear in the iOS share sheet yet, so saving from another app takes one extra step: copy the link, open ZenMark, tap <strong>Add bookmark</strong> and paste. On Android this is a single tap; if Apple opens the share sheet to web apps, ZenMark will use it the same day.</p>

<h2 id="import">Bringing your bookmarks over</h2>
<p>Safari on the iPhone has no export button. Do the import on a computer:</p>
<ul>
<li>From Chrome, Brave or Edge: the <a href="/apps/browser-extension">extension</a> imports everything.</li>
<li>From Safari: if your bookmarks sync through iCloud, export them from Safari on a Mac (<a href="/apps/safari">steps</a>).</li>
<li>From Firefox or anything else: an <a href="/guides/export-bookmarks">HTML export</a>.</li>
</ul>

<h2 id="ipad">On iPad</h2>
<p>Same steps. In landscape the folder list stays beside your bookmarks, and Split View with Safari works well for sorting a big import.</p>
`,
  questions: [
    ['Why not an App Store app?', '<p>A web app opens on every platform from one codebase, updates instantly and can&rsquo;t ask for permissions it doesn&rsquo;t need. For a bookmark library that is a fair trade. The one thing we miss is the share sheet.</p>'],
    ['Can I see my Chrome bookmarks on the iPhone without Chrome?', '<p>Yes. Import them into ZenMark on the computer, then open ZenMark in Safari or from the home screen.</p>']
  ]
});

const extension = appPage({
  path: '/apps/browser-extension',
  name: 'Chrome, Brave and Edge',
  title: 'Bookmark manager extension for Chrome, Brave and Edge',
  description:
    'The ZenMark extension imports every bookmark from Chrome, Brave or Edge in one click and saves the page you are on to your encrypted library.',
  h1: 'Import every bookmark <em>in one click.</em>',
  lead: 'The ZenMark extension runs in Chrome, Brave, Edge and other Chromium browsers. It reads your bookmark tree once, folders and all, encrypts it in the browser and adds it to your vault.',
  body: `
<h2 id="what-it-does">What the extension does</h2>
<ul>
<li><strong>Imports your bookmarks</strong>, with the folder structure intact. Folders already in ZenMark are reused, so nothing is duplicated.</li>
<li><strong>Keeps importing, if you want.</strong> Turn on automatic import in the options and bookmarks you add in the browser later reach ZenMark on their own, while the vault is unlocked.</li>
<li><strong>Saves the current page</strong> to any folder of your library, from the toolbar.</li>
<li><strong>Searches your library</strong> from the popup, without opening a tab.</li>
</ul>
<p>It does not write into the browser&rsquo;s own bookmarks, and it never touches the pages you visit: no content scripts, no history access.</p>

<h2 id="permissions">Permissions, one by one</h2>
<div class="table-wrap"><table>
<thead><tr><th>Permission</th><th>Why</th></tr></thead>
<tbody>
<tr><td><code>bookmarks</code></td><td>To read your bookmark tree when you ask for an import.</td></tr>
<tr><td><code>activeTab</code></td><td>To read the title and address of the tab you are saving, only when you click.</td></tr>
<tr><td><code>storage</code></td><td>To keep the session and, while the browser is open, the unlocked vault in memory.</td></tr>
<tr><td><code>alarms</code></td><td>To run the automatic import every so often, only if you turn it on.</td></tr>
<tr><td><code>zenmark.one</code></td><td>The only site it talks to. Nothing else.</td></tr>
</tbody></table></div>
<p>The unlocked key lives in the browser&rsquo;s session storage: memory only, cleared when you close the browser, unreachable from web pages.</p>

<h2 id="install">Installing it</h2>
<p>The extension is being prepared for the Chrome Web Store, which also covers Brave, Edge, Opera and Vivaldi. Until the listing is live, you can do the same import with a file: export your bookmarks from the browser (<a href="/guides/export-bookmarks">two clicks, explained here</a>) and drop the HTML file into ZenMark. Folders come through the same way.</p>

<h2 id="first-import">Your first import</h2>
<ol>
<li>Create your vault at <a href="/app">zenmark.one/app</a> first. The extension unlocks a vault, it doesn&rsquo;t create one.</li>
<li>Sign in from the extension with the emailed code, and unlock with your passphrase.</li>
<li>Click <strong>Import bookmarks</strong>. A library of 3,000 bookmarks takes a couple of seconds. If this browser is your main source, you can tick <strong>Replace my vault instead</strong>.</li>
</ol>
<p>Imported twice by mistake? Nothing happens: existing folders and bookmarks are matched, not copied again.</p>
`,
  questions: [
    ['Does it work in Brave?', '<p>Yes. Brave runs Chrome extensions, and the import reads Brave&rsquo;s bookmarks the same way.</p>'],
    ['Is there a Firefox or Safari extension?', '<p>Not yet. From those browsers, import with an HTML file: <a href="/apps/firefox">Firefox</a>, <a href="/apps/safari">Safari</a>.</p>']
  ]
});

const firefox = appPage({
  path: '/apps/firefox',
  name: 'Firefox',
  title: 'Firefox bookmarks on any browser or phone, with ZenMark',
  description:
    'Export your Firefox bookmarks to HTML and open them in ZenMark from Chrome, Safari, Brave or your phone. Encrypted on your device, folders included.',
  h1: 'Take your Firefox bookmarks <em>beyond Firefox.</em>',
  lead: 'Firefox Sync is excellent, as long as every device runs Firefox. When your phone uses Safari or your work laptop runs Chrome, ZenMark keeps your Firefox library one tap away.',
  body: `
<h2 id="export">Export from Firefox</h2>
<ol>
<li>Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>O</kbd> (<kbd>&#8984;</kbd> + <kbd>Shift</kbd> + <kbd>O</kbd> on a Mac) to open the Library window.</li>
<li>Click <strong>Import and Backup</strong>, then <strong>Export Bookmarks to HTML&hellip;</strong></li>
<li>Save the file. It keeps every folder, including the Bookmarks Toolbar and Other Bookmarks.</li>
</ol>
<div class="callout"><p><strong>Not the Backup option.</strong> &ldquo;Backup&hellip;&rdquo; saves a <code>.json</code> file only Firefox understands. Use Export to HTML.</p></div>

<h2 id="import">Import into ZenMark</h2>
<p>Open <a href="/app">zenmark.one/app</a>, open <strong>Settings</strong>, click <strong>Import HTML file</strong> and select the file you saved. The file is read and encrypted in your browser; it is never uploaded as is.</p>

<h2 id="using">Using ZenMark next to Firefox</h2>
<p>There is no Firefox extension yet, so ZenMark lives in a tab. Right-click it and choose <strong>Pin Tab</strong>: it stays open as a small icon on the left, one click away. Firefox bookmarks you add later can go straight into ZenMark with Add bookmark, or in a new export when you do your monthly <a href="/guides/backup-bookmarks">backup</a>.</p>

<h2 id="android">Firefox on Android</h2>
<p>Open zenmark.one/app in Firefox for Android and use <strong>Add to Home screen</strong> from the menu. For the share menu, install it from Chrome instead; <a href="/apps/android">details on the Android page</a>.</p>
`,
  questions: [
    ['Where does Firefox store bookmarks?', '<p>In <code>places.sqlite</code>, inside your profile folder. Open <code>about:profiles</code> and click Open Folder to find it. The <code>bookmarkbackups</code> folder next to it holds Firefox&rsquo;s automatic daily backups.</p>'],
    ['Will my Firefox tags come across?', '<p>Folders, titles and addresses do. Tags and keywords are Firefox-only features and are left out of the import.</p>']
  ]
});

const safari = appPage({
  path: '/apps/safari',
  name: 'Safari',
  title: 'Safari bookmarks on Chrome, Android or Windows with ZenMark',
  description:
    'Export Safari bookmarks from your Mac and open them on Android, Windows or any browser. One encrypted library that also works on your iPhone.',
  h1: 'Safari bookmarks, <em>outside Apple&rsquo;s walls.</em>',
  lead: 'iCloud keeps Safari bookmarks in step across Apple devices. Bring in an Android phone or a Windows PC and they stop at the border. ZenMark opens the same library on all of them.',
  body: `
<h2 id="export">Export from Safari on a Mac</h2>
<ol>
<li>In Safari, open the <strong>File</strong> menu.</li>
<li>Choose <strong>Export</strong>, then <strong>Bookmarks&hellip;</strong></li>
<li>Save <code>Safari Bookmarks.html</code>.</li>
</ol>
<p>Your Favorites, the Bookmarks Menu and every folder go into that one file.</p>

<h2 id="iphone-only">Only have an iPhone?</h2>
<p>Safari on iOS can&rsquo;t export. If bookmarks sync with iCloud, they are also on any Mac signed in to your Apple ID: export from there. On Windows, iCloud for Windows can sync them into Chrome or Edge, and you export from that browser.</p>

<h2 id="import">Import into ZenMark</h2>
<p>Open <a href="/app">zenmark.one/app</a>, open <strong>Settings</strong>, click <strong>Import HTML file</strong> and select the file. It is encrypted in Safari before anything is uploaded.</p>

<h2 id="dock">Keep it in the Dock</h2>
<p>On macOS Sonoma and later, open ZenMark in Safari and choose <strong>File</strong> then <strong>Add to Dock</strong>. It gets its own window and icon, separate from your tabs. On the iPhone, <a href="/apps/iphone">add it to the home screen</a>.</p>
`,
  questions: [
    ['Where are Safari bookmarks stored on a Mac?', '<p>In <code>~/Library/Safari/Bookmarks.plist</code>. It is a binary property list; for moving bookmarks, the HTML export is the easier route.</p>']
  ]
});

export default [hub, android, iphone, extension, firefox, safari];
