
import React, { useState } from 'react';
import { User, AccountType } from '../types';
import { ArrowLeft, ShieldCheck, Lock, AlertCircle, RefreshCw, Mail, ShieldAlert, Sparkles, Briefcase, KeyRound } from 'lucide-react';
import { CloudAPI } from '../lib/api';

interface AuthProps {
  accountType: AccountType;
  onLogin: (user: User & { password?: string }) => void;
  onBack: () => void;
  initialMode: 'login' | 'register';
}

const Auth: React.FC<AuthProps> = ({ accountType, onLogin, onBack, initialMode }) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgotPassword'>(initialMode);
  const [emailSentInfo, setEmailSentInfo] = useState<{email: string, message: string} | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      if (mode === 'login' || mode === 'register') {
        if (mode === 'login') {
          const userProfile = await CloudAPI.login(email, password);
          onLogin({ 
            ...userProfile, 
            password: password 
          });
        } else { // register
          await CloudAPI.register(email, name || email.split('@')[0], password, {
            accountType: accountType,
            companyName: accountType === 'teams' ? companyName : undefined
          });
          setEmailSentInfo({ email, message: "We have dispatched a secure credential to:" });
        }
      }
    } catch (err: any) {
      if (err.message === 'EMAIL_NOT_CONFIRMED') {
        setError("Vault Locked: Please verify your identity via the secure link sent to your inbox.");
      } else if (err.message?.includes('Invalid login credentials')) {
        setError("Access Denied: Invalid credentials or incorrect master passphrase.");
      } else {
        setError(err.message || "An unknown error occurred. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError("Please enter your identity endpoint.");
      return;
    }
    setLoading(true);
    setError('');
    try {
      await CloudAPI.resetPasswordForEmail(email);
      setEmailSentInfo({ email, message: "A passphrase reset link has been sent to:" });
    } catch (err: any) {
      setError(err.message || "Failed to send reset link.");
    } finally {
      setLoading(false);
    }
  };

  const getTitle = () => {
    if (mode === 'login') return 'Access Vault';
    if (mode === 'forgotPassword') return 'Reset Passphrase';
    if (accountType === 'teams') return 'Create Team Vault';
    return 'Initialize Identity';
  };
  
  const isLogin = mode === 'login';

  if (emailSentInfo) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-black px-4 bg-grid">
        <div className="w-full max-w-md p-10 rounded-[2.5rem] border-gradient bg-zinc-950/50 backdrop-blur-2xl text-center shadow-[0_0_100px_rgba(0,0,0,1)] shimmer">
          <div className="flex justify-center mb-8">
            <div className="relative">
              <div className="absolute inset-0 bg-white/10 blur-3xl rounded-full"></div>
              <div className="w-24 h-24 rounded-3xl bg-black border border-white/10 flex items-center justify-center relative z-10 shadow-2xl">
                <Mail size={44} className="text-white animate-pulse" />
                <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-black border border-white/20 flex items-center justify-center">
                  <Sparkles size={16} className="text-white" />
                </div>
              </div>
            </div>
          </div>
          
          <h2 className="text-3xl font-bold mb-4 text-white tracking-tight">Check Your Inbox</h2>
          <p className="text-zinc-500 mb-10 leading-relaxed text-[15px]">
            {emailSentInfo.message}
            <span className="text-white font-mono block mt-3 py-3 px-4 bg-white/5 rounded-2xl border border-white/5 select-all text-sm">
              {emailSentInfo.email}
            </span>
          </p>

          <div className="space-y-4">
            <button 
              onClick={() => { setEmailSentInfo(null); setMode('login'); }}
              className="w-full py-4 bg-white text-black font-bold rounded-2xl hover:bg-zinc-200 transition-all shadow-[0_0_30px_rgba(255,255,255,0.05)] active:scale-95"
            >
              Return to Sign In
            </button>
            <div className="flex items-center justify-center gap-2 p-4 bg-white/5 rounded-2xl border border-white/5">
              <ShieldAlert size={14} className="text-zinc-600" />
              <span className="text-[10px] text-zinc-600 uppercase font-bold tracking-[0.2em]">Follow Instructions in Email</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-black px-4 bg-grid">
      <button 
        onClick={onBack}
        className="absolute top-8 left-8 flex items-center gap-2 text-zinc-500 hover:text-white transition-colors group px-4 py-2"
      >
        <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
        <span className="text-xs font-bold uppercase tracking-widest">Back</span>
      </button>

      <div className="w-full max-w-md p-10 rounded-[2.5rem] border-gradient bg-zinc-950/40 backdrop-blur-2xl shadow-[0_0_100px_rgba(0,0,0,1)]">
        <div className="flex justify-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shimmer">
            {mode === 'forgotPassword' ? <KeyRound size={32} className="text-white"/> : (accountType === 'teams' && !isLogin ? <Briefcase size={32} className="text-white" /> : <ShieldCheck size={32} className="text-white" />)}
          </div>
        </div>

        <h2 className="text-3xl font-bold mb-2 text-center text-white tracking-tight">
          {getTitle()}
        </h2>
        <p className="text-zinc-500 mb-10 text-center text-sm font-medium">
          {mode === 'login' && 'Enter your master credentials to sync.'}
          {mode === 'register' && 'Start your sovereign digital journey today.'}
          {mode === 'forgotPassword' && 'Enter your email to receive a reset link.'}
        </p>

        {error && (
          <div className="mb-8 flex items-start gap-3 p-5 rounded-[1.5rem] bg-red-500/[0.03] border border-red-500/20 text-red-400 text-[13px] animate-in fade-in slide-in-from-top-2" role="alert">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <span className="leading-tight font-medium">{error}</span>
          </div>
        )}

        {mode === 'forgotPassword' ? (
          <form onSubmit={handleForgotSubmit} className="space-y-6">
             <div>
              <label htmlFor="email" className="block text-[10px] font-bold text-zinc-600 mb-2 uppercase tracking-[0.2em] ml-1">Identity Endpoint</label>
              <input id="email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4.5 focus:outline-none focus:border-white/20 transition-all text-sm text-white placeholder:text-zinc-800" placeholder="vanguard@sovereign.one" />
            </div>
            <button type="submit" disabled={loading} className="w-full py-5 bg-white text-black font-bold rounded-2xl hover:bg-zinc-200 transition-all mt-4 disabled:opacity-50 flex items-center justify-center gap-3 group shadow-2xl active:scale-[0.98]">
              {loading ? <RefreshCw size={18} className="animate-spin" /> : null}
              <span className="tracking-[0.2em] uppercase text-[11px] font-black">{loading ? 'Sending...' : 'Send Reset Link'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleAuthSubmit} className="space-y-6">
            {mode === 'register' && accountType === 'teams' && (
              <div>
                <label htmlFor="companyName" className="block text-[10px] font-bold text-zinc-600 mb-2 uppercase tracking-[0.2em] ml-1">Company / Team Name</label>
                <input id="companyName" required type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4.5 focus:outline-none focus:border-white/20 transition-all text-sm text-white placeholder:text-zinc-800" placeholder="Ex. Sovereign Labs" />
              </div>
            )}
            {mode === 'register' && (
              <div>
                <label htmlFor="name" className="block text-[10px] font-bold text-zinc-600 mb-2 uppercase tracking-[0.2em] ml-1">Your Name</label>
                <input id="name" required type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4.5 focus:outline-none focus:border-white/20 transition-all text-sm text-white placeholder:text-zinc-800" placeholder="Ex. Socrates" />
              </div>
            )}
            <div>
              <label htmlFor="email" className="block text-[10px] font-bold text-zinc-600 mb-2 uppercase tracking-[0.2em] ml-1">Identity Endpoint</label>
              <input id="email" required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4.5 focus:outline-none focus:border-white/20 transition-all text-sm text-white placeholder:text-zinc-800" placeholder="vanguard@sovereign.one" />
            </div>
            <div>
              <label htmlFor="pass" className="block text-[10px] font-bold text-zinc-600 mb-2 uppercase tracking-[0.2em] ml-1">Master Passphrase</label>
              <div className="relative">
                <input id="pass" required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4.5 focus:outline-none focus:border-white/20 transition-all text-sm pr-14 text-white placeholder:text-zinc-800" placeholder="••••••••" />
                <Lock size={18} className="absolute right-6 top-1/2 -translate-y-1/2 text-zinc-800" />
              </div>
              {isLogin && <button type="button" onClick={() => setMode('forgotPassword')} className="text-[10px] font-bold text-zinc-600 hover:text-white mt-3 ml-1 uppercase tracking-widest transition-colors">Forgot Passphrase?</button>}
            </div>
            <button type="submit" disabled={loading} className="w-full py-5 bg-white text-black font-bold rounded-2xl hover:bg-zinc-200 transition-all mt-4 disabled:opacity-50 flex items-center justify-center gap-3 group shadow-2xl active:scale-[0.98]">
              {loading ? <RefreshCw size={18} className="animate-spin" /> : null}
              <span className="tracking-[0.2em] uppercase text-[11px] font-black">{loading ? 'Encrypting...' : (isLogin ? 'Unlock Vault' : (accountType === 'teams' ? 'Deploy Team Vault' : 'Create Vault'))}</span>
            </button>
          </form>
        )}

        <div className="mt-10 pt-8 border-t border-white/5 text-center">
          <button onClick={() => { setMode(m => m === 'login' || m === 'forgotPassword' ? 'register' : 'login'); setError(''); }} className="text-zinc-600 hover:text-white text-xs font-bold uppercase tracking-widest transition-colors">
            {mode === 'login' || mode === 'forgotPassword' ? "Register Sovereign Account" : "Access Existing Vault"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Auth;
