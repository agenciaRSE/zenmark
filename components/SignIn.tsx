import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Inbox, Mail } from 'lucide-react';
import type { Api } from '../lib/api';
import { AuthShell, AuthTitle, ErrorBox, Field, Spinner, btn } from './ui';

interface SignInProps {
  api: Api;
  onSignedIn: (email: string) => void;
  onBack: () => void;
}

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

  const back = step === 'code' ? () => { setStep('email'); setCode(''); setError(''); setResent(false); } : onBack;
  const digits = code.replace(/\D/g, '');

  return (
    <AuthShell action={<button onClick={back} className={btn.quiet}><ArrowLeft size={16} aria-hidden="true" />{step === 'code' ? 'Change email' : 'Back to site'}</button>}>
      {step === 'email' ? (
        <>
          <AuthTitle icon={Mail} title="Sign in to ZenMark">No password. We email you a link and an 8‑digit code. New here? The same email creates your account.</AuthTitle>
          {error && <ErrorBox message={error} />}
          <form key="email" onSubmit={sendLink} className="space-y-4">
            <Field
              label="Email" type="email" required autoFocus autoComplete="email" inputMode="email"
              value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
            />
            <button type="submit" disabled={loading} className={`${btn.primary} w-full`}>
              {loading && <Spinner />}
              {loading ? 'Sending…' : 'Email me a sign-in link'}
              {!loading && <ArrowRight size={17} aria-hidden="true" />}
            </button>
          </form>
        </>
      ) : (
        <>
          <AuthTitle icon={Inbox} title="Check your inbox">
            We sent a link and a code to <span className="wrap-anywhere text-ink">{email}</span>. Open the link on this device, or type the code here.
          </AuthTitle>
          {error && <ErrorBox message={error} />}
          <form key="code" onSubmit={verify} className="space-y-4">
            <Field
              label="8-digit code" required autoFocus autoComplete="one-time-code" inputMode="numeric"
              value={code} onChange={e => setCode(e.target.value.replace(/[^\d ]/g, '').slice(0, 9))}
              className="text-center font-mono text-2xl tracking-[0.22em] tabular-nums" placeholder="1234 5678"
              hint="The code expires in 15 minutes."
            />
            <button type="submit" disabled={loading || digits.length !== 8} className={`${btn.primary} w-full`}>
              {loading && <Spinner />}
              {loading ? 'Checking…' : 'Sign in'}
              {!loading && <ArrowRight size={17} aria-hidden="true" />}
            </button>
          </form>
          <p className="mt-6 text-center text-sm text-mute" aria-live="polite">
            {resent ? 'Sent again. If it still isn’t there, check your spam folder.' : 'Didn’t get it?'}{' '}
            {!resent && (
              <button onClick={async () => { await sendLink(); setResent(true); }} disabled={loading} className="rounded font-medium text-jade underline decoration-line-strong underline-offset-4 hover:decoration-jade">
                Send it again
              </button>
            )}
          </p>
        </>
      )}
    </AuthShell>
  );
};

export default SignIn;
