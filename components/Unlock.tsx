import React, { useState } from 'react';
import { Copy, Download, Check, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import type { Api } from '../lib/api';
import { DecryptionError } from '../lib/security';
import { VaultSession } from '../lib/vault-session';
import type { VaultData } from '../lib/vault-sync';
import { AuthShell, AuthTitle, ErrorBox, Field, Spinner, btn } from './ui';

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

  const tooShort = passphrase.length > 0 && passphrase.length < MIN_PASSPHRASE;
  const mismatch = confirm.length > 0 && confirm !== passphrase;
  const passphraseOk = passphrase.length >= MIN_PASSPHRASE && confirm === passphrase;

  const downloadRecoveryKey = () => {
    const text = `ZenMark recovery key for ${email}\n\n${recoveryKey}\n\nKeep it somewhere safe. It is the only way back into your vault if you forget your passphrase.\n`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zenmark-recovery-key.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const newPassphraseFields = (
    <>
      <Field
        label="Vault passphrase" type="password" required autoFocus autoComplete="new-password"
        value={passphrase} onChange={e => setPassphrase(e.target.value)}
        hint={tooShort ? `${MIN_PASSPHRASE - passphrase.length} more characters. A short sentence works well.` : `At least ${MIN_PASSPHRASE} characters. A short sentence works well.`}
        hintTone={tooShort ? 'warn' : 'mute'}
      />
      <Field
        label="Repeat it" type="password" required autoComplete="new-password"
        value={confirm} onChange={e => setConfirm(e.target.value)}
        hint={mismatch ? 'The two passphrases do not match yet.' : undefined} hintTone="warn"
      />
    </>
  );

  let body: React.ReactNode;

  if (mode === 'unlock' || mode === 'recover') {
    const recovering = mode === 'recover';
    body = (
      <>
        <AuthTitle icon={recovering ? KeyRound : undefined} title={recovering ? 'Use your recovery key' : 'Unlock your vault'}>
          {recovering
            ? 'The 32-character key you saved when you created the vault. Dashes and spaces are optional.'
            : <>Signed in as <span className="wrap-anywhere text-ink">{email}</span>. Your passphrase decrypts the vault on this device.</>}
        </AuthTitle>
        {error && <ErrorBox message={error} />}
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
            <Field key="recovery" label="Recovery key" required autoFocus autoComplete="off" spellCheck={false}
              value={recoveryInput} onChange={e => setRecoveryInput(e.target.value)}
              className="font-mono uppercase tracking-wider" placeholder="ABCD-EFGH-…" />
          ) : (
            <Field key="passphrase" label="Vault passphrase" type="password" required autoFocus autoComplete="current-password"
              value={passphrase} onChange={e => setPassphrase(e.target.value)} />
          )}
          <button type="submit" disabled={loading} className={`${btn.primary} w-full`}>
            {loading && <Spinner />}
            {loading ? 'Decrypting…' : 'Unlock'}
          </button>
        </form>
        <button onClick={() => { setMode(recovering ? 'unlock' : 'recover'); setError(''); }} className={`${btn.quiet} mt-3 w-full`}>
          {recovering ? 'I remember my passphrase' : 'Forgot your passphrase?'}
        </button>
      </>
    );
  } else if (mode === 'newPassphrase') {
    body = (
      <>
        <AuthTitle icon={KeyRound} title="Choose a new passphrase">Your vault is open. Pick a passphrase you will remember. Your recovery key keeps working.</AuthTitle>
        {error && <ErrorBox message={error} />}
        <form className="space-y-4" onSubmit={e => {
          e.preventDefault();
          if (!passphraseOk || !pending) return;
          run(async () => {
            const data = await pending.session.changePassphrase(passphrase, pending.data);
            onUnlocked(pending.session, data);
          });
        }}>
          {newPassphraseFields}
          <button type="submit" disabled={loading || !passphraseOk} className={`${btn.primary} w-full`}>
            {loading && <Spinner />}
            {loading ? 'Saving…' : 'Save and open vault'}
          </button>
        </form>
      </>
    );
  } else if (mode === 'create') {
    body = (
      <>
        <AuthTitle icon={ShieldCheck} title="Create your vault">
          Your bookmarks are encrypted on this device with a passphrase only you know. We can’t see it and we can’t reset it.
        </AuthTitle>
        {error && <ErrorBox message={error} />}
        <form className="space-y-4" onSubmit={e => {
          e.preventDefault();
          if (!passphraseOk) return;
          run(async () => {
            const result = await VaultSession.create(api, passphrase);
            setPending({ session: result.session, data: result.data });
            setRecoveryKey(result.recoveryKey);
            setMode('showRecovery');
          });
        }}>
          {newPassphraseFields}
          <button type="submit" disabled={loading || !passphraseOk} className={`${btn.primary} w-full`}>
            {loading && <Spinner />}
            {loading ? 'Creating…' : 'Create vault'}
          </button>
        </form>
      </>
    );
  } else {
    body = (
      <>
        <AuthTitle icon={KeyRound} title="Save your recovery key">If you forget your passphrase, this key is the only way back in. We don’t keep a copy.</AuthTitle>
        <div className="mb-3 select-all rounded-xl border border-jade/25 bg-jade/[0.05] px-4 py-5 text-center font-mono text-[15px] leading-relaxed tracking-wide text-ink text-balance wrap-anywhere sm:text-base">
          {recoveryKey}
        </div>
        <div className="mb-6 grid gap-2 min-[380px]:grid-cols-2">
          <button
            onClick={async () => { await navigator.clipboard.writeText(recoveryKey); setCopied(true); }}
            className={btn.ghost}
          >
            {copied ? <Check size={16} className="text-jade" aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied ? 'Copied' : 'Copy'}
          </button>
          <button onClick={downloadRecoveryKey} className={btn.ghost}>
            <Download size={16} aria-hidden="true" /> Download
          </button>
        </div>
        <label className="mb-6 flex cursor-pointer items-start gap-3 rounded-xl border border-line-strong p-4 transition-colors hover:border-ink/40">
          <input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-jade" />
          <span className="text-sm text-body">I saved my recovery key in a password manager or on paper.</span>
        </label>
        <button disabled={!saved || !pending} onClick={() => pending && onUnlocked(pending.session, pending.data)} className={`${btn.primary} w-full`}>
          Open my vault
        </button>
      </>
    );
  }

  return (
    <AuthShell
      action={mode !== 'showRecovery' && (
        <button onClick={onSignOut} className={btn.quiet}><LogOut size={16} aria-hidden="true" /> Sign out</button>
      )}
    >
      {body}
    </AuthShell>
  );
};

export default Unlock;
