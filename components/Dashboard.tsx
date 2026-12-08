
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { Bookmark, Folder, User, DashboardView } from '../types';
import { 
  Plus, Search, LogOut, FolderPlus, 
  Trash2, ExternalLink, Globe,
  Bookmark as BookmarkIcon,
  ShieldCheck,
  Folder as FolderIcon,
  X,
  Users,
  UserPlus,
  Shield,
  Settings,
  MoreVertical,
  Briefcase,
  ChevronRight,
  Lock,
  Eye,
  Edit3,
  Check,
  UserCheck,
  Rocket,
  Link as LinkIcon,
  ChevronDown,
  Menu,
  PanelLeft,
  Crown,
  AlertTriangle,
  RefreshCw,
  Mail,
  Upload,
  Download
} from 'lucide-react';
import { sanitizeString, sanitizeUrl, parseNetscapeHTML, generateNetscapeHTML } from '../lib/security';

import ImportModal from './ImportModal';
import { mergeImport } from '../lib/vault-sync';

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
  isSyncing?: boolean;
  /** A page shared to the installed app (Web Share Target), waiting to be saved. */
  share?: { title: string; url: string } | null;
  onShareHandled?: () => void;
}

/**
 * Renders a bookmark's icon without any network request.
 *
 * The previous implementation fetched https://www.google.com/s2/favicons for
 * every bookmark, which handed Google the full list of sites in a vault that is
 * otherwise end-to-end encrypted. A locally derived monogram keeps the visual
 * cue without leaking browsing history.
 */
const SafeFavicon: React.FC<{ url: string }> = ({ url }) => {
  const hostname = useMemo(() => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  }, [url]);

  if (!hostname) {
    return (
      <div className="text-zinc-700 group-hover:text-white transition-colors">
        <LinkIcon size={18} />
      </div>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="text-[11px] font-black uppercase text-zinc-600 group-hover:text-white transition-colors"
    >
      {hostname.charAt(0)}
    </span>
  );
};

const panelClass = 'p-8 rounded-3xl border-gradient bg-zinc-950/20';
const inputClass = 'w-full bg-black border border-white/10 rounded-2xl px-5 py-4 text-base text-white focus:border-white/30 outline-none';

