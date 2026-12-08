import React, { useEffect, useId, useRef } from 'react';
import { AlertCircle, X } from 'lucide-react';

/** The ribbon: left half readable (paper), right half encrypted (jade). Same mark as the site. */
export const BrandMark: React.FC<{ className?: string }> = ({ className = 'h-6 w-auto' }) => (
  <svg viewBox="19 11 26 42" className={className} aria-hidden="true">
    <path d="M21 11h11v33.5L19 53V13a2 2 0 0 1 2-2z" fill="#f4f1ea" />
    <path d="M32 11h11a2 2 0 0 1 2 2v40l-13-8.5z" fill="#8fdcb8" />
  </svg>
);

const base = 'press inline-flex items-center justify-center gap-2 rounded-full font-medium disabled:opacity-40 disabled:cursor-not-allowed';
export const btn = {
  primary: `${base} min-h-11 px-5 bg-ink text-canvas hover:bg-white`,
  ghost: `${base} min-h-11 px-5 border border-line-strong text-ink hover:border-ink`,
  quiet: `${base} min-h-11 px-4 text-mute hover:text-ink`,
  danger: `${base} min-h-11 px-5 border border-danger/40 text-danger hover:bg-danger/10`,
  icon: 'press inline-flex size-10 items-center justify-center rounded-lg text-mute hover:text-ink hover:bg-ink/[0.06]',
};

export const inputClass =
  'w-full min-h-12 rounded-xl border border-line-strong bg-canvas px-4 text-base text-ink placeholder:text-faint outline-none transition-colors focus:border-ink/50 focus-visible:outline-none';

/** A labelled input. `hint` sits under the field and is announced with it. */
export const Field: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: React.ReactNode; hintTone?: 'mute' | 'warn' }
> = ({ label, hint, hintTone = 'mute', className = '', ...input }) => {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-ink">{label}</label>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={`${inputClass} ${className}`} {...input} />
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
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); opener?.focus?.(); };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center sm:items-center sm:p-4">
      <div className="enter-fade absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="enter relative max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border border-line-strong bg-raised p-6 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] sm:max-w-md sm:rounded-2xl sm:p-8"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="font-serif text-3xl leading-tight text-ink">{title}</h2>
            {description && <p className="mt-1 text-sm text-mute">{description}</p>}
          </div>
          <button data-close onClick={onClose} aria-label="Close" className={`${btn.icon} -mr-2 -mt-1`}><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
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
    className={`enter fixed inset-x-3 bottom-3 z-[300] flex items-center gap-3 rounded-xl border p-3 pl-4 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.8)] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:max-w-sm ${
      tone === 'error' ? 'border-danger/30 bg-[#1d1413] text-danger' : 'border-line-strong bg-raised-2 text-ink'
    }`}
  >
    <span className="flex-1 text-sm leading-snug">{message}</span>
    {action && (
      <button onClick={action.onClick} className="press rounded-lg px-3 py-2 text-sm font-medium text-jade hover:bg-jade/10">{action.label}</button>
    )}
    <button onClick={onDismiss} aria-label="Dismiss" className={btn.icon}><X size={16} /></button>
  </div>
);

/** Frame for the sign-in and unlock steps: brand on the left, one action on the right, one card. */
export const AuthShell: React.FC<{ action?: React.ReactNode; children: React.ReactNode }> = ({ action, children }) => (
  <div className="flex min-h-dvh flex-col">
    <header className="flex h-16 items-center justify-between px-4 sm:px-8">
      <a href="/" className="flex items-center gap-2.5 rounded-lg text-ink">
        <BrandMark />
        <span className="font-serif text-[1.4rem] leading-none">ZenMark</span>
      </a>
      {action}
    </header>
    <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-[min(10vh,5rem)] sm:items-center sm:pt-0">
      <div className="enter w-full max-w-[26rem]">{children}</div>
    </main>
  </div>
);

export const AuthTitle: React.FC<{ title: React.ReactNode; children?: React.ReactNode }> = ({ title, children }) => (
  <div className="mb-8">
    <h1 className="font-serif text-[2.5rem] leading-[1.05] tracking-[-0.01em] text-ink text-balance">{title}</h1>
    {children && <p className="mt-3 text-base text-mute text-pretty">{children}</p>}
  </div>
);

export const Spinner: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className="animate-spin" aria-hidden="true">
    <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
    <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);
