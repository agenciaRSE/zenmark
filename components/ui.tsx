import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { AlertCircle, Eye, EyeOff, LockKeyhole, X, type LucideIcon } from 'lucide-react';

export const BrandMark: React.FC<{ className?: string }> = ({ className = 'h-6 w-auto' }) => (
  <img src="/icons/mark.svg" alt="" width="64" height="80" className={className} />
);

export const BrandLogo: React.FC = () => (
  <img src="/logo.svg" width="374" height="80" alt="ZenMark" className="h-7 w-auto" />
);

export function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

// Draw from the hostname locally. A favicon service would learn which sites are saved.
const colors = [
  'bg-[#272b30] text-[#edf2f7]', 'bg-[#27213b] text-[#c2adff]',
  'bg-[#342419] text-[#ffb478]', 'bg-[#1b2c39] text-[#86caff]', 'bg-jade/10 text-jade',
];
export const Monogram: React.FC<{ url: string; compact?: boolean }> = ({ url, compact }) => {
  const name = hostOf(url);
  const initial = name.charAt(0) || '·';
  const color = colors[(initial.charCodeAt(0) + name.length) % colors.length];
  const size = compact ? 'size-7 rounded-md text-[11px]' : 'size-9 rounded-lg text-sm';
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center border border-line font-semibold uppercase ${size} ${color}`}>
      {initial}
    </span>
  );
};

const base = 'press inline-flex items-center justify-center gap-2 rounded-[0.55rem] text-[0.9375rem] font-semibold tracking-[-0.015em] disabled:opacity-45 disabled:cursor-not-allowed';
export const btn = {
  primary: `${base} min-h-11 px-5 bg-jade text-[#062317] shadow-[inset_0_1px_0_#fff6] enabled:hover:bg-[#99f6ca]`,
  ghost: `${base} min-h-11 px-4 border border-line-strong bg-ink/[0.04] text-ink hover:border-ink/35 hover:bg-ink/[0.07]`,
  quiet: `${base} min-h-11 px-4 text-mute hover:text-ink`,
  danger: `${base} min-h-11 px-5 border border-danger/40 text-danger hover:bg-danger/10`,
  icon: 'press inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-mute hover:text-ink hover:bg-ink/[0.06]',
};

export const inputClass =
  'w-full min-h-12 rounded-lg border border-line-strong bg-canvas px-4 text-base text-ink placeholder:text-faint outline-none transition-colors focus:border-jade/80 focus:ring-3 focus:ring-jade/10 focus-visible:outline-none';

/** A labelled input. `hint` sits under the field and is announced with it. */
export const Field: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: React.ReactNode; hintTone?: 'mute' | 'warn' }
> = ({ label, hint, hintTone = 'mute', className = '', ...input }) => {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const secret = input.type === 'password';
  return (
    <div>
      <label htmlFor={id} className="mb-2 block wrap-anywhere text-sm font-medium text-ink">{label}</label>
      <div className="relative">
        <input
          id={id} aria-describedby={hint ? `${id}-hint` : undefined}
          className={`${inputClass} ${secret ? 'pr-12' : ''} ${className}`}
          {...input} type={secret && visible ? 'text' : input.type}
        />
        {secret && (
          <button type="button" className={`${btn.icon} absolute top-1 right-1`}
            aria-label={visible ? 'Hide passphrase' : 'Show passphrase'}
            aria-controls={id} onClick={() => setVisible(value => !value)}>
            {visible ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
          </button>
        )}
      </div>
      {hint && <p id={`${id}-hint`} className={`mt-2 text-sm ${hintTone === 'warn' ? 'text-[#f0c27a]' : 'text-mute'}`}>{hint}</p>}
    </div>
  );
};

export const ErrorBox: React.FC<{ message: string }> = ({ message }) => (
  <div role="alert" className="mb-5 flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/[0.06] p-4 text-sm text-danger">
    <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
    <span>{message}</span>
  </div>
);

/**
 * A dialog: labelled, closes on Escape and on the backdrop, focuses its first
 * field and gives focus back to whatever opened it.
 */
export const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; description?: string }> = ({
  title, onClose, children, description,
}) => {
  const titleId = useId();
  const panel = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const modal = panel.current!;
    modal.showModal();
    modal.querySelector<HTMLElement>('input:enabled, select:enabled, textarea:enabled, button:enabled:not([data-close])')?.focus();
    return () => modal.close();
  }, []);
  return (
    <dialog
      ref={panel} aria-labelledby={titleId}
      onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      className="sheet fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none items-end justify-center bg-transparent text-body open:flex sm:items-center sm:p-4"
    >
      <div className="enter pane relative max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border border-line-strong bg-raised p-5 shadow-[0_30px_80px_-20px_#000c] sm:max-w-md sm:rounded-2xl sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="min-w-0 wrap-anywhere">
            <h2 id={titleId} className="text-2xl leading-tight font-semibold tracking-[-0.04em] text-ink">{title}</h2>
            {description && <p className="mt-1 text-sm text-mute">{description}</p>}
          </div>
          <button data-close onClick={onClose} aria-label="Close" className={`${btn.icon} -mt-1`}><X size={18} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
};

