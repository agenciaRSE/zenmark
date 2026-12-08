import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { X, RefreshCw } from 'lucide-react';
import type { Bookmark, Folder, LegalSection } from './types';
import Landing from './components/Landing';
import SignIn from './components/SignIn';
import Unlock from './components/Unlock';
import Dashboard from './components/Dashboard';
import LegalModals from './components/LegalModals';
import { createApi } from './lib/api';
import { withOfflineCache } from './lib/offline-cache';
import type { VaultSession } from './lib/vault-session';
import type { VaultData } from './lib/vault-sync';

type View = 'booting' | 'landing' | 'signin' | 'verifying' | 'unlock' | 'dashboard';

const SAVE_DEBOUNCE_MS = 800;
const SHARE_KEY = 'zm_share';

type Shared = { title: string; url: string };

/**
 * The installed app receives shares at /share?title=&text=&url= (see
 * public/manifest.webmanifest). Android apps often put the link in `text`.
 * The share survives the sign-in and unlock steps in sessionStorage.
 */
function takeShareFromUrl(): Shared | null {
  if (window.location.pathname === '/share') {
    const params = new URLSearchParams(window.location.search);
    const text = params.get('text') || '';
    const url = params.get('url') || text.match(/https?:\/\/\S+/)?.[0] || '';
    history.replaceState(null, '', '/');
    if (url) {
      const title = (params.get('title') || text.replace(url, '').trim() || new URL(url).hostname).slice(0, 300);
      sessionStorage.setItem(SHARE_KEY, JSON.stringify({ title, url }));
    }
  }
  try {
    return JSON.parse(sessionStorage.getItem(SHARE_KEY) || 'null');
  } catch {
    return null;
  }
}

