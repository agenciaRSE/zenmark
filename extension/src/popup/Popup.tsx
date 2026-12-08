import React, { useState, useEffect, useMemo } from 'react';
import type { Bookmark, Folder } from '../../../types';
import { Check, ChevronDown, ChevronRight, ExternalLink, Folder as FolderIcon, Lock, Search, Settings, Upload } from 'lucide-react';
import { BrandMark, ErrorBox, Field, Spinner, btn, inputClass } from '../../../components/ui';

type View = 'loading' | 'email' | 'code' | 'unlock' | 'import' | 'main';
type Vault = { bookmarks: Bookmark[]; folders: Folder[] };

const APP_URL = 'https://zenmark.one/app';

function send<T = any>(message: unknown): Promise<T> {
  return new Promise((resolve, reject) =>
    chrome.runtime.sendMessage(message, response => {
      if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
      return response?.error ? reject(new Error(response.error)) : resolve(response);
    })
  );
}

const hostOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
};
const sameUrl = (a: string, b: string) => a.replace(/\/$/, '') === b.replace(/\/$/, '');

/** Drawn from the site name on this device: fetching favicons would leak the vault's sites. */
const Monogram: React.FC<{ url: string }> = ({ url }) => (
  <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-raised-2 text-[11px] font-semibold uppercase text-ink">
    {hostOf(url).charAt(0) || '·'}
  </span>
);

const Row: React.FC<{ b: Bookmark; indent?: number; folder?: string }> = ({ b, indent = 0, folder }) => (
  <li>
    <a href={b.url} target="_blank" rel="noopener noreferrer" style={{ paddingLeft: 8 + indent }}
      className="flex min-h-11 items-center gap-2.5 rounded-lg pr-2 hover:bg-ink/[0.05]">
      <Monogram url={b.url} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-ink">{b.title}</span>
        <span className="block truncate font-mono text-[11px] text-faint">{hostOf(b.url)}{folder && <span className="font-sans"> · in {folder}</span>}</span>
      </span>
    </a>
  </li>
);

/** Sign-in and unlock screens: brand on top, one form. */
const Screen: React.FC<{ title: string; children: React.ReactNode; lead?: React.ReactNode; footer?: React.ReactNode }> = ({ title, lead, children, footer }) => (
  <div className="enter flex h-full flex-col px-6 pb-5 pt-6">
    <BrandMark className="mb-6 h-8 w-auto self-start" />
    <h1 className="font-serif text-[2rem] leading-[1.05] text-ink text-balance">{title}</h1>
    {lead && <p className="mb-6 mt-2 text-sm text-mute text-pretty">{lead}</p>}
    <div className="flex-1">{children}</div>
    {footer && <div className="pt-4 text-center text-xs text-faint">{footer}</div>}
  </div>
);

