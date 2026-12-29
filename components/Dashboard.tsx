import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Bookmark, Folder, User, DashboardView } from '../types';
import {
  Plus, Search, LogOut, Trash2, Folder as FolderIcon, FolderPlus, X, Settings, Lock, Pencil,
  ChevronRight, ChevronDown, Menu, Library, Upload, Download, AlertTriangle, Puzzle,
} from 'lucide-react';
import { sanitizeString, sanitizeUrl, parseNetscapeHTML, generateNetscapeHTML } from '../lib/security';
import ImportModal from './ImportModal';
import { mergeImport } from '../lib/vault-sync';
import type { SaveStatus } from '../lib/vault-saves';
import { BrandLogo, Field, Modal, Monogram, Toast, btn, hostOf, inputClass } from './ui';

interface DashboardProps {
  user: User;
  onLogout: () => void;
  onLock: () => void;
  onChangePassphrase: (newPassphrase: string) => Promise<void>;
  onDeleteAccount: (confirmEmail: string) => Promise<void>;
  bookmarks: Bookmark[];
  setBookmarks: React.Dispatch<React.SetStateAction<Bookmark[]>>;
  folders: Folder[];
  setFolders: React.Dispatch<React.SetStateAction<Folder[]>>;
  syncStatus: SaveStatus;
  /** A page shared to the installed app (Web Share Target), waiting to be saved. */
  share?: { title: string; url: string } | null;
  onShareHandled?: () => void;
}

const clip = (text: string, max = 40) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;

/** Every folder under `id`, including itself. */
const subtreeOf = (folders: Folder[], id: string): Set<string> => {
  const ids = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const f of folders) if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) { ids.add(f.id); grew = true; }
  }
  return ids;
};

