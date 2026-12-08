import React, { useState } from 'react';
import { ArrowLeft, Mail, RefreshCw, AlertCircle } from 'lucide-react';
import type { Api } from '../lib/api';

interface SignInProps {
  api: Api;
  onSignedIn: (email: string) => void;
  onBack: () => void;
}

export const fieldClass =
  'w-full bg-white/[0.03] border border-white/10 rounded-2xl px-5 py-4 text-base text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/40 transition-colors';
export const primaryButtonClass =
  'w-full py-4 bg-white text-black font-bold rounded-2xl hover:bg-zinc-200 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 active:scale-[0.99]';
export const cardClass =
  'w-full max-w-md p-8 sm:p-10 rounded-[2rem] border-gradient bg-zinc-950/40 backdrop-blur-2xl';

export const ErrorBox: React.FC<{ message: string }> = ({ message }) => (
  <div className="mb-6 flex items-start gap-3 p-4 rounded-2xl bg-red-500/[0.06] border border-red-500/20 text-red-300 text-sm" role="alert">
    <AlertCircle size={18} className="shrink-0 mt-0.5" />
    <span>{message}</span>
  </div>
);

/**
 * Passwordless sign-in: one email field, then a link or an 8-digit code.
 * New and returning users go through the same flow; the account is created on
 * first verification.
 */
const SignIn: React.FC<SignInProps> = ({ api, onSignedIn, onBack }) => {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resent, setResent] = useState(false);

  const sendLink = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.startSignIn(email.trim());
      setStep('code');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.verifyCode(email.trim(), code);
      onSignedIn(res.email);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-black px-4 bg-grid">
      <button
        onClick={step === 'code' ? () => { setStep('email'); setCode(''); setError(''); } : onBack}
        className="absolute top-6 left-4 sm:left-8 flex items-center gap-2 text-zinc-400 hover:text-white transition-colors px-4 py-3"
      >
        <ArrowLeft size={18} />
        <span className="text-sm font-semibold">Back</span>
      </button>

      <div className={cardClass}>
        <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-6">
          <Mail size={26} className="text-white" />
        </div>

        {step === 'email' ? (
          <>
            <h1 className="text-2xl sm:text-3xl font-bold mb-2 text-center text-white tracking-tight">Sign in to ZenMark</h1>
            <p className="text-zinc-400 mb-8 text-center">No password. We email you a link and a code.</p>
            {error && <ErrorBox message={error} />}
            <form onSubmit={sendLink} className="space-y-4">
              <label htmlFor="email" className="block text-sm font-semibold text-zinc-300">Email</label>
              <input
                id="email" type="email" required autoFocus autoComplete="email" inputMode="email"
                value={email} onChange={e => setEmail(e.target.value)}
                className={fieldClass} placeholder="you@example.com"
              />
              <button type="submit" disabled={loading} className={primaryButtonClass}>
                {loading && <RefreshCw size={16} className="animate-spin" />}
                {loading ? 'Sending…' : 'Email me a sign-in link'}
              </button>
            </form>
            <p className="text-xs text-zinc-500 text-center mt-6">New here? The same email creates your account.</p>
          </>
        ) : (
          <>
            <h1 className="text-2xl sm:text-3xl font-bold mb-2 text-center text-white tracking-tight">Check your inbox</h1>
            <p className="text-zinc-400 mb-8 text-center">
              We sent a link and a code to <span className="text-white font-medium break-all">{email}</span>.
              Open the link, or type the code here.
            </p>
            {error && <ErrorBox message={error} />}
            <form onSubmit={verify} className="space-y-4">
              <label htmlFor="code" className="block text-sm font-semibold text-zinc-300">8-digit code</label>
              <input
                id="code" required autoFocus autoComplete="one-time-code" inputMode="numeric"
                value={code} onChange={e => setCode(e.target.value.replace(/[^\d ]/g, '').slice(0, 9))}
                className={`${fieldClass} text-center text-2xl tracking-[0.3em] font-mono`} placeholder="1234 5678"
              />
              <button type="submit" disabled={loading || code.replace(/\D/g, '').length !== 8} className={primaryButtonClass}>
                {loading && <RefreshCw size={16} className="animate-spin" />}
                {loading ? 'Checking…' : 'Sign in'}
              </button>
            </form>
            <button
              onClick={async () => { await sendLink(); setResent(true); }}
              disabled={loading}
              className="w-full mt-4 py-3 text-sm text-zinc-400 hover:text-white transition-colors"
            >
              {resent ? 'Sent again. Check spam too.' : "Didn't get it? Send again"}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default SignIn;
