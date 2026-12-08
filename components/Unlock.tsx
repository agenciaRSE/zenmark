import React, { useState } from 'react';
import { KeyRound, LockKeyhole, RefreshCw, Copy, Download, Check, LogOut } from 'lucide-react';
import type { Api } from '../lib/api';
import { DecryptionError } from '../lib/security';
import { VaultSession } from '../lib/vault-session';
import type { VaultData } from '../lib/vault-sync';
import { fieldClass, primaryButtonClass, cardClass, ErrorBox } from './SignIn';

interface UnlockProps {
  api: Api;
  email: string;
  hasVault: boolean;
  onUnlocked: (session: VaultSession, data: VaultData) => void;
  onSignOut: () => void;
}

const MIN_PASSPHRASE = 10;

type Mode = 'unlock' | 'recover' | 'newPassphrase' | 'create' | 'showRecovery';

/**
 * Unlocking is separate from signing in: the email link proves who you are,
 * the vault passphrase decrypts your bookmarks and never leaves this device.
 */
const Unlock: React.FC<UnlockProps> = ({ api, email, hasVault, onUnlocked, onSignOut }) => {
  const [mode, setMode] = useState<Mode>(hasVault ? 'unlock' : 'create');
  const [passphrase, setPassphrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<{ session: VaultSession; data: VaultData } | null>(null);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setLoading(true);
    setError('');
    try {
      await fn();
    } catch (err: any) {
      setError(err instanceof DecryptionError ? `${err.message}. Try again.` : err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  const passphraseProblem =
    passphrase.length < MIN_PASSPHRASE
      ? `Use at least ${MIN_PASSPHRASE} characters. A short sentence works well.`
      : confirm && confirm !== passphrase
        ? 'The two passphrases do not match.'
        : '';

  const downloadRecoveryKey = () => {
    const text = `ZenMark recovery key for ${email}\n\n${recoveryKey}\n\nKeep it somewhere safe. It is the only way back into your vault if you forget your passphrase.\n`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zenmark-recovery-key.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const header = (icon: React.ReactNode, title: string, subtitle: React.ReactNode) => (
    <>
      <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-6">{icon}</div>
      <h1 className="text-2xl sm:text-3xl font-bold mb-2 text-center text-white tracking-tight">{title}</h1>
      <p className="text-zinc-400 mb-8 text-center">{subtitle}</p>
      {error && <ErrorBox message={error} />}
    </>
  );

  const newPassphraseFields = (
    <>
      <div>
        <label htmlFor="pass" className="block text-sm font-semibold text-zinc-300 mb-2">Vault passphrase</label>
        <input id="pass" type="password" required autoFocus autoComplete="new-password" value={passphrase}
          onChange={e => setPassphrase(e.target.value)} className={fieldClass} />
      </div>
      <div>
        <label htmlFor="confirm" className="block text-sm font-semibold text-zinc-300 mb-2">Repeat it</label>
        <input id="confirm" type="password" required autoComplete="new-password" value={confirm}
          onChange={e => setConfirm(e.target.value)} className={fieldClass} />
        {passphrase && passphraseProblem && <p className="text-sm text-amber-300/90 mt-2">{passphraseProblem}</p>}
      </div>
    </>
  );

  let body: React.ReactNode;

  if (mode === 'unlock' || mode === 'recover') {
    const recovering = mode === 'recover';
    body = (
      <>
        {header(
          <LockKeyhole size={26} className="text-white" />,
          recovering ? 'Use your recovery key' : 'Unlock your vault',
          recovering ? 'The 32-character key you saved when you created the vault.' : <>Signed in as <span className="text-white break-all">{email}</span></>
        )}
        <form
          className="space-y-4"
          onSubmit={e => {
            e.preventDefault();
            run(async () => {
              const result = await VaultSession.unlock(api, recovering ? { recoveryKey: recoveryInput } : { passphrase });
              if (recovering) {
                setPending(result);
                setPassphrase('');
                setConfirm('');
                setMode('newPassphrase');
              } else {
                onUnlocked(result.session, result.data);
              }
            });
          }}
        >
          {recovering ? (
            <input aria-label="Recovery key" required autoFocus autoComplete="off" spellCheck={false}
              value={recoveryInput} onChange={e => setRecoveryInput(e.target.value)}
              className={`${fieldClass} font-mono uppercase`} placeholder="ABCD-EFGH-…" />
          ) : (
            <>
              <label htmlFor="pass" className="block text-sm font-semibold text-zinc-300">Vault passphrase</label>
              <input id="pass" type="password" required autoFocus autoComplete="current-password"
                value={passphrase} onChange={e => setPassphrase(e.target.value)} className={fieldClass} />
            </>
          )}
          <button type="submit" disabled={loading} className={primaryButtonClass}>
            {loading && <RefreshCw size={16} className="animate-spin" />}
            {loading ? 'Decrypting…' : 'Unlock'}
          </button>
        </form>
        <button onClick={() => { setMode(recovering ? 'unlock' : 'recover'); setError(''); }}
          className="w-full mt-4 py-3 text-sm text-zinc-400 hover:text-white transition-colors">
          {recovering ? 'I remember my passphrase' : 'Forgot your passphrase?'}
        </button>
      </>
    );
  } else if (mode === 'newPassphrase') {
    body = (
      <>
        {header(<KeyRound size={26} className="text-white" />, 'Choose a new passphrase', 'Your vault is open. Set a passphrase you will remember.')}
        <form className="space-y-4" onSubmit={e => {
          e.preventDefault();
          if (passphraseProblem || confirm !== passphrase || !pending) return;
          run(async () => {
            const data = await pending.session.changePassphrase(passphrase, pending.data);
            onUnlocked(pending.session, data);
          });
        }}>
          {newPassphraseFields}
          <button type="submit" disabled={loading || Boolean(passphraseProblem) || confirm !== passphrase} className={primaryButtonClass}>
            {loading && <RefreshCw size={16} className="animate-spin" />}
            Save and open vault
          </button>
        </form>
      </>
    );
  } else if (mode === 'create') {
    body = (
      <>
        {header(
          <KeyRound size={26} className="text-white" />,
          'Create your vault',
          'Your bookmarks are encrypted on this device with a passphrase only you know. We cannot see it or reset it.'
        )}
        <form className="space-y-4" onSubmit={e => {
          e.preventDefault();
          if (passphraseProblem || confirm !== passphrase) return;
          run(async () => {
            const result = await VaultSession.create(api, passphrase);
            setPending({ session: result.session, data: result.data });
            setRecoveryKey(result.recoveryKey);
            setMode('showRecovery');
          });
        }}>
          {newPassphraseFields}
          <button type="submit" disabled={loading || Boolean(passphraseProblem) || confirm !== passphrase} className={primaryButtonClass}>
            {loading && <RefreshCw size={16} className="animate-spin" />}
            {loading ? 'Creating…' : 'Create vault'}
          </button>
        </form>
      </>
    );
  } else {
    body = (
      <>
        {header(
          <KeyRound size={26} className="text-white" />,
          'Save your recovery key',
          'If you forget your passphrase, this key is the only way back in. We do not keep a copy.'
        )}
        <div className="p-5 rounded-2xl bg-white/[0.04] border border-white/10 font-mono text-lg text-center text-white tracking-wider break-all select-all mb-4">
          {recoveryKey}
        </div>
        <div className="grid grid-cols-2 gap-3 mb-6">
          <button
            onClick={async () => { await navigator.clipboard.writeText(recoveryKey); setCopied(true); }}
            className="py-3 rounded-2xl border border-white/10 text-sm font-semibold text-zinc-200 hover:bg-white/5 flex items-center justify-center gap-2"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy'}
          </button>
          <button onClick={downloadRecoveryKey}
            className="py-3 rounded-2xl border border-white/10 text-sm font-semibold text-zinc-200 hover:bg-white/5 flex items-center justify-center gap-2">
            <Download size={16} /> Download
          </button>
        </div>
        <label className="flex items-start gap-3 p-4 rounded-2xl border border-white/10 cursor-pointer mb-6">
          <input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} className="mt-1 w-5 h-5 accent-white" />
          <span className="text-sm text-zinc-300">I saved my recovery key somewhere safe (a password manager, or printed).</span>
        </label>
        <button disabled={!saved || !pending} onClick={() => pending && onUnlocked(pending.session, pending.data)} className={primaryButtonClass}>
          Open my vault
        </button>
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-black px-4 py-16 bg-grid">
      {mode !== 'showRecovery' && (
        <button onClick={onSignOut} className="absolute top-6 right-4 sm:right-8 flex items-center gap-2 text-zinc-400 hover:text-white transition-colors px-4 py-3">
          <LogOut size={16} /> <span className="text-sm font-semibold">Sign out</span>
        </button>
      )}
      <div className={cardClass}>{body}</div>
    </div>
  );
};

export default Unlock;