/** A short message at the bottom of the screen, with an optional action (Undo). */
export const Toast: React.FC<{
  tone?: 'info' | 'error';
  message: string;
  action?: { label: string; onClick: () => void };
  onDismiss: () => void;
}> = ({ tone = 'info', message, action, onDismiss }) => (
  <div
    role={tone === 'error' ? 'alert' : 'status'}
    className={`toast enter fixed inset-x-3 bottom-3 z-[300] flex items-center gap-3 rounded-xl border p-3 pl-4 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.8)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:max-w-sm ${
      tone === 'error' ? 'border-danger/30 bg-[#1d1413] text-danger' : 'border-line-strong bg-raised-2 text-ink'
    }`}
  >
    <span className="min-w-0 flex-1 wrap-anywhere text-sm leading-snug">{message}</span>
    {action && (
      <button onClick={action.onClick} className="press rounded-lg px-3 py-2 text-sm font-medium text-jade hover:bg-jade/10">{action.label}</button>
    )}
    <button onClick={onDismiss} aria-label="Dismiss" className={btn.icon}><X size={16} /></button>
  </div>
);

/** Shared frame for signing in, setting up, unlocking, and recovering a vault. */
export const AuthShell: React.FC<{ action?: React.ReactNode; children: React.ReactNode }> = ({ action, children }) => (
  <div className="flex min-h-dvh flex-col">
    <header className="border-b border-line">
      <div className="auth-wrap flex h-16 items-center justify-between min-[901px]:h-[4.75rem]">
        <a href="/" className="rounded-lg"><BrandLogo /></a>
        {action}
      </div>
    </header>
    <main className="auth-wrap auth-body">
      <div className="auth-visual" aria-hidden="true">
        <img className="vault-illustration w-full" src="/vault.webp" width="1254" height="1254" alt="" />
      </div>
      <div className="auth-form enter">{children}</div>
    </main>
  </div>
);

export const AuthTitle: React.FC<{ title: string; icon?: LucideIcon; children?: React.ReactNode }> = ({
  title, icon: Icon = LockKeyhole, children,
}) => (
  <div className="mb-6">
    <span className="mb-5 inline-grid size-11 place-items-center rounded-xl border border-jade/20 bg-jade/[0.06] text-jade">
      <Icon size={21} strokeWidth={1.75} aria-hidden="true" />
    </span>
    <h1 className="font-semibold leading-[1.1] tracking-[-0.045em] text-ink text-balance">{title}</h1>
    {children && <p className="mt-3 text-[0.96rem] leading-relaxed text-body text-pretty">{children}</p>}
  </div>
);

export const Spinner: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className="animate-spin" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
    <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);