const App: React.FC = () => {
  const api = useMemo(() => withOfflineCache(createApi()), []);
  const [share, setShare] = useState<Shared | null>(takeShareFromUrl);
  const [view, setView] = useState<View>('booting');
  const [email, setEmail] = useState('');
  const [hasVault, setHasVault] = useState(false);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeLegal, setActiveLegal] = useState<LegalSection>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const session = useRef<VaultSession | null>(null);
  /** JSON of what the server holds, so a state update that came from a save does not save again. */
  const lastSaved = useRef('');
  const saving = useRef<Promise<void>>(Promise.resolve());

  const notify = (type: 'success' | 'error', message: string) => setNotification({ type, message });

  const afterSignIn = useCallback(async (signedInEmail: string) => {
    setEmail(signedInEmail);
    setHasVault(Boolean(await api.getVault()));
    setView('unlock');
  }, [api]);

  // Boot: finish a magic link, or resume an existing session.
  useEffect(() => {
    (async () => {
      try {
        const token = new URLSearchParams(window.location.hash.slice(1)).get('t');
        if (window.location.pathname === '/signin' && token) {
          setView('verifying');
          // Drop the token from the address bar and history before anything else.
          history.replaceState(null, '', '/');
          const res = await api.verifyLink(token);
          await afterSignIn(res.email);
          return;
        }
        const me = await api.me();
        if (me) await afterSignIn(me.email);
        else setView(window.location.pathname === '/signin' ? 'signin' : 'landing');
      } catch (err: any) {
        notify('error', err.message || 'Could not reach ZenMark.');
        setView('signin');
      }
    })();
  }, [api, afterSignIn]);

  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => setNotification(null), 6000);
    return () => clearTimeout(timer);
  }, [notification]);

  const applyVault = (data: VaultData) => {
    lastSaved.current = JSON.stringify(data);
    setBookmarks(data.bookmarks);
    setFolders(data.folders);
  };

  const handleUnlocked = (unlocked: VaultSession, data: VaultData) => {
    session.current = unlocked;
    applyVault(data);
    setView('dashboard');
    if (api.offline()) notify('error', 'You are offline. This is the copy saved on this device. Edits are saved when you are back online, as long as ZenMark stays open.');
  };

  // Back online: retry any edit that could not be saved.
  const [retryTick, setRetryTick] = useState(0);
  useEffect(() => {
    const onOnline = () => setRetryTick(t => t + 1);
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  // Debounced, serialised saves. The session merges with other devices on conflict.
  useEffect(() => {
    if (view !== 'dashboard' || !session.current) return;
    const current: VaultData = { bookmarks, folders };
    if (JSON.stringify(current) === lastSaved.current) return;

    const timer = setTimeout(() => {
      saving.current = saving.current.then(async () => {
        const active = session.current;
        if (!active) return;
        setIsSyncing(true);
        try {
          const stored = await active.save(current);
          const storedJson = JSON.stringify(stored);
          lastSaved.current = storedJson;
          // Another device changed the vault meanwhile: show the merged result.
          if (storedJson !== JSON.stringify(current)) applyVault(stored);
        } catch (err: any) {
          notify('error', `Not saved: ${err.message} Keep ZenMark open: your changes are saved when you are back online.`);
        } finally {
          setIsSyncing(false);
        }
      });
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [bookmarks, folders, view, retryTick]);

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (view === 'dashboard' && JSON.stringify({ bookmarks, folders }) !== lastSaved.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [bookmarks, folders, view]);

  const handleShareHandled = useCallback(() => {
    sessionStorage.removeItem(SHARE_KEY);
    setShare(null);
  }, []);

  const clearVault = () => {
    session.current = null;
    lastSaved.current = '';
    setBookmarks([]);
    setFolders([]);
  };

  const lockOrSignOut = async (signOut: boolean) => {
    await saving.current;
    clearVault();
    if (!signOut) {
      setView('unlock');
      return;
    }
    await api.logout().catch(() => undefined);
    setEmail('');
    setView('landing');
  };

  const handleChangePassphrase = async (newPassphrase: string) => {
    if (!session.current) return;
    await saving.current;
    applyVault(await session.current.changePassphrase(newPassphrase, { bookmarks, folders }));
    notify('success', 'Passphrase changed. Use it next time you unlock.');
  };

  const handleDeleteAccount = async (confirmEmail: string) => {
    await api.deleteAccount(confirmEmail);
    clearVault();
    setEmail('');
    setView('landing');
    notify('success', 'Your account and vault were deleted.');
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-white selection:text-black">
      {(view === 'booting' || view === 'verifying') && (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-zinc-400">
          <RefreshCw size={24} className="animate-spin" />
          <p>{view === 'verifying' ? 'Signing you in…' : 'Loading…'}</p>
        </div>
      )}
      {view === 'landing' && (
        <Landing onRegister={() => setView('signin')} onLogin={() => setView('signin')} onOpenLegal={setActiveLegal} />
      )}
      {view === 'signin' && <SignIn api={api} onSignedIn={afterSignIn} onBack={() => setView('landing')} />}
      {view === 'unlock' && (
        <Unlock api={api} email={email} hasVault={hasVault} onUnlocked={handleUnlocked} onSignOut={() => lockOrSignOut(true)} />
      )}
      {view === 'dashboard' && (
        <Dashboard
          user={{ email }}
          onLock={() => lockOrSignOut(false)}
          onLogout={() => lockOrSignOut(true)}
          onChangePassphrase={handleChangePassphrase}
          onDeleteAccount={handleDeleteAccount}
          bookmarks={bookmarks}
          setBookmarks={setBookmarks}
          folders={folders}
          setFolders={setFolders}
          isSyncing={isSyncing}
          share={share}
          onShareHandled={handleShareHandled}
        />
      )}

      {activeLegal && <LegalModals section={activeLegal} onClose={() => setActiveLegal(null)} />}

      {notification && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-[300] sm:max-w-sm p-4 border rounded-2xl backdrop-blur-xl flex items-start gap-3 ${notification.type === 'error' ? 'bg-red-950/80 border-red-500/30 text-red-200' : 'bg-emerald-950/80 border-emerald-500/30 text-emerald-200'}`}
        >
          <span className="text-sm">{notification.message}</span>
          <button onClick={() => setNotification(null)} aria-label="Dismiss" className="ml-auto p-1 text-zinc-400 hover:text-white"><X size={16} /></button>
        </div>
      )}
    </div>
  );
};

export default App;
