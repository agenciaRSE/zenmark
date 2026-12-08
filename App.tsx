
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ViewState, Bookmark, Folder, User, LegalSection, AccountType } from './types';
import Landing from './components/Landing';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import TeamsLanding from './components/TeamsLanding';
import LegalModals from './components/LegalModals';
import PasswordReset from './components/PasswordReset';
import { encryptData, decryptData, DecryptionError } from './lib/security';
import { CloudAPI } from './lib/api';
import { supabase } from './lib/supabase';
import { X } from 'lucide-react';


const STORAGE_KEY_USER_SESSION = 'zenmark_session';

const App: React.FC = () => {
  const [view, setView] = useState<ViewState>('landing');
  const [authAccountType, setAuthAccountType] = useState<AccountType>('personal');
  const [initialAuthMode, setInitialAuthMode] = useState<'login' | 'register'>('login');
  const [user, setUser] = useState<(User & { password?: string }) | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [activeLegal, setActiveLegal] = useState<LegalSection>(null);
  const [notification, setNotification] = useState<{type: 'success' | 'error', message: string} | null>(null);

  // Controlamos si el vault ya ha sido cargado inicialmente para evitar sobreescrituras accidentales
  const isVaultLoaded = useRef(false);

  useEffect(() => {
    const savedSession = localStorage.getItem(STORAGE_KEY_USER_SESSION);
    if (savedSession) {
      setView('auth');
    }
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setView('passwordRecovery');
      }
    });
    return () => subscription.unsubscribe();
  }, []);
  
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  useEffect(() => {
    if (syncError) {
      setNotification({ type: 'error', message: syncError });
    }
  }, [syncError]);

  const loadFromCloud = useCallback(async (userData: User & { password?: string }) => {
    if (!userData.password) return;
    setIsLoading(true);
    try {
      const encryptedVault = await CloudAPI.fetchVault();
      if (encryptedVault) {
        const decrypted = await decryptData(encryptedVault, userData.password, userData.email);
        setBookmarks(decrypted?.bookmarks || []);
        setFolders(decrypted?.folders || []);
      }
      // Only now is it safe to let the sync effect write: until the remote
      // vault has been read and decrypted, an upload would replace real data
      // with the empty in-memory state.
      isVaultLoaded.current = true;
    } catch (err) {
      console.error("Cloud fetch failed", err);
      isVaultLoaded.current = false;
      setSyncError(
        err instanceof DecryptionError
          ? "Could not decrypt your vault. Syncing is paused so your stored data is not overwritten."
          : "Failed to fetch vault from cloud. Syncing is paused."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && view === 'dashboard') {
      loadFromCloud(user);
    }
  }, [user, view, loadFromCloud]);

  // Sincronización Automática con Debounce más agresivo y validación de carga
  useEffect(() => {
    const sync = async () => {
      // CRITICO: Solo sincronizamos si el vault ya se cargó inicialmente. 
      if (!isVaultLoaded.current || !user?.password) return;

      setIsSyncing(true);
      setSyncError(null);
      try {
        const encrypted = await encryptData({ bookmarks, folders }, user.password);
        await CloudAPI.saveVault(encrypted);
        console.debug("Vault synchronized successfully.");
      } catch (err) {
        console.error("Sync error", err);
        setSyncError("Cloud sync failed. Data is only saved locally.");
      } finally {
        setIsSyncing(false);
      }
    };

    const debounceSync = setTimeout(sync, 800);
    return () => clearTimeout(debounceSync);
  }, [bookmarks, folders, user]);

  const handleLoginSuccess = (userData: User & { password?: string }) => {
    setUser(userData);
    // Only a flag: the previous version persisted the account email and name in
    // localStorage, which is readable by any script on the origin and is not
    // needed — it just decides which view to show on reload.
    localStorage.setItem(STORAGE_KEY_USER_SESSION, '1');
    setView('dashboard');
  };

  const handleLogout = () => {
    if (isSyncing) {
      if (!confirm("Sync in progress. Do you want to logout anyway? Recent changes might be lost.")) return;
    }
    setUser(null);
    setBookmarks([]);
    setFolders([]);
    isVaultLoaded.current = false;
    localStorage.removeItem(STORAGE_KEY_USER_SESSION);
    setView('landing');
  };

  const handleStartPersonal = () => {
    setAuthAccountType('personal');
    setInitialAuthMode('register');
    setView('auth');
  };
  
  const handleStartTeams = () => {
    setAuthAccountType('teams');
    setInitialAuthMode('register');
    setView('auth');
  };

  const handleSignIn = (accountType: AccountType) => {
    setAuthAccountType(accountType);
    setInitialAuthMode('login');
    setView('auth');
  };
  
  const handlePasswordResetSuccess = () => {
    setView('auth');
    setInitialAuthMode('login');
    setNotification({type: 'success', message: 'Your passphrase has been successfully updated. You can now sign in.'});
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-white selection:text-black">
      {view === 'landing' && (
        <Landing 
          onRegister={handleStartPersonal}
          onLogin={() => handleSignIn('personal')}
          onOpenLegal={setActiveLegal} 
          onOpenTeams={() => setView('teams')}
        />
      )}
      {view === 'teams' && (
        <TeamsLanding 
          onBack={() => setView('landing')} 
          onRegister={handleStartTeams}
          onLogin={() => handleSignIn('teams')}
        />
      )}
      {view === 'auth' && (
        <Auth 
          accountType={authAccountType} 
          onLogin={handleLoginSuccess} 
          onBack={() => setView('landing')} 
          initialMode={initialAuthMode} 
        />
      )}
      {view === 'passwordRecovery' && (
        <PasswordReset onSuccess={handlePasswordResetSuccess} />
      )}
      {view === 'dashboard' && user && (
        <Dashboard 
          user={user} 
          onLogout={handleLogout}
          bookmarks={bookmarks}
          setBookmarks={setBookmarks}
          folders={folders}
          setFolders={setFolders}
          isSyncing={isSyncing}
          isLoading={isLoading}
        />
      )}
      
      {activeLegal && (
        <LegalModals section={activeLegal} onClose={() => setActiveLegal(null)} />
      )}
      
      {notification && (
        <div className={`fixed bottom-6 right-6 z-[100] max-w-sm p-4 border rounded-2xl backdrop-blur-xl flex items-start gap-3 animate-in fade-in slide-in-from-bottom-4 ${notification.type === 'error' ? 'bg-red-500/10 border-red-500/20' : 'bg-emerald-500/10 border-emerald-500/20'}`}>
          <div className={`w-2 h-2 mt-1.5 rounded-full ${notification.type === 'error' ? 'bg-red-500' : 'bg-emerald-500'} animate-pulse shrink-0`} />
          <span className={`text-xs font-bold uppercase tracking-widest ${notification.type === 'error' ? 'text-red-500' : 'text-emerald-500'}`}>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="ml-auto -mr-1 -mt-1 p-1 text-zinc-500 hover:text-white"><X size={14} /></button>
        </div>
      )}
    </div>
  );
};

export default App;