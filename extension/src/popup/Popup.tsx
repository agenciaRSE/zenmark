import React, { useState, useEffect, useMemo } from 'react';
import { User, Bookmark, Folder } from '../../../types';
import { ShieldCheck, LogOut, RefreshCw, AlertCircle, Bookmark as BookmarkIcon, Folder as FolderIcon, Plus, ChevronRight, ChevronDown, Rocket, UploadCloud, CheckSquare, Square, Search, Link as LinkIcon, X, Settings } from 'lucide-react';

/**
 * Bookmark icon derived locally from the hostname.
 *
 * The previous version requested a favicon from google.com for every entry,
 * which leaked the contents of an end-to-end encrypted vault to a third party.
 */
const SafeFavicon: React.FC<{ url: string }> = ({ url }) => {
  const initial = useMemo(() => {
    try {
      return new URL(url).hostname.replace(/^www\./, '').charAt(0);
    } catch { return ''; }
  }, [url]);

  if (!initial) return <LinkIcon size={14} className="text-zinc-700" />;

  return (
    <span aria-hidden="true" className="w-4 h-4 shrink-0 grid place-items-center text-[10px] font-black uppercase text-zinc-500">
      {initial}
    </span>
  );
};


const Popup: React.FC = () => {
  const [view, setView] = useState<'loading' | 'auth' | 'import' | 'main'>('loading');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [user, setUser] = useState<User | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Auth form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Import state
  const [overwrite, setOverwrite] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  
  // Main view state
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [newBmkFolder, setNewBmkFolder] = useState('root');
  const [currentTabInfo, setCurrentTabInfo] = useState<{title: string, url: string} | null>(null);

  useEffect(() => {
    // Check session on load
    chrome.runtime.sendMessage({ type: 'GET_SESSION' }, (response) => {
      // No user means the vault is locked: either never signed in, or the
      // browser was restarted, which clears the in-memory passphrase.
      if (response?.user) {
        setUser(response.user);
        setBookmarks(response.vault?.bookmarks || []);
        setFolders(response.vault?.folders || []);
        setView(response.hasImportedOnce ? 'main' : 'import');
      } else {
        setView('auth');
      }
    });
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const type = authMode === 'login' ? 'LOGIN' : 'REGISTER';
    chrome.runtime.sendMessage({ type, payload: { email, password } }, (response) => {
      if (response.error) {
        setError(response.error);
        setLoading(false);
      } else if (authMode === 'register') {
        setError('');
        setAuthMode('login');
        setLoading(false);
      } else {
        setUser(response.user);
        setBookmarks(response.vault?.bookmarks || []);
        setFolders(response.vault?.folders || []);
        setPassword('');
        setView(response.hasImportedOnce ? 'main' : 'import');
        setLoading(false);
      }
    });
  };

  const handleLogout = () => {
    chrome.runtime.sendMessage({ type: 'LOGOUT' }, () => {
      setUser(null);
      setEmail('');
      setPassword('');
      setView('auth');
    });
  };

  const handleImport = () => {
    setIsImporting(true);
    chrome.runtime.sendMessage({ type: 'IMPORT_CHROME_BOOKMARKS', payload: { overwrite } }, (response) => {
      if (response?.success) {
        setBookmarks(response.vault.bookmarks || []);
        setFolders(response.vault.folders || []);
        setView('main');
      } else {
        setError(response?.error || "Import failed. Please try again.");
      }
      setIsImporting(false);
    });
  };

  const handleSaveCurrentTab = async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url && tab.title) {
        setCurrentTabInfo({title: tab.title, url: tab.url });
        setNewBmkFolder('root');
        setShowSaveModal(true);
    }
  };
  
  const confirmSave = () => {
    if (!currentTabInfo) return;
    chrome.runtime.sendMessage({ type: 'SAVE_BOOKMARK', payload: { ...currentTabInfo, folderId: newBmkFolder } }, (response) => {
      if (response?.success) {
        setBookmarks(response.vault.bookmarks);
        setFolders(response.vault.folders);
        setShowSaveModal(false);
        setCurrentTabInfo(null);
      } else {
        setError(response?.error || "Failed to save bookmark.");
      }
    });
  };
  
  const FolderTree = ({ parentId, level }: { parentId: string | null; level: number }) => {
    const childFolders = folders.filter(f => f.parentId === parentId);
    return (
      <>
        {childFolders.map(folder => (
          <div key={folder.id} style={{ marginLeft: `${level * 16}px` }}>
            <div className="flex items-center gap-2 cursor-pointer py-1" onClick={() => setExpandedFolders(p => {
              const n = new Set(p);
              n.has(folder.id) ? n.delete(folder.id) : n.add(folder.id);
              return n;
            })}>
              {expandedFolders.has(folder.id) ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <FolderIcon size={14} />
              <span className="text-sm font-medium text-zinc-300 truncate">{folder.name}</span>
            </div>
            {expandedFolders.has(folder.id) && <FolderTree parentId={folder.id} level={level + 1} />}
          </div>
        ))}
      </>
    );
  };

  const renderView = () => {
    switch (view) {
      case 'loading':
        return <div className="flex items-center justify-center h-full"><RefreshCw size={24} className="animate-spin text-zinc-500" /></div>;

      case 'auth':
        return (
          <div className="p-8 flex flex-col h-full">
            <div className="text-center mb-8">
              <ShieldCheck size={32} className="mx-auto text-white mb-2" />
              <h1 className="text-xl font-bold text-white">ZenMark Vault</h1>
              <p className="text-sm text-zinc-500">{authMode === 'login' ? 'Unlock your sovereign vault' : 'Create a new secure vault'}</p>
            </div>
            {error && <p className="text-red-400 text-xs text-center p-2 bg-red-500/10 rounded-md mb-4">{error}</p>}
            <form onSubmit={handleAuth} className="space-y-4">
              <input type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} required className="w-full bg-zinc-800 border border-zinc-700 rounded-md px-4 py-2 text-sm text-white focus:outline-none focus:border-zinc-500" />
              <input type="password" placeholder="Master Passphrase" value={password} onChange={e => setPassword(e.target.value)} required className="w-full bg-zinc-800 border border-zinc-700 rounded-md px-4 py-2 text-sm text-white focus:outline-none focus:border-zinc-500" />
              <button type="submit" disabled={loading} className="w-full py-2.5 bg-white text-black font-bold text-xs rounded-md uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-50">
                {loading && <RefreshCw size={14} className="animate-spin" />}
                {authMode === 'login' ? 'Unlock' : 'Create'}
              </button>
            </form>
            <button onClick={() => setAuthMode(m => m === 'login' ? 'register' : 'login')} className="text-center text-xs text-zinc-500 hover:text-white mt-auto pt-4">
              {authMode === 'login' ? "Need a vault? Register" : "Already have a vault? Sign In"}
            </button>
          </div>
        );

      case 'import':
        return (
          <div className="p-8 flex flex-col h-full items-center text-center">
             <Rocket size={40} className="mx-auto text-white mb-4" />
             <h2 className="text-xl font-bold text-white">Ready for Launch!</h2>
             <p className="text-sm text-zinc-400 mb-6">Import your existing Chrome bookmarks to get started instantly.</p>
             <div className="w-full p-4 bg-zinc-800/50 border border-zinc-700 rounded-lg mb-6">
                 <label className="flex items-center gap-3 cursor-pointer" onClick={() => setOverwrite(!overwrite)}>
                    {overwrite ? <CheckSquare size={18} className="text-white"/> : <Square size={18} className="text-zinc-500"/>}
                    <div className="text-left">
                        <span className="font-bold text-white text-sm">Overwrite Vault</span>
                        <p className="text-xs text-zinc-500">Deletes existing ZenMark data. Use if this is your primary source.</p>
                    </div>
                 </label>
             </div>
             <button onClick={handleImport} disabled={isImporting} className="w-full py-3 bg-white text-black font-bold text-xs rounded-md uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-50">
                {isImporting ? <RefreshCw size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                {isImporting ? 'Importing...' : 'Start Import'}
             </button>
             <button onClick={() => setView('main')} className="text-center text-xs text-zinc-500 hover:text-white mt-auto pt-4">
              Skip for now
            </button>
          </div>
        );
      
      case 'main':
        const rootBookmarks = bookmarks.filter(b => b.folderId === 'root' || !b.folderId);
        return (
          <div className="flex flex-col h-full">
            <header className="p-4 border-b border-zinc-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-emerald-500" />
                <span className="text-sm font-bold text-white truncate">{user?.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <button title="Options" onClick={() => chrome.runtime.openOptionsPage()} className="p-1 text-zinc-500 hover:text-white"><Settings size={16}/></button>
                <button title="Logout" onClick={handleLogout} className="p-1 text-zinc-500 hover:text-red-400"><LogOut size={16} /></button>
              </div>
            </header>
            <div className="p-4 flex-1 overflow-y-auto custom-scrollbar space-y-3">
               <button onClick={handleSaveCurrentTab} className="w-full flex items-center justify-center gap-2 py-2 bg-white text-black font-bold text-xs rounded-md uppercase tracking-widest">
                  <Plus size={14} /> Save Current Tab
               </button>
               {/* Search could be added here */}
               <FolderTree parentId={null} level={0} />
               {rootBookmarks.map(bmk => (
                  <a key={bmk.id} href={bmk.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 p-1.5 rounded-md hover:bg-zinc-800">
                    <SafeFavicon url={bmk.url} />
                    <span className="text-sm text-zinc-400 truncate">{bmk.title}</span>
                  </a>
               ))}
            </div>
            {showSaveModal && (
              <div className="absolute inset-0 bg-black/80 flex items-center justify-center p-4">
                <div className="bg-zinc-900 border border-zinc-700 p-6 rounded-lg w-full">
                   <h3 className="text-white font-bold text-center mb-4">Save to Vault</h3>
                   <p className="text-xs text-zinc-400 font-mono bg-zinc-800 p-2 rounded-md truncate mb-4">{currentTabInfo?.url}</p>
                   <select value={newBmkFolder} onChange={e => setNewBmkFolder(e.target.value)} className="w-full bg-zinc-800 border border-zinc-700 rounded-md px-3 py-2 text-sm text-white mb-4">
                      <option value="root">Universal Vault (Root)</option>
                      {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                   </select>
                   <div className="flex gap-2">
                      <button onClick={() => setShowSaveModal(false)} className="w-full py-2 text-zinc-400 text-xs font-bold rounded-md">Cancel</button>
                      <button onClick={confirmSave} className="w-full py-2 bg-white text-black text-xs font-bold rounded-md">Save</button>
                   </div>
                </div>
              </div>
            )}
          </div>
        );

    }
  };

  return (
    <div className="w-full h-full bg-black text-white bg-grid font-inter">
      {renderView()}
    </div>
  );
};

export default Popup;