const Popup: React.FC = () => {
  const [view, setView] = useState<View>('loading');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [vault, setVault] = useState<Vault>({ bookmarks: [], folders: [] });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<{ title: string; url: string } | null>(null);
  const [saveFolder, setSaveFolder] = useState('root');
  const [justSaved, setJustSaved] = useState(false);

  const showVault = (next: Vault, hasImportedOnce: boolean) => {
    setVault(next);
    setView(hasImportedOnce ? 'main' : 'import');
  };

  useEffect(() => {
    send({ type: 'GET_SESSION' })
      .then(res => {
        if (res.unlocked) showVault(res.vault, res.hasImportedOnce);
        else { setEmail(res.email || ''); setView(res.email ? 'unlock' : 'email'); }
      })
      .catch(err => { setError(err.message); setView('email'); });
    // activeTab: the page the popup was opened on, and nothing else.
    chrome.tabs.query({ active: true, currentWindow: true }).then(([t]) => {
      if (t?.url && /^https?:/.test(t.url)) setTab({ title: t.title || t.url, url: t.url });
    });
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  };

  const folderName = useMemo(() => new Map(vault.folders.map(f => [f.id, f.name])), [vault.folders]);
  const saved = tab ? vault.bookmarks.find(b => sameUrl(b.url, tab.url)) : undefined;

  const q = query.trim().toLowerCase();
  const results = useMemo(
    () => (q ? vault.bookmarks.filter(b => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)).slice(0, 50) : []),
    [vault.bookmarks, q]
  );

  const tree = (parentId: string | null, level: number): React.ReactNode =>
    vault.folders.filter(f => (!f.parentId || f.parentId === 'root' ? null : f.parentId) === parentId).map(folder => {
      const open = expanded.has(folder.id);
      const count = vault.bookmarks.filter(b => b.folderId === folder.id).length;
      return (
        <li key={folder.id}>
          <button
            aria-expanded={open}
            onClick={() => setExpanded(p => { const n = new Set(p); n.has(folder.id) ? n.delete(folder.id) : n.add(folder.id); return n; })}
            style={{ paddingLeft: 8 + level * 14 }}
            className="press flex min-h-10 w-full items-center gap-2 rounded-lg pr-2 text-left text-mute hover:bg-ink/[0.05] hover:text-ink"
          >
            {open ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
            <FolderIcon size={15} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-sm">{folder.name}</span>
            <span className="text-xs tabular-nums text-faint">{count || ''}</span>
          </button>
          {open && (
            <ul>
              {tree(folder.id, level + 1)}
              {vault.bookmarks.filter(b => b.folderId === folder.id).map(b => <Row key={b.id} b={b} indent={(level + 1) * 14 + 4} />)}
            </ul>
          )}
        </li>
      );
    });

  const signOut = () => run(async () => { await send({ type: 'LOGOUT' }); setEmail(''); setView('email'); });

  switch (view) {
    case 'loading':
      return <div className="flex h-full items-center justify-center text-mute" role="status" aria-label="Loading"><Spinner size={20} /></div>;

    case 'email':
      return (
        <Screen title="Sign in to ZenMark" lead="No password. We email you an 8-digit code."
          footer={<>New here? The same email creates your account.</>}>
          {error && <ErrorBox message={error} />}
          <form className="space-y-4" onSubmit={e => { e.preventDefault(); run(async () => { await send({ type: 'START_SIGNIN', payload: { email: email.trim() } }); setView('code'); }); }}>
            <Field label="Email" type="email" required autoFocus autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} />
            <button disabled={busy} className={`${btn.primary} w-full`}>{busy && <Spinner />}{busy ? 'Sending…' : 'Email me a code'}</button>
          </form>
        </Screen>
      );

    case 'code':
      return (
        <Screen title="Check your inbox" lead={<>Type the code we sent to <span className="break-all text-ink">{email}</span>.</>}
          footer={<button onClick={() => { setView('email'); setCode(''); setError(''); }} className={btn.quiet}>Use another email</button>}>
          {error && <ErrorBox message={error} />}
          <form className="space-y-4" onSubmit={e => { e.preventDefault(); run(async () => { await send({ type: 'VERIFY_CODE', payload: { email: email.trim(), code } }); setView('unlock'); }); }}>
            <Field label="8-digit code" required autoFocus inputMode="numeric" autoComplete="one-time-code" placeholder="1234 5678" value={code}
              onChange={e => setCode(e.target.value.replace(/[^\d ]/g, '').slice(0, 9))}
              className="text-center font-mono text-xl tracking-[0.3em] tabular-nums" hint="The code expires in 15 minutes." />
            <button disabled={busy || code.replace(/\D/g, '').length !== 8} className={`${btn.primary} w-full`}>{busy && <Spinner />}{busy ? 'Checking…' : 'Sign in'}</button>
          </form>
        </Screen>
      );

    case 'unlock':
      return (
        <Screen title="Unlock your vault" lead={<>Signed in as <span className="break-all text-ink">{email}</span>.</>}
          footer={<>No vault yet, or forgot your passphrase? <a className="text-mute underline underline-offset-4 hover:text-ink" href={APP_URL} target="_blank" rel="noopener noreferrer">Open ZenMark</a><br /><button onClick={signOut} className={`${btn.quiet} mt-1 min-h-9`}>Sign out</button></>}>
          {error && <ErrorBox message={error} />}
          <form className="space-y-4" onSubmit={e => {
            e.preventDefault();
            run(async () => {
              const res = await send({ type: 'UNLOCK', payload: { passphrase } });
              setPassphrase('');
              showVault(res.vault, res.hasImportedOnce);
            });
          }}>
            <Field label="Vault passphrase" type="password" required autoFocus autoComplete="current-password" value={passphrase} onChange={e => setPassphrase(e.target.value)} />
            <button disabled={busy} className={`${btn.primary} w-full`}>{busy && <Spinner />}{busy ? 'Decrypting…' : 'Unlock'}</button>
          </form>
        </Screen>
      );

    case 'import':
      return (
        <Screen title="Bring your bookmarks" lead="Copy this browser’s bookmarks and folders into your vault. They are encrypted before they leave the browser."
          footer={<button onClick={() => setView('main')} className={btn.quiet}>Skip for now</button>}>
          {error && <ErrorBox message={error} />}
          <fieldset className="mb-5 space-y-2">
            <legend className="sr-only">How to import</legend>
            {[
              { value: false, title: 'Add to my vault', text: 'Keeps what is there. Duplicates are skipped.' },
              { value: true, title: 'Replace my vault', text: 'Deletes what is in ZenMark now.' },
            ].map(o => (
              <label key={String(o.value)} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${overwrite === o.value ? (o.value ? 'border-danger/50 bg-danger/[0.06]' : 'border-jade/40 bg-jade/[0.05]') : 'border-line-strong hover:border-ink/40'}`}>
                <input type="radio" name="mode" checked={overwrite === o.value} onChange={() => setOverwrite(o.value)} className={`mt-0.5 size-4 shrink-0 ${o.value ? 'accent-[#f2a7a0]' : 'accent-[#8fdcb8]'}`} />
                <span><span className={`block text-sm font-medium ${o.value && overwrite ? 'text-danger' : 'text-ink'}`}>{o.title}</span><span className="block text-xs text-mute">{o.text}</span></span>
              </label>
            ))}
          </fieldset>
          <button disabled={busy} className={`${overwrite ? btn.danger : btn.primary} w-full`} onClick={() => run(async () => {
            const res = await send({ type: 'IMPORT_BROWSER_BOOKMARKS', payload: { overwrite } });
            showVault(res.vault, true);
          })}>
            {busy ? <Spinner /> : <Upload size={16} aria-hidden="true" />}{busy ? 'Encrypting…' : overwrite ? 'Replace my vault' : 'Import bookmarks'}
          </button>
        </Screen>
      );

    case 'main':
      return (
        <div className="flex h-full flex-col">
          <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line pl-4 pr-2">
            <a href={APP_URL} target="_blank" rel="noopener noreferrer" className="mr-auto flex items-center gap-2 rounded-lg text-ink" title="Open ZenMark">
              <BrandMark className="h-5 w-auto" />
              <span className="font-serif text-xl leading-none">ZenMark</span>
              <ExternalLink size={12} className="text-faint" aria-hidden="true" />
            </a>
            <button aria-label="Settings" title="Settings" onClick={() => chrome.runtime.openOptionsPage()} className={btn.icon}><Settings size={17} /></button>
            <button aria-label="Lock vault" title="Lock vault" onClick={() => run(async () => { await send({ type: 'LOCK' }); setView('unlock'); })} className={btn.icon}><Lock size={17} /></button>
          </header>

          {tab && (
            <section aria-label="This page" className="shrink-0 border-b border-line p-3">
              {saved ? (
                <div className="flex items-center gap-3 rounded-xl border border-jade/30 bg-jade/[0.05] px-3 py-2.5">
                  <Check size={16} className="shrink-0 text-jade" aria-hidden="true" />
                  <p className="min-w-0 flex-1 text-sm text-ink" role="status">
                    {justSaved ? 'Saved and encrypted' : 'This page is in your vault'}
                    <span className="block truncate text-xs text-mute">{saved.folderId !== 'root' && folderName.get(saved.folderId) ? `In ${folderName.get(saved.folderId)}` : 'In All bookmarks'}</span>
                  </p>
                </div>
              ) : (
                <form className="flex flex-col gap-2" onSubmit={e => {
                  e.preventDefault();
                  run(async () => {
                    const res = await send({ type: 'SAVE_BOOKMARK', payload: { ...tab, folderId: saveFolder } });
                    setVault(res.vault);
                    setJustSaved(true);
                  });
                }}>
                  <div className="flex items-center gap-2.5 px-1">
                    <Monogram url={tab.url} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{tab.title}</span>
                      <span className="block truncate font-mono text-[11px] text-faint">{hostOf(tab.url)}</span>
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <label htmlFor="save-folder" className="sr-only">Folder</label>
                    <select id="save-folder" value={saveFolder} onChange={e => setSaveFolder(e.target.value)}
                      className={`${inputClass} min-h-11 min-w-0 flex-1 rounded-full px-4 text-sm`}>
                      <option value="root">No folder</option>
                      {vault.folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                    <button disabled={busy} className={btn.primary}>{busy && <Spinner />}Save page</button>
                  </div>
                </form>
              )}
            </section>
          )}

          <div className="shrink-0 px-3 pt-3">
            {error && <ErrorBox message={error} />}
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" aria-hidden="true" />
              <input type="search" aria-label="Search bookmarks" placeholder={`Search ${vault.bookmarks.length.toLocaleString('en')} bookmarks`}
                value={query} onChange={e => setQuery(e.target.value)}
                className="h-10 w-full rounded-full border border-line-strong bg-canvas pl-10 pr-4 text-sm text-ink placeholder:text-faint outline-none focus:border-ink/50 focus-visible:outline-none" />
            </div>
          </div>

          <div className="pane flex-1 overflow-y-auto p-2">
            {q ? (
              results.length
                ? <ul>{results.map(b => <Row key={b.id} b={b} folder={folderName.get(b.folderId)} />)}</ul>
                : <p className="py-10 text-center text-sm text-mute">Nothing matches “{query.trim()}”.</p>
            ) : vault.bookmarks.length || vault.folders.length ? (
              <ul>
                {tree(null, 0)}
                {vault.bookmarks.filter(b => !b.folderId || b.folderId === 'root').map(b => <Row key={b.id} b={b} />)}
              </ul>
            ) : (
              <div className="px-4 py-8 text-center">
                <p className="font-serif text-2xl text-ink">Your vault is empty</p>
                <p className="mt-1 text-sm text-mute">Save this page, or import this browser’s bookmarks.</p>
                <button onClick={() => setView('import')} className={`${btn.ghost} mt-4`}><Upload size={16} aria-hidden="true" /> Import bookmarks</button>
              </div>
            )}
          </div>
        </div>
      );
  }
};

export default Popup;
