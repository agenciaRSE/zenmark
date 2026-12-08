import React, { useState, useEffect, useMemo } from 'react';
import type { Bookmark, Folder } from '../../../types';
import { ShieldCheck, LogOut, Lock, RefreshCw, Folder as FolderIcon, Plus, ChevronRight, ChevronDown, UploadCloud, CheckSquare, Square, Search, Link as LinkIcon, Settings } from 'lucide-react';

/** Bookmark icon derived locally from the hostname: no favicon requests that would leak the vault. */
const SafeFavicon: React.FC<{ url: string }> = ({ url }) => {
  const initial = useMemo(() => {
    try {
      return new URL(url).hostname.replace(/^www\./, '').charAt(0);
    } catch { return ''; }
  }, [url]);
  if (!initial) return <LinkIcon size={14} className="text-zinc-700" />;
  return <span aria-hidden="true" className="w-4 h-4 shrink-0 grid place-items-center text-[10px] font-black uppercase text-zinc-500">{initial}</span>;
};

type View = 'loading' | 'email' | 'code' | 'unlock' | 'import' | 'main';

function send<T = any>(message: unknown): Promise<T> {
  return new Promise((resolve, reject) =>
    chrome.runtime.sendMessage(message, response => (response?.error ? reject(new Error(response.error)) : resolve(response)))
  );
}

const input = 'w-full bg-zinc-900 border border-zinc-700 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-zinc-400';
const primary = 'w-full py-3 bg-white text-black font-bold text-sm rounded-lg flex items-center justify-center gap-2 disabled:opacity-50';