/** Change the vault passphrase. The recovery key keeps working. */
const PassphraseForm: React.FC<{ onSubmit: (p: string) => Promise<void> }> = ({ onSubmit }) => {
  const [value, setValue] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const short = value.length > 0 && value.length < 10;
  const mismatch = confirm.length > 0 && confirm !== value;
  return (
    <form
      className="space-y-4"
      onSubmit={async e => {
        e.preventDefault();
        if (value.length < 10 || value !== confirm) return;
        setBusy(true);
        setError('');
        try {
          await onSubmit(value);
          setValue('');
          setConfirm('');
        } catch (err: any) {
          setError(err.message || 'Could not change the passphrase.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field label="New passphrase" type="password" autoComplete="new-password" value={value} onChange={e => setValue(e.target.value)}
        hint={short ? `${10 - value.length} more characters.` : 'At least 10 characters.'} hintTone={short ? 'warn' : 'mute'} />
      <Field label="Repeat new passphrase" type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)}
        hint={mismatch ? 'The two passphrases do not match yet.' : error || undefined} hintTone="warn" />
      <button type="submit" disabled={busy || value.length < 10 || value !== confirm} className={`${btn.primary} max-md:w-full`}>
        {busy ? 'Saving…' : 'Change passphrase'}
      </button>
    </form>
  );
};

/** Deleting asks for the email typed out: no accidental clicks, no browser confirm(). */
const DeleteAccount: React.FC<{ email: string; onDelete: (email: string) => Promise<void> }> = ({ email, onDelete }) => {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const matches = typed.trim().toLowerCase() === email.toLowerCase();
  return (
    <div className="space-y-4">
      <Field label={`Type ${email} to confirm`} value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" spellCheck={false}
        hint={error || undefined} hintTone="warn" />
      <button
        disabled={!matches || busy}
        onClick={async () => {
          setBusy(true);
          setError('');
          try {
            await onDelete(typed.trim());
          } catch (err: any) {
            setError(err.message || 'Could not delete the account.');
            setBusy(false);
          }
        }}
        className={`${btn.danger} max-md:w-full`}
      >
        {busy ? 'Deleting…' : 'Delete my account and vault'}
      </button>
    </div>
  );
};

const SettingsSection: React.FC<{ title: string; description: string; children: React.ReactNode; tone?: 'danger' }> = ({ title, description, children, tone }) => (
  <section className="grid gap-6 border-t border-line py-10 first:border-t-0 first:pt-0 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-10">
    <div>
      <h2 className={`text-xl font-semibold tracking-[-0.03em] leading-tight ${tone === 'danger' ? 'text-danger' : 'text-ink'}`}>{title}</h2>
      <p className="mt-2 text-sm text-mute text-pretty">{description}</p>
    </div>
    <div className="min-w-0">{children}</div>
  </section>
);

type Undo = { message: string; undo?: () => void } | null;

const Dashboard: React.FC<DashboardProps> = ({
  user, onLogout, onLock, onChangePassphrase, onDeleteAccount, bookmarks, setBookmarks, folders, setFolders, syncStatus,
  share, onShareHandled,
}) => {
  const [activeFolderId, setActiveFolderId] = useState<string>('root');
  const [searchQuery, setSearchQuery] = useState('');
  const [view, setView] = useState<DashboardView>('vault');
  const [navOpen, setNavOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<Undo>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const openMenuRef = useRef<HTMLButtonElement>(null);
  const closeMenuRef = useRef<HTMLButtonElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const [importContent, setImportContent] = useState<string | null>(null);

  // One dialog at a time: add, edit or new folder.
  const [dialog, setDialog] = useState<
    | { kind: 'add'; title: string; url: string; folderId: string }
    | { kind: 'edit-bookmark'; id: string; title: string; url: string }
    | { kind: 'edit-folder'; id: string; name: string }
    | { kind: 'new-folder'; name: string }
    | null
  >(null);
  const closeDialog = React.useCallback(() => setDialog(null), []);

  // Open "Add bookmark" prefilled with a page shared from another app.
  useEffect(() => {
    if (!share) return;
    setView('vault');
    setDialog({ kind: 'add', title: share.title, url: share.url, folderId: 'root' });
    onShareHandled?.();
  }, [share, onShareHandled]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!navOpen) return;
    const frame = requestAnimationFrame(() => closeMenuRef.current?.focus({ preventScroll: true }));
    const desktop = matchMedia('(min-width: 64rem)');
    const onResize = () => { if (desktop.matches) setNavOpen(false); };
    desktop.addEventListener('change', onResize);
    return () => {
      cancelAnimationFrame(frame);
      desktop.removeEventListener('change', onResize);
      openMenuRef.current?.focus({ preventScroll: true });
    };
  }, [navOpen]);

  useEffect(() => {
    paneRef.current?.scrollTo(0, 0);
  }, [view, activeFolderId]);

  // Wait for the search field to mount when coming from settings.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialog || importContent !== null || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape' && navOpen) setNavOpen(false);
      const typing = (e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable]');
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setNavOpen(false);
        setView('vault');
        requestAnimationFrame(() => {
          const field = searchRef.current?.offsetWidth ? searchRef.current : mobileSearchRef.current;
          field?.focus();
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, importContent, navOpen]);

  const countIn = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of bookmarks) counts.set(b.folderId, (counts.get(b.folderId) || 0) + 1);
    return counts;
  }, [bookmarks]);
  const folderById = useMemo(() => new Map(folders.map(f => [f.id, f])), [folders]);

  const go = (folderId: string) => {
    setActiveFolderId(folderId);
    setView('vault');
    setSearchQuery('');
    setNavOpen(false);
  };

  const q = searchQuery.trim().toLowerCase();
  const foldersInView = useMemo(() => {
    if (view !== 'vault') return [];
    if (q) return folders.filter(f => f.name.toLowerCase().includes(q));
    return folders.filter(f => (activeFolderId === 'root' ? !f.parentId || f.parentId === 'root' : f.parentId === activeFolderId));
  }, [folders, activeFolderId, q, view]);

  const bookmarksInView = useMemo(() => {
    if (view !== 'vault') return [];
    if (q) return bookmarks.filter(b => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q));
    return bookmarks.filter(b => b.folderId === activeFolderId);
  }, [bookmarks, activeFolderId, q, view]);

  /** Trail from the top level down to the open folder. */
  const trail = useMemo(() => {
    const path: Folder[] = [];
    let f = folderById.get(activeFolderId);
    while (f && path.length < 32) { path.unshift(f); f = f.parentId ? folderById.get(f.parentId) : undefined; }
    return path;
  }, [activeFolderId, folderById]);

  const title = view === 'settings' ? 'Settings' : q ? 'Search' : trail.at(-1)?.name || 'All bookmarks';

  const saveDialog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dialog) return;
    if (dialog.kind === 'add') {
      const url = sanitizeUrl(dialog.url.trim());
      if (!url) return;
      const name = sanitizeString(dialog.title.trim()) || hostOf(url) || url;
      setBookmarks(prev => [...prev, { id: crypto.randomUUID(), title: name, url, folderId: dialog.folderId, createdAt: Date.now() }]);
    } else if (dialog.kind === 'edit-bookmark') {
      const url = sanitizeUrl(dialog.url.trim());
      if (!url) return;
      setBookmarks(prev => prev.map(b => (b.id === dialog.id ? { ...b, title: sanitizeString(dialog.title.trim()) || hostOf(url), url } : b)));
    } else if (dialog.kind === 'edit-folder') {
      if (!dialog.name.trim()) return;
      setFolders(prev => prev.map(f => (f.id === dialog.id ? { ...f, name: sanitizeString(dialog.name.trim()) } : f)));
    } else {
      if (!dialog.name.trim()) return;
      const parentId = activeFolderId === 'root' ? null : activeFolderId;
      setFolders(prev => [...prev, { id: crypto.randomUUID(), name: sanitizeString(dialog.name.trim()), parentId, createdAt: Date.now() }]);
      if (parentId) setExpanded(prev => new Set(prev).add(parentId));
    }
    setDialog(null);
  };

  // Deleting is instant and undoable, rather than asking first.
  const deleteBookmark = (b: Bookmark) => {
    const at = bookmarks.findIndex(x => x.id === b.id);
    setBookmarks(prev => prev.filter(x => x.id !== b.id));
    // Undo puts it back where it was, not at the end.
    setToast({ message: `Deleted “${clip(b.title)}”`, undo: () => setBookmarks(prev => [...prev.slice(0, at), b, ...prev.slice(at)]) });
  };

  const deleteFolder = (folder: Folder) => {
    const ids = subtreeOf(folders, folder.id);
    const goneFolders = folders.filter(f => ids.has(f.id));
    const goneBookmarks = bookmarks.filter(b => ids.has(b.folderId));
    setFolders(prev => prev.filter(f => !ids.has(f.id)));
    setBookmarks(prev => prev.filter(b => !ids.has(b.folderId)));
    if (ids.has(activeFolderId)) setActiveFolderId(folder.parentId || 'root');
    setToast({
      message: `Deleted “${clip(folder.name, 28)}”${goneBookmarks.length ? ` and ${plural(goneBookmarks.length, 'bookmark')}` : ''}`,
      undo: () => { setFolders(prev => [...prev, ...goneFolders]); setBookmarks(prev => [...prev, ...goneBookmarks]); },
    });
  };

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = e => setImportContent(e.target?.result as string);
      reader.readAsText(file);
    }
    // Reset the input so the same file can be picked again.
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConfirmImport = (isOverwrite: boolean) => {
    if (!importContent) return;
    let imported: ReturnType<typeof parseNetscapeHTML>;
    try {
      imported = parseNetscapeHTML(importContent);
    } catch (err) {
      // The modal has already shown why; back out instead of touching the tree.
      console.error('Import failed', err);
      setImportContent(null);
      return;
    }
    if (isOverwrite) {
      setBookmarks(imported.bookmarks);
      setFolders(imported.folders);
    } else {
      const merged = mergeImport({ bookmarks, folders }, imported);
      setBookmarks(merged.bookmarks);
      setFolders(merged.folders);
    }
    setImportContent(null);
    setView('vault');
    go('root');
    setToast({ message: `Imported ${plural(imported.bookmarks.length, 'bookmark')}.` });
  };

  const handleExport = () => {
    const url = URL.createObjectURL(new Blob([generateNetscapeHTML(bookmarks, folders)], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `zenmark_export_${new Date().toISOString().split('T')[0]}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const navItem = (active: boolean) =>
    `press flex w-full min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm ${active ? 'bg-jade/[0.09] font-medium text-jade' : 'text-body hover:bg-ink/[0.04] hover:text-ink'}`;

  const folderNode = (folder: Folder, level: number): React.ReactNode => {
    const children = folders.filter(f => f.parentId === folder.id);
    const open = expanded.has(folder.id);
    const active = view === 'vault' && !q && activeFolderId === folder.id;
    return (
      <li key={folder.id}>
        <div className="flex items-center" style={{ paddingLeft: level * 14 }}>
          {children.length > 0 ? (
            <button
              onClick={() => setExpanded(prev => { const n = new Set(prev); n.has(folder.id) ? n.delete(folder.id) : n.add(folder.id); return n; })}
              aria-label={`${open ? 'Collapse' : 'Expand'} ${folder.name}`} aria-expanded={open}
              className="press flex size-7 shrink-0 items-center justify-center rounded-md text-faint hover:text-ink"
            >
              {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          ) : <span className="w-7 shrink-0" />}
          <button onClick={() => go(folder.id)} aria-current={active ? 'page' : undefined} className={`${navItem(active)} min-w-0 flex-1 pl-2`}>
            <FolderIcon size={15} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{folder.name}</span>
            <span className="text-xs tabular-nums text-faint">{countIn.get(folder.id) || ''}</span>
          </button>
        </div>
        {open && children.length > 0 && <ul>{children.map(c => folderNode(c, level + 1))}</ul>}
      </li>
    );
  };

  const empty = bookmarks.length === 0 && folders.length === 0;
  const nothingHere = foldersInView.length === 0 && bookmarksInView.length === 0;
  const rowActions = 'flex shrink-0 items-center gap-0.5 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity';

  return (
    <div className="relative flex h-dvh overflow-hidden bg-canvas text-body">
      {navOpen && <div className="enter-fade fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" onClick={() => setNavOpen(false)} aria-hidden="true" />}

      <aside
        id="library-nav" aria-label="Library"
        className={`drawer fixed inset-y-0 left-0 z-50 flex w-72 max-w-[90%] flex-col border-r border-line bg-raised lg:visible lg:static lg:w-64 lg:translate-x-0 ${navOpen ? 'translate-x-0' : 'invisible -translate-x-full'}`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-5 sm:h-[4.75rem]">
          <a href="/" className="rounded-lg"><BrandLogo /></a>
          <button ref={closeMenuRef} onClick={() => setNavOpen(false)} aria-label="Close menu" className={`${btn.icon} lg:hidden`}><X size={18} /></button>
        </div>

        <nav className="pane flex-1 overflow-y-auto px-3 pb-4">
          <button onClick={() => go('root')} aria-current={view === 'vault' && !q && activeFolderId === 'root' ? 'page' : undefined}
            className={navItem(view === 'vault' && !q && activeFolderId === 'root')}>
            <Library size={16} className="shrink-0" aria-hidden="true" />
            <span className="flex-1">All bookmarks</span>
            <span className="text-xs tabular-nums text-faint">{bookmarks.length || ''}</span>
          </button>

          <div className="mb-1 mt-6 flex items-center justify-between pl-3 pr-1">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-faint">Folders</h2>
            <button onClick={() => setDialog({ kind: 'new-folder', name: '' })} aria-label="New folder" className={`${btn.icon} size-8`}><Plus size={16} /></button>
          </div>
          {folders.some(f => !f.parentId || f.parentId === 'root') ? (
            <ul className="space-y-0.5">{folders.filter(f => !f.parentId || f.parentId === 'root').map(f => folderNode(f, 0))}</ul>
          ) : (
            <p className="px-3 text-sm text-faint">No folders yet.</p>
          )}
        </nav>

        <div className="space-y-0.5 border-t border-line p-3 pb-5">
          <button onClick={() => { setView('settings'); setNavOpen(false); }} aria-current={view === 'settings' ? 'page' : undefined} className={navItem(view === 'settings')}>
            <Settings size={16} aria-hidden="true" /> Settings
          </button>
          <button onClick={onLock} className={navItem(false)}><Lock size={16} aria-hidden="true" /> Lock vault</button>
          <button onClick={onLogout} className={navItem(false)}><LogOut size={16} aria-hidden="true" /> Sign out</button>
          <p className="flex items-center gap-2 px-3 pt-2 text-xs text-faint" aria-live="polite">
            <span className={`size-1.5 rounded-full ${syncStatus === 'saving' ? 'animate-pulse bg-[#f0c27a]' : syncStatus === 'unsaved' ? 'bg-danger' : 'bg-jade'}`} aria-hidden="true" />
            {syncStatus === 'saving' ? 'Encrypting and saving…' : syncStatus === 'unsaved' ? 'Unsaved changes' : 'Encrypted and saved'}
          </p>
        </div>
      </aside>

      <main inert={navOpen} className="flex min-w-0 flex-1 flex-col">
        <header className="shrink-0 overflow-hidden border-b border-line [scrollbar-width:thin] [scrollbar-gutter:stable_both-edges]">
          <div className="vault-wrap flex h-16 items-center gap-3 sm:h-[4.75rem] sm:gap-4">
            <button ref={openMenuRef} onClick={() => setNavOpen(true)} aria-label="Open menu" aria-controls="library-nav" aria-expanded={navOpen} className={`${btn.icon} -ml-2 lg:hidden`}><Menu size={20} /></button>
            <div className="min-w-0 flex-1">
              {view === 'vault' && !q && trail.length > 0 && (
                <nav aria-label="Folder path" className="hidden truncate text-xs text-faint sm:block">
                  <button onClick={() => go('root')} className="rounded hover:text-ink">All bookmarks</button>
                  {trail.slice(0, -1).map(f => (
                    <React.Fragment key={f.id}> <span aria-hidden="true">/</span> <button onClick={() => go(f.id)} className="rounded hover:text-ink">{f.name}</button></React.Fragment>
                  ))}
                </nav>
              )}
              <h1 className="truncate text-xl font-semibold leading-tight tracking-[-0.04em] text-ink sm:text-2xl">{title}</h1>
            </div>
            {view === 'vault' && (
              <>
                <div className="relative hidden md:block">
                  <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" aria-hidden="true" />
                  <input
                    ref={searchRef} type="search" aria-label="Search bookmarks" placeholder="Search"
                    value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Escape') { setSearchQuery(''); e.currentTarget.blur(); } }}
                    className="h-11 w-[clamp(12rem,23vw,21rem)] rounded-lg border border-line-strong bg-raised pl-10 pr-10 text-sm text-ink placeholder:text-faint outline-none transition-colors focus:border-jade/80 focus:ring-3 focus:ring-jade/10 focus-visible:outline-none"
                  />
                  {!searchQuery && <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-line-strong px-1.5 font-mono text-[11px] text-faint">/</kbd>}
                </div>
                <button
                  onClick={() => setDialog({ kind: 'add', title: '', url: '', folderId: q ? 'root' : activeFolderId })}
                  aria-label="Add bookmark" className={`${btn.primary} shrink-0 max-sm:size-11 max-sm:px-0`}
                >
                  <Plus size={18} aria-hidden="true" /><span className="max-sm:hidden">Add bookmark</span>
                </button>
              </>
            )}
          </div>
        </header>

        <div ref={paneRef} className="pane flex-1 overflow-y-auto [scrollbar-gutter:stable_both-edges]">
          <div className="vault-wrap py-5 sm:py-8 lg:py-10">
            {view === 'vault' && (
              <div className="relative mb-6 md:hidden">
                <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-faint" aria-hidden="true" />
                <input ref={mobileSearchRef} type="search" aria-label="Search bookmarks" placeholder="Search bookmarks" onKeyDown={e => { if (e.key === 'Escape') { setSearchQuery(''); e.currentTarget.blur(); } }}
                  value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                  className={`${inputClass} pl-11`} />
              </div>
            )}

            {view === 'vault' && empty && (
              <div className="enter mx-auto max-w-md pb-10 text-center sm:py-6">
                <img src="/vault.webp" width="1254" height="1254" alt="" className="vault-illustration mx-auto mb-3 w-40 sm:w-52" />
                <h2 className="text-3xl font-semibold leading-tight tracking-[-0.045em] text-ink">Your vault is ready</h2>
                <p className="mt-3 text-mute text-pretty">Everything you add is encrypted on this device before it is saved. Start with one link, or bring the bookmarks you already have.</p>
                <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                  <button onClick={() => setDialog({ kind: 'add', title: '', url: '', folderId: 'root' })} className={btn.primary}><Plus size={16} aria-hidden="true" /> Add a bookmark</button>
                  <button onClick={() => fileInputRef.current?.click()} className={btn.ghost}><Upload size={16} aria-hidden="true" /> Import a file</button>
                </div>
                <p className="mt-8 text-sm text-faint">
                  On Chrome, Brave or Edge? <a href="/apps/browser-extension" className="text-mute underline decoration-line-strong underline-offset-4 hover:text-ink hover:decoration-jade">The extension</a> imports everything in one click.
                </p>
              </div>
            )}

            {view === 'vault' && !empty && nothingHere && (
              <div className="py-16 text-center">
                <p className="wrap-anywhere text-2xl font-semibold tracking-[-0.035em] text-ink">{q ? `Nothing matches “${clip(searchQuery.trim(), 30)}”` : 'This folder is empty'}</p>
                <p className="mt-2 text-sm text-mute">{q ? 'Search looks at titles and addresses.' : 'Add a bookmark here, or move one in by editing it.'}</p>
                {q && <button onClick={() => setSearchQuery('')} className={`${btn.ghost} mt-6`}>Clear search</button>}
              </div>
            )}

            {view === 'vault' && foldersInView.length > 0 && (
              <section aria-label="Folders" className="mb-8">
                {q && <h2 className="mb-3 text-xs font-medium text-faint">Folders</h2>}
                <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {foldersInView.map(folder => (
                    <li key={folder.id} className="group relative flex items-center gap-3 rounded-xl border border-line bg-raised px-3 py-2.5 transition-colors hover:border-line-strong">
                      <FolderIcon size={18} className="ml-1 shrink-0 text-jade" aria-hidden="true" />
                      <button onClick={() => go(folder.id)} className="min-w-0 flex-1 text-left before:absolute before:inset-0 before:rounded-xl before:content-['']">
                        <span className="block text-sm font-medium text-ink max-sm:line-clamp-2 max-sm:wrap-anywhere sm:truncate">{folder.name}</span>
                        <span className="block text-xs text-faint">{plural(countIn.get(folder.id) || 0, 'bookmark')}</span>
                      </button>
                      <div className={`relative ${rowActions}`}>
                        <button onClick={() => setDialog({ kind: 'edit-folder', id: folder.id, name: folder.name })} aria-label={`Rename ${folder.name}`} className={`${btn.icon} size-9`}><Pencil size={15} /></button>
                        <button onClick={() => deleteFolder(folder)} aria-label={`Delete ${folder.name}`} className={`${btn.icon} size-9 hover:text-danger`}><Trash2 size={15} /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {view === 'vault' && bookmarksInView.length > 0 && (
              <section aria-label="Bookmarks">
                <div className="mb-3 flex items-baseline justify-between">
                  <h2 className="text-xs font-medium text-faint">{plural(bookmarksInView.length, 'bookmark')}</h2>
                </div>
                <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-raised">
                  {bookmarksInView.map(b => (
                    <li key={b.id} className="group relative flex items-center gap-3 px-3 py-3 transition-colors hover:bg-ink/[0.03] sm:px-4">
                      <Monogram url={b.url} />
                      <a href={b.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 before:absolute before:inset-0 before:content-[''] focus-visible:outline-none focus-visible:before:outline focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-jade">
                        <span className="block text-[15px] font-medium text-ink max-sm:line-clamp-2 max-sm:wrap-anywhere sm:truncate">{b.title}</span>
                        <span className="block truncate font-mono text-xs text-faint">
                          {hostOf(b.url) || b.url}
                          {q && folderById.get(b.folderId) && <span className="font-sans"> · in {folderById.get(b.folderId)!.name}</span>}
                        </span>
                      </a>
                      <div className={`relative ${rowActions}`}>
                        <button onClick={() => setDialog({ kind: 'edit-bookmark', id: b.id, title: b.title, url: b.url })} aria-label={`Edit ${b.title}`} className={`${btn.icon} size-9`}><Pencil size={15} /></button>
                        <button onClick={() => deleteBookmark(b)} aria-label={`Delete ${b.title}`} className={`${btn.icon} size-9 hover:text-danger`}><Trash2 size={15} /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {view === 'settings' && (
              <div className="max-w-4xl">
                <SettingsSection title="Account" description="You sign in with a link or a code sent to this address. There is no account password.">
                  <p className="wrap-anywhere rounded-xl border border-line bg-raised px-4 py-3 font-mono text-sm text-ink">{user.email}</p>
                </SettingsSection>
                <SettingsSection title="Vault passphrase" description="Your new passphrase protects the vault key on this device. Your recovery key keeps working.">
                  <PassphraseForm onSubmit={onChangePassphrase} />
                </SettingsSection>
                <SettingsSection title="Import and export" description="Bring an HTML bookmarks file from any browser, or download yours in the same format.">
                  <div className="flex flex-col gap-3 md:flex-row md:flex-wrap">
                    <button onClick={() => fileInputRef.current?.click()} className={btn.ghost}><Upload size={16} aria-hidden="true" /> Import a file</button>
                    <button onClick={handleExport} disabled={empty} className={btn.ghost}><Download size={16} aria-hidden="true" /> Export {plural(bookmarks.length, 'bookmark')}</button>
                  </div>
                  <p className="mt-4 text-pretty text-sm text-mute">
                    <Puzzle size={15} className="mr-1 inline-block align-text-bottom" aria-hidden="true" /> Using Chrome, Brave or Edge? <a href="/apps/browser-extension" className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-jade">Get the extension</a>
                  </p>
                </SettingsSection>
                <SettingsSection tone="danger" title="Delete account" description="Erases your account and encrypted vault for good. Export your bookmarks first if you want to keep them.">
                  <div className="mb-4 flex items-start gap-2 text-sm text-danger/90"><AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> This can’t be undone, and we can’t restore it.</div>
                  <DeleteAccount email={user.email} onDelete={onDeleteAccount} />
                </SettingsSection>
              </div>
            )}
          </div>
        </div>
      </main>

      <input type="file" ref={fileInputRef} onChange={handleFileSelected} className="hidden" accept=".html,.htm" />

      {dialog && (
        <Modal
          onClose={closeDialog}
          title={dialog.kind === 'add' ? 'Add bookmark' : dialog.kind === 'new-folder' ? 'New folder' : dialog.kind === 'edit-folder' ? 'Rename folder' : 'Edit bookmark'}
          description={dialog.kind === 'new-folder' && trail.length ? `Inside ${trail.at(-1)!.name}` : undefined}
        >
          <form onSubmit={saveDialog} className="space-y-4">
            {(dialog.kind === 'add' || dialog.kind === 'edit-bookmark') && (
              <>
                <Field label="Address" inputMode="url" required autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="example.com/page"
                  value={dialog.url} onChange={e => setDialog({ ...dialog, url: e.target.value })}
                  hint={dialog.url.trim() && !sanitizeUrl(dialog.url) ? 'That doesn’t look like a web address.' : undefined} hintTone="warn" />
                <Field label="Name" placeholder={hostOf(dialog.url) || 'Site name if left blank'}
                  value={dialog.title} onChange={e => setDialog({ ...dialog, title: e.target.value })} />
              </>
            )}
            {dialog.kind === 'add' && (
              <div>
                <label htmlFor="add-folder" className="mb-2 block text-sm font-medium text-ink">Folder</label>
                <select id="add-folder" value={dialog.folderId} onChange={e => setDialog({ ...dialog, folderId: e.target.value })} className={`${inputClass} appearance-none bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pr-10`}
                  style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23989fa3' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}>
                  <option value="root">No folder</option>
                  {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
            )}
            {(dialog.kind === 'new-folder' || dialog.kind === 'edit-folder') && (
              <Field label="Folder name" required value={dialog.name} onChange={e => setDialog({ ...dialog, name: e.target.value })} />
            )}
            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={closeDialog} className={btn.quiet}>Cancel</button>
              <button type="submit" className={btn.primary}
                disabled={dialog.kind === 'add' || dialog.kind === 'edit-bookmark' ? !sanitizeUrl(dialog.url) : !dialog.name.trim()}>
                {dialog.kind === 'add' ? 'Save bookmark' : dialog.kind === 'new-folder' ? <><FolderPlus size={16} aria-hidden="true" /> Create folder</> : 'Save changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {importContent !== null && (
        <ImportModal onClose={() => setImportContent(null)} onConfirm={handleConfirmImport} fileContent={importContent} currentBookmarks={bookmarks} />
      )}

      {toast && (
        <Toast message={toast.message} onDismiss={() => setToast(null)}
          action={toast.undo ? { label: 'Undo', onClick: () => { toast.undo!(); setToast(null); } } : undefined} />
      )}
    </div>
  );
};

export default Dashboard;
