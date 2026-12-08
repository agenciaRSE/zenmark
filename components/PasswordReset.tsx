
import React, { useState } from 'react';
import { KeyRound, RefreshCw, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { CloudAPI } from '../lib/api';

interface PasswordResetProps {
  onSuccess: () => void;
}

const PasswordReset: React.FC<PasswordResetProps> = ({ onSuccess }) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
        setError("Passphrase must be at least 8 characters long.");
        return;
    }
    if (password !== confirmPassword) {
      setError("Passphrases do not match.");
      return;
    }
    setLoading(true);
    setError('');
    try {
      await CloudAPI.updatePassword(password);
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-black px-4 bg-grid">
      <div className="w-full max-w-md p-10 rounded-[2.5rem] border-gradient bg-zinc-950/40 backdrop-blur-2xl shadow-[0_0_100px_rgba(0,0,0,1)]">
        <div className="flex justify-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shimmer">
            <KeyRound size={32} className="text-white"/>
          </div>
        </div>

        <h2 className="text-3xl font-bold mb-2 text-center text-white tracking-tight">Set New Passphrase</h2>
        <p className="text-zinc-500 mb-10 text-center text-sm font-medium">
          Create a new strong master passphrase for your vault.
        </p>
        
        {error && (
            <div className="mb-8 flex items-start gap-3 p-5 rounded-[1.5rem] bg-red-500/[0.03] border border-red-500/20 text-red-400 text-[13px] animate-in fade-in slide-in-from-top-2" role="alert">
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <span className="leading-tight font-medium">{error}</span>
            </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="pass" className="block text-[10px] font-bold text-zinc-600 mb-2 uppercase tracking-[0.2em] ml-1">New Master Passphrase</label>
            <div className="relative">
              <input id="pass" required type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4.5 focus:outline-none focus:border-white/20 transition-all text-sm pr-14 text-white placeholder:text-zinc-800" placeholder="••••••••" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-6 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-white">
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div>
            <label htmlFor="confirm-pass" className="block text-[10px] font-bold text-zinc-600 mb-2 uppercase tracking-[0.2em] ml-1">Confirm Passphrase</label>
            <input id="confirm-pass" required type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full bg-white/[0.02] border border-white/5 rounded-2xl px-6 py-4.5 focus:outline-none focus:border-white/20 transition-all text-sm text-white placeholder:text-zinc-800" placeholder="••••••••" />
          </div>
          <button type="submit" disabled={loading} className="w-full py-5 bg-white text-black font-bold rounded-2xl hover:bg-zinc-200 transition-all mt-4 disabled:opacity-50 flex items-center justify-center gap-3 group shadow-2xl active:scale-[0.98]">
            {loading ? <RefreshCw size={18} className="animate-spin" /> : null}
            <span className="tracking-[0.2em] uppercase text-[11px] font-black">{loading ? 'Securing...' : 'Update and Secure Vault'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default PasswordReset;