const Popup: React.FC = () => {
  const [view, setView] = useState<View>('loading');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [saveTarget, setSaveTarget] = useState<{ title: string; url: string } | null>(null);
  const [saveFolder, setSaveFolder] = useState('root');

  const showVault = (vault: { bookmarks: Bookmark[]; folders: Folder[] }, hasImportedOnce: boolean) => {
    setBookmarks(vault.bookmarks);
    setFolders(vault.folders);
    setView(hasImportedOnce ? 'main' : 'import');
  };

  useEffect(() => {
    send({ type: 'GET_SESSION' })
      .then(res => {
        if (res.unlocked) showVault(res.vault, res.hasImportedOnce);
        else {
          setEmail(res.email || '');
          setView(res.email ? 'unlock' : 'email');
        }
      })
      .catch(err => { setError(err.message); setView('email'); });
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? bookmarks.filter(b => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)).slice(0, 50) : [];
  }, [bookmarks, query]);

  const FolderTree = ({ parentId, level }: { parentId: string | null; level: number }) => (
    <>
      {folders.filter(f => f.parentId === parentId).map(folder => (
        <div key={folder.id} style={{ marginLeft: `${level * 14}px` }}>
          <button className="w-full flex items-center gap-2 py-1.5 text-left" onClick={() => setExpanded(p => {
            const n = new Set(p);
            n.has(folder.id) ? n.delete(folder.id) : n.add(folder.id);
            return n;
          })}>
            {expanded.has(folder.id) ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            <FolderIcon size={14} />
            <span className="text-sm text-zinc-300 truncate">{folder.name}</span>
          </button>
          {expanded.has(folder.id) && (
            <>
              <FolderTree parentId={folder.id} level={level + 1} />
              {bookmarks.filter(b => b.folderId === folder.id).map(b => <Row key={b.id} b={b} indent={(level + 1) * 14} />)}
            </>
          )}
        </div>
      ))}
    </>
  );

  const Row: React.FC<{ b: Bookmark; indent?: number }> = ({ b, indent = 0 }) => (
    <a href={b.url} target="_blank" rel="noopener noreferrer" style={{ marginLeft: indent }} className="flex items-center gap-2 p-1.5 rounded-md hover:bg-zinc-800">
      <SafeFavicon url={b.url} />
      <span className="text-sm text-zinc-300 truncate">{b.title}</span>
    </a>
  );

  const errorBox = error && <p role="alert" className="text-red-300 text-xs p-2 bg-red-500/10 rounded-md mb-4">{error}</p>;
  const centered = (title: string, subtitle: string, children: React.ReactNode) => (
    <div className="p-6 flex flex-col h-full">
      <div className="text-center mb-6">
        <ShieldCheck size={28} className="mx-auto text-white mb-2" />
        <h1 className="text-lg font-bold text-white">{title}</h1>
        <p className="text-sm text-zinc-400">{subtitle}</p>
      </div>
      {errorBox}
      {children}
    </div>
  );

  switch (view) {
    case 'loading':
      return <div className="flex items-center justify-center h-full bg-black"><RefreshCw size={24} className="animate-spin text-zinc-500" /></div>;

    case 'email':
      return centered('Sign in to ZenMark', 'We email you a code. No password.', (
        <form className="space-y-3" onSubmit={e => { e.preventDefault(); run(async () => { await send({ type: 'START_SIGNIN', payload: { email } }); setView('code'); }); }}>
          <input type="email" required autoFocus placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} className={input} />
          <button disabled={busy} className={primary}>{busy && <RefreshCw size={14} className="animate-spin" />}Email me a code</button>
        </form>
      ));

    case 'code':
      return centered('Check your inbox', `Type the 8-digit code sent to ${email}.`, (
        <form className="space-y-3" onSubmit={e => { e.preventDefault(); run(async () => { await send({ type: 'VERIFY_CODE', payload: { email, code } }); setView('unlock'); }); }}>
          <input required autoFocus inputMode="numeric" autoComplete="one-time-code" placeholder="1234 5678" value={code}
            onChange={e => setCode(e.target.value.replace(/[^\d ]/g, '').slice(0, 9))} className={`${input} text-center text-xl tracking-[0.3em] font-mono`} />
          <button disabled={busy || code.replace(/\D/g, '').length !== 8} className={primary}>{busy && <RefreshCw size={14} className="animate-spin" />}Sign in</button>
          <button type="button" onClick={() => { setView('email'); setCode(''); setError(''); }} className="w-full py-2 text-xs text-zinc-400 hover:text-white">Use another email</button>
        </form>
      ));

    case 'unlock':
      return centered('Unlock your vault', email, (
        <form className="space-y-3" onSubmit={e => {
          e.preventDefault();
          run(async () => {
            const res = await send({ type: 'UNLOCK', payload: { passphrase } });
            setPassphrase('');
            showVault(res.vault, res.hasImportedOnce);
          });
        }}>
          <input type="password" required autoFocus placeholder="Vault passphrase" value={passphrase} onChange={e => setPassphrase(e.target.value)} className={input} />
          <button disabled={busy} className={primary}>{busy && <RefreshCw size={14} className="animate-spin" />}{busy ? 'Decrypting…' : 'Unlock'}</button>
          <p className="text-xs text-zinc-500 text-center">New account or forgot your passphrase? Open <a className="underline" href="https://zenmark.one" target="_blank" rel="noopener noreferrer">zenmark.one</a> first.</p>
          <button type="button" onClick={() => run(async () => { await send({ type: 'LOGOUT' }); setView('email'); })} className="w-full py-2 text-xs text-zinc-400 hover:text-white">Sign out</button>
        </form>
      ));

    case 'import':
      return centered('Bring your bookmarks', 'Copy this browser’s bookmarks into your encrypted vault. Folders already there are reused, nothing is duplicated.', (
        <>
          <button onClick={() => setOverwrite(!overwrite)} className="w-full p-4 bg-zinc-900 border border-zinc-700 rounded-lg mb-4 flex items-start gap-3 text-left">
            {overwrite ? <CheckSquare size={18} className="text-red-300 shrink-0" /> : <Square size={18} className="text-zinc-500 shrink-0" />}
            <span>
              <span className="block font-bold text-white text-sm">Replace my vault instead</span>
              <span className="block text-xs text-zinc-400">Deletes what is in ZenMark now. Only if this browser is your main source.</span>
            </span>
          </button>
          <button disabled={busy} className={primary} onClick={() => run(async () => {
            const res = await send({ type: 'IMPORT_BROWSER_BOOKMARKS', payload: { overwrite } });
            showVault(res.vault, true);
          })}>
            {busy ? <RefreshCw size={14} className="animate-spin" /> : <UploadCloud size={14} />}{busy ? 'Importing…' : 'Import bookmarks'}
          </button>
          <button onClick={() => setView('main')} className="w-full py-3 text-xs text-zinc-400 hover:text-white">Skip for now</button>
        </>
      ));

    case 'main':
      return (
        <div className="flex flex-col h-full bg-black relative">
          <header className="p-3 border-b border-zinc-800 flex items-center gap-2 shrink-0">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input autoFocus placeholder="Search bookmarks" value={query} onChange={e => setQuery(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-zinc-500" />
            </div>
            <button title="Options" aria-label="Options" onClick={() => chrome.runtime.openOptionsPage()} className="p-2 text-zinc-400 hover:text-white"><Settings size={16} /></button>
            <button title="Lock" aria-label="Lock vault" onClick={() => run(async () => { await send({ type: 'LOCK' }); setView('unlock'); })} className="p-2 text-zinc-400 hover:text-white"><Lock size={16} /></button>
            <button title="Sign out" aria-label="Sign out" onClick={() => run(async () => { await send({ type: 'LOGOUT' }); setView('email'); })} className="p-2 text-zinc-400 hover:text-red-400"><LogOut size={16} /></button>
          </header>
          <div className="p-3 flex-1 overflow-y-auto space-y-1">
            {errorBox}
            <button className={`${primary} mb-2`} onClick={async () => {
              const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
              if (tab?.url) { setSaveTarget({ title: tab.title || tab.url, url: tab.url }); setSaveFolder('root'); }
            }}>
              <Plus size={14} /> Save this page
            </button>
            {query ? (
              filtered.length ? filtered.map(b => <Row key={b.id} b={b} />) : <p className="text-sm text-zinc-500 text-center py-6">No bookmarks match “{query}”.</p>
            ) : (
              <>
                <FolderTree parentId={null} level={0} />
                {bookmarks.filter(b => b.folderId === 'root' || !b.folderId).map(b => <Row key={b.id} b={b} />)}
              </>
            )}
          </div>
          {saveTarget && (
            <div className="absolute inset-0 bg-black/80 flex items-center justify-center p-4">
              <div className="bg-zinc-900 border border-zinc-700 p-5 rounded-xl w-full">
                <h3 className="text-white font-bold mb-3">Save to ZenMark</h3>
                <p className="text-xs text-zinc-400 font-mono bg-zinc-800 p-2 rounded-md truncate mb-3">{saveTarget.url}</p>
                <select aria-label="Folder" value={saveFolder} onChange={e => setSaveFolder(e.target.value)} className={`${input} mb-3`}>
                  <option value="root">No folder</option>
                  {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
                <div className="flex gap-2">
                  <button onClick={() => setSaveTarget(null)} className="w-full py-3 text-zinc-300 text-sm font-bold rounded-lg">Cancel</button>
                  <button disabled={busy} className={primary} onClick={() => run(async () => {
                    const res = await send({ type: 'SAVE_BOOKMARK', payload: { ...saveTarget, folderId: saveFolder } });
                    setBookmarks(res.vault.bookmarks);
                    setFolders(res.vault.folders);
                    setSaveTarget(null);
                  })}>{busy ? 'Saving…' : 'Save'}</button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
  }
};

export default Popup;
