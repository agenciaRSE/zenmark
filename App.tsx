import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import type { Bookmark, Folder } from './types';
import SignIn from './components/SignIn';
import Unlock from './components/Unlock';
import Dashboard from './components/Dashboard';
import { BrandMark, Modal, Spinner, Toast, btn } from './components/ui';
import { createApi } from './lib/api';
import { withOfflineCache } from './lib/offline-cache';
import type { VaultSession } from './lib/vault-session';
import type { VaultData } from './lib/vault-sync';
import { createVaultSaves, type SaveStatus } from './lib/vault-saves';

type View = 'booting' | 'signin' | 'verifying' | 'unlock' | 'dashboard';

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
    history.replaceState(null, '', '/app');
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
  const [syncStatus, setSyncStatus] = useState<SaveStatus>('saved');
  const [closing, setClosing] = useState(false);
  const [confirmExit, setConfirmExit] = useState<'lock' | 'sign out' | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const session = useRef<VaultSession | null>(null);
  const saves = useRef<ReturnType<typeof createVaultSaves> | null>(null);
  const timer = useRef<number | undefined>(undefined);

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
          history.replaceState(null, '', '/app');
          const res = await api.verifyLink(token);
          await afterSignIn(res.email);
          return;
        }
        const me = await api.me();
        if (me) await afterSignIn(me.email);
        else setView('signin');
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
    setBookmarks(data.bookmarks);
    setFolders(data.folders);
  };

  const handleUnlocked = (unlocked: VaultSession, data: VaultData) => {
    session.current = unlocked;
    saves.current = createVaultSaves(
      data, snapshot => unlocked.save(snapshot), setSyncStatus, applyVault,
      message => notify('error', `${message} Keep ZenMark open to save your changes when you reconnect.`)
    );
    setSyncStatus('saved');
    // The first setup also enters here. Locking must return to the unlock form.
    setHasVault(true);
    applyVault(data);
    setView('dashboard');
    if (api.offline()) notify('error', 'You are offline. This is the copy saved on this device. Edits are saved when you are back online, as long as ZenMark stays open.');
  };

  // Include the debounce window in the status and the unsaved-changes guard.
  useEffect(() => {
    const active = saves.current;
    if (view !== 'dashboard' || !active) return;
    active.stage({ bookmarks, folders });
    if (!active.hasChanges()) return;
    timer.current = window.setTimeout(() => void active.flush(), SAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer.current);
  }, [bookmarks, folders, view]);

  useEffect(() => {
    const onOnline = () => {
      clearTimeout(timer.current);
      void saves.current?.flush();
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saves.current?.hasChanges()) e.preventDefault();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);

  const handleShareHandled = useCallback(() => {
    sessionStorage.removeItem(SHARE_KEY);
    setShare(null);
  }, []);

  const clearVault = () => {
    session.current = null;
    clearTimeout(timer.current);
    saves.current = null;
    setNotification(null);
    setBookmarks([]);
    setFolders([]);
  };

  const lockOrSignOut = async (signOut: boolean, discard = false) => {
    setClosing(true);
    setConfirmExit(null);
    clearTimeout(timer.current);
    if (!discard && saves.current && !(await saves.current.flush())) {
      setConfirmExit(signOut ? 'sign out' : 'lock');
      setClosing(false);
      return;
    }
    clearVault();
    if (signOut) {
      await api.logout().catch(() => undefined);
      setEmail('');
      setView('signin');
    } else {
      setView('unlock');
    }
    setClosing(false);
  };

  const handleChangePassphrase = async (newPassphrase: string) => {
    const active = session.current;
    clearTimeout(timer.current);
    const current = await saves.current?.flush();
    if (!active || active !== session.current) return;
    if (!current) throw new Error('Save your edits before changing your passphrase.');
    const updated = await active.changePassphrase(newPassphrase, current);
    if (active !== session.current) return;
    handleUnlocked(active, updated);
    notify('success', 'Passphrase changed. Use it next time you unlock.');
  };

  const handleDeleteAccount = async (confirmEmail: string) => {
    await api.deleteAccount(confirmEmail);
    clearVault();
    setEmail('');
    setView('signin');
    notify('success', 'Your account and vault were deleted.');
  };

  return (
    <div className="min-h-dvh bg-canvas text-body">
      {(view === 'booting' || view === 'verifying' || closing) && (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-5 text-mute" role="status">
          <BrandMark className="h-10 w-auto" />
          <p className="flex items-center gap-2 text-sm"><Spinner size={14} /> {closing ? 'Closing your vault…' : view === 'verifying' ? 'Signing you in…' : 'Opening ZenMark…'}</p>
        </div>
      )}
      {view === 'signin' && <SignIn api={api} onSignedIn={afterSignIn} onBack={() => window.location.assign('/')} />}
      {view === 'unlock' && !closing && (
        <Unlock api={api} email={email} hasVault={hasVault} onUnlocked={handleUnlocked} onSignOut={() => lockOrSignOut(true)} />
      )}
      {view === 'dashboard' && !closing && (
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
          syncStatus={syncStatus}
          share={share}
          onShareHandled={handleShareHandled}
        />
      )}

      {confirmExit && (
        <Modal title="Unsaved changes" onClose={() => setConfirmExit(null)}
          description="Your latest edits haven’t been saved. Keep ZenMark open to try again when you reconnect.">
          <div className="flex flex-col gap-2">
            <button className={btn.primary} onClick={() => setConfirmExit(null)}>Keep vault open</button>
            <button className={btn.danger} onClick={() => lockOrSignOut(confirmExit === 'sign out', true)}>
              {confirmExit === 'lock' ? 'Discard edits and lock' : 'Discard edits and sign out'}
            </button>
          </div>
        </Modal>
      )}

      {notification && !closing && !confirmExit && (
        <Toast tone={notification.type === 'error' ? 'error' : 'info'} message={notification.message} onDismiss={() => setNotification(null)} />
      )}
    </div>
  );
};

export default App;