/** Change the vault passphrase. The recovery key keeps working. */
const PassphraseForm: React.FC<{ onSubmit: (p: string) => Promise<void> }> = ({ onSubmit }) => {
  const [value, setValue] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const problem = value && value.length < 10 ? 'Use at least 10 characters.' : confirm && confirm !== value ? 'The two passphrases do not match.' : '';
  return (
    <form
      className={panelClass}
      onSubmit={async e => {
        e.preventDefault();
        if (problem || value !== confirm || !value) return;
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
      <h3 className="text-xl font-bold text-white mb-2">Vault passphrase</h3>
      <p className="text-zinc-500 text-sm mb-6">Your bookmarks stay as they are. Your recovery key keeps working.</p>
      <div className="space-y-3">
        <input type="password" aria-label="New passphrase" placeholder="New passphrase" autoComplete="new-password" value={value} onChange={e => setValue(e.target.value)} className={inputClass} />
        <input type="password" aria-label="Repeat new passphrase" placeholder="Repeat it" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} className={inputClass} />
        {(problem || error) && <p className="text-sm text-amber-300/90">{problem || error}</p>}
        <button type="submit" disabled={busy || !value || Boolean(problem) || value !== confirm} className="w-full py-4 bg-white text-black font-bold rounded-2xl hover:bg-zinc-200 disabled:opacity-40 transition-colors">
          {busy ? 'Saving…' : 'Change passphrase'}
        </button>
      </div>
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
    <div className="p-8 rounded-3xl border border-red-500/20 bg-red-950/10">
      <div className="flex items-center gap-3 mb-2">
        <AlertTriangle size={18} className="text-red-400" />
        <h3 className="text-xl font-bold text-red-300">Delete account</h3>
      </div>
      <p className="text-red-300/70 text-sm mb-6">Deletes your account and your encrypted vault for good. Export your bookmarks first if you want to keep them.</p>
      <label htmlFor="confirm-delete" className="block text-sm text-zinc-300 mb-2">Type <span className="font-mono text-white">{email}</span> to confirm</label>
      <input id="confirm-delete" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" className={`${inputClass} mb-3`} />
      {error && <p className="text-sm text-red-300 mb-3">{error}</p>}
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
        className="w-full py-4 bg-red-500/15 border border-red-500/30 text-red-200 hover:bg-red-500/25 rounded-2xl text-sm font-bold disabled:opacity-40 transition-colors"
      >
        {busy ? 'Deleting…' : 'Delete my account and vault'}
      </button>
    </div>
  );
};

const Dashboard: React.FC<DashboardProps> = ({ 
  user, onLogout, onLock, onChangePassphrase, onDeleteAccount, bookmarks, setBookmarks, folders, setFolders, isSyncing,
  share, onShareHandled
}) => {
  const [activeFolderId, setActiveFolderId] = useState<string>('root');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [dashboardView, setDashboardView] = useState<DashboardView>('vault');
  
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(new Set());

  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importModalState, setImportModalState] = useState<{isOpen: boolean, fileContent: string | null}>({ isOpen: false, fileContent: null });



  // Add Bookmark State
  const [newBmkTitle, setNewBmkTitle] = useState('');
  const [newBmkUrl, setNewBmkUrl] = useState('');
  const [newBmkFolder, setNewBmkFolder] = useState<string>('root');

  // Open "Add bookmark" prefilled with a page shared from another app.
  useEffect(() => {
    if (!share) return;
    setNewBmkTitle(share.title);
    setNewBmkUrl(share.url);
    setNewBmkFolder('root');
    setDashboardView('vault');
    setShowAddModal(true);
    onShareHandled?.();
  }, [share, onShareHandled]);

  // Edit State
  const [editingItem, setEditingItem] = useState<{ type: 'folder' | 'bookmark', id: string } | null>(null);
  const [editName, setEditName] = useState('');
  const [editUrl, setEditUrl] = useState('');

  
  useEffect(() => {
    const handleResize = () => { if (window.innerWidth < 1024) setIsSidebarCollapsed(true); };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // On phones the sidebar is an overlay: close it once a destination is picked.
  const closeSidebarOnMobile = () => {
    if (window.innerWidth < 1024) setIsSidebarCollapsed(true);
  };

  const handleFolderClick = (folderId: string) => {
    setActiveFolderId(folderId);
    setDashboardView('vault');
    if (searchQuery) setSearchQuery('');
    closeSidebarOnMobile();
  };

  const handleViewChange = (view: DashboardView) => {
    setDashboardView(view);
    setActiveFolderId('');
    closeSidebarOnMobile();
  };

  const filteredFoldersInView = useMemo(() => {
    if (dashboardView !== 'vault') return [];
    if (searchQuery) return folders.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()));
    return folders.filter(f => activeFolderId === 'root' ? (!f.parentId || f.parentId === 'root') : f.parentId === activeFolderId);
  }, [folders, activeFolderId, searchQuery, dashboardView]);

  const filteredBookmarksInView = useMemo(() => {
    if (dashboardView !== 'vault') return [];
    if (searchQuery) return bookmarks.filter(b => b.title.toLowerCase().includes(searchQuery.toLowerCase()) || b.url.toLowerCase().includes(searchQuery.toLowerCase()));
    return bookmarks.filter(b => b.folderId === activeFolderId);
  }, [bookmarks, activeFolderId, searchQuery, dashboardView]);

  const addFolder = () => {
    const name = prompt('Folder name:');
    if (!name) return;
    const newFolder: Folder = { id: crypto.randomUUID(), name: sanitizeString(name), parentId: activeFolderId === 'root' ? null : activeFolderId, createdAt: Date.now() };
    setFolders(prev => [...prev, newFolder]);
  };


  const getHeaderTitle = () => {
    switch(dashboardView) {
      case 'settings': return 'Account Settings';
      case 'vault':
      default:
        return searchQuery ? `Results for "${searchQuery}"` : activeFolderId === 'root' ? 'All bookmarks' : folders.find(f => f.id === activeFolderId)?.name || 'Bookmarks';
    }
  };

  const handleAddBookmark = () => {
    if (!newBmkTitle || !newBmkUrl) return;
    const newBmk: Bookmark = { id: crypto.randomUUID(), title: sanitizeString(newBmkTitle), url: sanitizeUrl(newBmkUrl), folderId: newBmkFolder, createdAt: Date.now() };
    setBookmarks(prev => [...prev, newBmk]);
    setShowAddModal(false);
    setNewBmkTitle(''); setNewBmkUrl('');
  };

  const startEditing = (type: 'folder' | 'bookmark', item: any) => {
    setEditingItem({ type, id: item.id });
    setEditName(item.name || item.title);
    setEditUrl(item.url || '');
  };

  const saveEdit = () => {
    if (!editingItem) return;
    if (editingItem.type === 'folder') setFolders(prev => prev.map(f => f.id === editingItem.id ? { ...f, name: sanitizeString(editName) } : f));
    else setBookmarks(prev => prev.map(b => b.id === editingItem.id ? { ...b, title: sanitizeString(editName), url: sanitizeUrl(editUrl) } : b));
    setEditingItem(null);
  };
  const deleteFolder = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Delete this folder and the bookmarks in it?")) {
      setFolders(prev => prev.filter(f => f.id !== id));
      setBookmarks(prev => prev.filter(b => b.folderId !== id));
      if (activeFolderId === id) setActiveFolderId('root');
    }
  };

  const deleteBookmark = (id: string) => {
    if (confirm("Delete this bookmark?")) {
      setBookmarks(prev => prev.filter(b => b.id !== id));
    }
  };
  
  const handleImportClick = () => fileInputRef.current?.click();

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setImportModalState({ isOpen: true, fileContent: content });
      };
      reader.readAsText(file);
    }
    // Reset file input to allow re-selection of the same file
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConfirmImport = (isOverwrite: boolean) => {
    if (!importModalState.fileContent) return;

    let importedData: ReturnType<typeof parseNetscapeHTML>;
    try {
      importedData = parseNetscapeHTML(importModalState.fileContent);
    } catch (err) {
      // The modal has already surfaced the reason; just back out rather than
      // tearing down the tree on a bad import file.
      console.error('Import failed', err);
      setImportModalState({ isOpen: false, fileContent: null });
      return;
    }

    if (isOverwrite) {
      setBookmarks(importedData.bookmarks);
      setFolders(importedData.folders);
    } else {
      const merged = mergeImport({ bookmarks, folders }, importedData);
      setBookmarks(merged.bookmarks);
      setFolders(merged.folders);
    }
    setImportModalState({ isOpen: false, fileContent: null });
  };
  
  const handleExport = () => {
    const htmlContent = generateNetscapeHTML(bookmarks, folders);
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zenmark_export_${new Date().toISOString().split('T')[0]}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };


  interface SidebarFolderProps { folder: Folder; level?: number; isCollapsed: boolean; }
  const SidebarFolder: React.FC<SidebarFolderProps> = ({ folder, level = 0, isCollapsed }) => {
    const children = folders.filter(f => f.parentId === folder.id);
    const isActive = activeFolderId === folder.id;
    const isExpanded = expandedFolderIds.has(folder.id);
    const hasChildren = children.length > 0;
    return (
      <div className="flex flex-col">
        <div onClick={() => handleFolderClick(folder.id)} className={`group flex items-center gap-2 px-3 py-1.5 rounded-xl cursor-pointer transition-all border ${isActive ? 'bg-white/5 border-white/10 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-300'} ${isCollapsed ? 'justify-center' : ''}`} style={!isCollapsed ? { marginLeft: `${level * 12}px` } : {}}>
          {hasChildren && !isCollapsed ? (<div onClick={(e) => { e.stopPropagation(); setExpandedFolderIds(p => { const n = new Set(p); n.has(folder.id) ? n.delete(folder.id) : n.add(folder.id); return n; }) }} className="w-4 h-4 flex items-center justify-center transition-all opacity-100 hover:text-white">{isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</div>) : <div className="w-4" />}
          <FolderIcon size={14} className="shrink-0" />
          {!isCollapsed && <span className="text-sm font-medium truncate">{folder.name}</span>}
        </div>
        {isExpanded && !isCollapsed && children.map(child => <SidebarFolder key={child.id} folder={child} level={level + 1} isCollapsed={isCollapsed} />)}
      </div>
    );
  };

  return (
    <div className="relative flex h-screen bg-black text-zinc-400 select-none overflow-hidden font-inter">
      {!isSidebarCollapsed && <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setIsSidebarCollapsed(true)} aria-hidden="true" />}
      <nav className={`fixed lg:relative inset-y-0 left-0 z-50 flex flex-col bg-zinc-950/40 backdrop-blur-3xl border-r border-white/5 transition-all duration-300 ease-in-out ${isSidebarCollapsed ? 'w-72 lg:w-20 -translate-x-full lg:translate-x-0' : 'w-72 translate-x-0'}`}>
        <div className={`p-6 pb-4 flex flex-col h-full overflow-hidden ${isSidebarCollapsed ? 'items-center' : ''}`}>
          <div className={`flex items-center gap-3 mb-10 ${isSidebarCollapsed ? 'justify-center' : 'justify-between'}`}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 flex items-center justify-center shrink-0"><svg viewBox="19 11 26 42" className="h-8 w-auto" aria-hidden="true"><path d="M21 11h11v33.5L19 53V13a2 2 0 0 1 2-2z" fill="#f4f1ea" /><path d="M32 11h11a2 2 0 0 1 2 2v40l-13-8.5z" fill="#8fdcb8" /></svg></div>
              {!isSidebarCollapsed && (<div className="flex flex-col overflow-hidden"><span className="font-bold text-white tracking-tight whitespace-nowrap">ZenMark</span><span className="text-[10px] text-zinc-500">{isSyncing ? 'Saving…' : 'Encrypted · saved'}</span></div>)}
            </div>
            <button onClick={() => setIsSidebarCollapsed(true)} className="p-1 text-zinc-600 hover:text-white lg:hidden"><X size={20}/></button>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 -mr-2 space-y-6">
             <section>
                <div className={`flex items-center justify-between mb-4 px-2 ${isSidebarCollapsed ? 'hidden' : ''}`}><span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Account</span></div>
                <div onClick={() => handleViewChange('settings')} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all border ${dashboardView === 'settings' ? 'bg-white/5 border-white/10 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-200'} ${isSidebarCollapsed ? 'justify-center' : ''}`}>
                  <Settings size={16} className="shrink-0" />
                  {!isSidebarCollapsed && <span className="text-sm font-bold">Settings</span>}
                </div>
              </section>
            <section>
              <div className={`flex items-center justify-between mb-4 px-2 ${isSidebarCollapsed ? 'hidden' : ''}`}>
                <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Storage</span>
                <button onClick={() => addFolder()} aria-label="New folder" className="p-1 text-zinc-500 hover:text-white transition-colors"><Plus size={16} /></button>
              </div>
              <div onClick={() => handleFolderClick('root')} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all border ${activeFolderId === 'root' ? 'bg-white/5 border-white/10 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-200'} ${isSidebarCollapsed ? 'justify-center' : ''}`}>
                <Globe size={16} className="shrink-0" />
                {!isSidebarCollapsed && <span className="text-sm font-bold">All bookmarks</span>}
              </div>
              <div className="mt-2 space-y-1">{folders.filter(f => !f.parentId || f.parentId === 'root').map(f => (<SidebarFolder key={f.id} folder={f} isCollapsed={isSidebarCollapsed} />))}</div>
            </section>
          </div>
        </div>
        <div className={`p-4 border-t border-white/5 bg-black/40 space-y-2 ${isSidebarCollapsed ? 'flex flex-col items-center' : ''}`}>
          <button onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)} className={`hidden lg:flex w-full items-center gap-3 px-4 py-3 text-zinc-600 hover:text-white transition-all text-xs font-bold ${isSidebarCollapsed ? 'justify-center' : ''}`}><PanelLeft size={16} />{!isSidebarCollapsed && 'Collapse'}</button>
          <button onClick={onLock} className={`w-full flex items-center gap-3 px-4 py-3 text-zinc-500 hover:text-white transition-all text-xs font-bold ${isSidebarCollapsed ? 'justify-center' : ''}`}><Lock size={16} />{!isSidebarCollapsed && 'Lock vault'}</button>
          <button onClick={onLogout} className={`w-full flex items-center gap-3 px-4 py-3 text-zinc-500 hover:text-red-400 transition-all text-xs font-bold ${isSidebarCollapsed ? 'justify-center' : ''}`}><LogOut size={16} />{!isSidebarCollapsed && 'Sign out'}</button>
        </div>
      </nav>
      <main className="flex-1 flex flex-col overflow-hidden bg-grid">
        <header className="h-24 border-b border-white/5 flex items-center justify-between px-6 lg:px-12 bg-black/40 backdrop-blur-3xl">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarCollapsed(false)} className="p-2 -ml-2 text-zinc-500 hover:text-white lg:hidden" aria-label="Open sidebar"><Menu size={24} /></button>
            <div className="flex flex-col">
              <h1 className="text-2xl font-black text-white tracking-tighter">{getHeaderTitle()}</h1>
              <div className="flex items-center gap-2 mt-1 text-xs text-zinc-500"><UserCheck size={12} /> {user.email}</div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative hidden md:block"><Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-800" /><input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-zinc-950/40 border border-white/5 rounded-2xl pl-12 pr-6 py-3 text-sm text-white focus:border-white/20 outline-none w-80 transition-all" /></div>
            {dashboardView === 'vault' && <button onClick={() => { setNewBmkFolder(activeFolderId); setShowAddModal(true); }} className="bg-white text-black px-4 md:px-8 py-3 rounded-2xl text-xs font-bold hover:bg-zinc-200 transition-all active:scale-95">Add bookmark</button>}
          </div>
        </header>
        {dashboardView === 'vault' && (
          <div className="md:hidden px-6 pt-4">
            <div className="relative">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input type="search" aria-label="Search bookmarks" placeholder="Search bookmarks" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-zinc-950/60 border border-white/10 rounded-2xl pl-11 pr-4 py-3.5 text-base text-white focus:border-white/30 outline-none" />
            </div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-6 lg:p-12 custom-scrollbar">
          {dashboardView === 'vault' ? (<>
              {filteredFoldersInView.length > 0 && (<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">{filteredFoldersInView.map(folder => (<div key={folder.id} onClick={() => handleFolderClick(folder.id)} className="p-8 rounded-[2.5rem] border-gradient bg-zinc-950/20 group hover:bg-white/[0.02] cursor-pointer transition-all relative"><div className="flex items-start justify-between mb-6"><div className={`w-12 h-12 rounded-2xl bg-black border border-white/5 flex items-center justify-center transition-all group-hover:scale-110 text-zinc-600`}><FolderIcon size={24} /></div><div className="flex gap-2 lg:opacity-0 lg:group-hover:opacity-100 transition-all"><button onClick={(e) => { e.stopPropagation(); startEditing('folder', folder); }} className="p-2 text-zinc-800 hover:text-white"><Edit3 size={16} /></button><button onClick={(e) => deleteFolder(folder.id, e)} className="p-2 text-zinc-800 hover:text-red-500"><Trash2 size={16} /></button></div></div><h3 className="font-black text-base text-zinc-200 truncate">{folder.name}</h3></div>))}</div>)}
              {filteredBookmarksInView.length > 0 && (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{filteredBookmarksInView.map(bookmark => (<a key={bookmark.id} href={bookmark.url} target="_blank" rel="noopener noreferrer" className="block group"><article className="h-full p-6 rounded-[1.5rem] border border-white/5 bg-zinc-950/20 group-hover:bg-white/[0.02] transition-all flex items-center justify-between gap-4"><div className="flex items-center gap-4 min-w-0"><div className="w-10 h-10 rounded-xl bg-black border border-white/5 flex items-center justify-center shrink-0 overflow-hidden"><SafeFavicon url={bookmark.url} /></div><div className="min-w-0"><h3 className="text-sm font-bold text-zinc-200 group-hover:text-white truncate transition-colors">{bookmark.title}</h3><p className="text-xs text-zinc-500 font-mono truncate">{(() => { try { return new URL(bookmark.url).hostname; } catch { return bookmark.url; } })()}</p></div></div><div className="flex gap-2 lg:opacity-0 lg:group-hover:opacity-100 transition-all shrink-0"><button onClick={(e) => { e.preventDefault(); e.stopPropagation(); startEditing('bookmark', bookmark); }} className="p-2 text-zinc-700 hover:text-white"><Edit3 size={16} /></button><button onClick={(e) => { e.preventDefault(); e.stopPropagation(); deleteBookmark(bookmark.id); }} className="p-2 text-zinc-700 hover:text-red-500"><Trash2 size={16} /></button></div></article></a>))}</div>)}
            </>) : 
          dashboardView === 'settings' ? (
            <div className="max-w-2xl mx-auto space-y-12">
              <div className="p-8 rounded-3xl border-gradient bg-zinc-950/20">
                <h3 className="text-xl font-bold text-white mb-2">Account</h3>
                <p className="text-zinc-500 text-sm mb-6">You sign in with a link sent to this email.</p>
                <div className="p-6 rounded-2xl border border-white/5 bg-black/40 flex items-center justify-between">
                  <span className="text-sm font-mono text-zinc-400">{user.email}</span>

                </div>
              </div>
              <PassphraseForm onSubmit={onChangePassphrase} />
               <div className="p-8 rounded-3xl border-gradient bg-zinc-950/20">
                <h3 className="text-xl font-bold text-white mb-2">Import and export</h3>
                <p className="text-zinc-500 text-sm mb-6">Import an HTML bookmarks file from any browser, or export yours.</p>
                <div className="flex items-stretch gap-4">
                    <button onClick={handleImportClick} className="flex-1 flex flex-col items-center justify-center gap-2 p-6 bg-black/20 border border-white/5 rounded-2xl hover:bg-white/5 hover:border-white/10 transition-all text-zinc-400 hover:text-white">
                        <Upload size={20} />
                        <span className="text-xs font-bold">Import HTML file</span>
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handleFileSelected} style={{ display: 'none' }} accept=".html,.htm" />
                    <button onClick={handleExport} className="flex-1 flex flex-col items-center justify-center gap-2 p-6 bg-black/20 border border-white/5 rounded-2xl hover:bg-white/5 hover:border-white/10 transition-all text-zinc-400 hover:text-white">
                        <Download size={20} />
                        <span className="text-xs font-bold">Export to HTML</span>
                    </button>
                </div>
              </div>
              <DeleteAccount email={user.email} onDelete={onDeleteAccount} />
            </div>
          ) : null}
        </div>
      </main>
      {showAddModal && ( <div className="fixed inset-0 z-[200] flex items-center justify-center px-4"> <div className="absolute inset-0 bg-black/95 backdrop-blur-3xl" onClick={() => setShowAddModal(false)} /> <div className="relative w-full max-w-lg p-12 rounded-[3.5rem] border-gradient bg-zinc-950/50 shadow-2xl animate-in zoom-in-95 duration-300"> <h2 className="text-3xl font-black mb-10 text-white tracking-tighter text-center">Add bookmark</h2> <div className="space-y-6"> <div><label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2 block">Name</label><input type="text" placeholder="Page name" value={newBmkTitle} onChange={(e) => setNewBmkTitle(e.target.value)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none" /></div><div><label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2 block">URL</label><input type="text" placeholder="https://..." value={newBmkUrl} onChange={(e) => setNewBmkUrl(e.target.value)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none" /></div><div><label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2 block">Folder</label><select value={newBmkFolder} onChange={(e) => setNewBmkFolder(e.target.value)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none appearance-none"><option value="root">All bookmarks (no folder)</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></div><button onClick={handleAddBookmark} className="w-full py-5 bg-white text-black font-black rounded-2xl text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95 mt-4">Save bookmark</button></div></div></div>)}
      {editingItem && ( <div className="fixed inset-0 z-[202] flex items-center justify-center px-4"> <div className="absolute inset-0 bg-black/95 backdrop-blur-3xl" onClick={() => setEditingItem(null)} /> <div className="relative w-full max-w-lg p-12 rounded-[3.5rem] border-gradient bg-zinc-950/50 shadow-2xl animate-in zoom-in-95 duration-300"> <h2 className="text-3xl font-black mb-10 text-white tracking-tighter text-center">Edit</h2> <div className="space-y-6"> <div><label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2 block">Name</label><input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none" /></div>{editingItem.type === 'bookmark' && (<div><label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2 block">URL</label><input type="text" value={editUrl} onChange={(e) => setEditUrl(e.target.value)} className="w-full bg-black border border-white/5 rounded-2xl px-6 py-4 text-sm text-white focus:border-white/20 outline-none" /></div>)}<button onClick={saveEdit} className="w-full py-5 bg-white text-black font-black rounded-2xl text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95 mt-4">Save changes</button></div></div></div>)}
      {importModalState.isOpen && (
        <ImportModal 
          isOpen={importModalState.isOpen}
          onClose={() => setImportModalState({isOpen: false, fileContent: null})}
          onConfirm={handleConfirmImport}
          fileContent={importModalState.fileContent || ''}
          currentBookmarks={bookmarks}
        />
      )}
    </div>
  );
};

export default Dashboard;
