import React, { useState, useMemo } from 'react';
import { parseNetscapeHTML } from '../lib/security';
import { Bookmark } from '../types';
import { ErrorBox, Modal, btn } from './ui';

interface ImportModalProps {
  onClose: () => void;
  onConfirm: (isOverwrite: boolean) => void;
  fileContent: string;
  currentBookmarks: Bookmark[];
}

const n = (count: number) => count.toLocaleString('en');

const ImportModal: React.FC<ImportModalProps> = ({ onClose, onConfirm, fileContent, currentBookmarks }) => {
  const [isOverwrite, setIsOverwrite] = useState(false);

  const analysis = useMemo(() => {
    const empty = { bookmarks: [] as Bookmark[], folders: [] as unknown[], newBookmarkCount: 0, existingBookmarkCount: 0, error: null as string | null };
    if (!fileContent) return empty;

    let parsed: ReturnType<typeof parseNetscapeHTML>;
    try {
      // The file is untrusted user input; a parse failure must not take the
      // whole dashboard down with it.
      parsed = parseNetscapeHTML(fileContent);
    } catch (err) {
      return { ...empty, error: err instanceof Error ? err.message : 'This file could not be read.' };
    }

    const existingUrls = new Set(currentBookmarks.map(b => b.url));
    let newBookmarkCount = 0;
    let existingBookmarkCount = 0;
    for (const bookmark of parsed.bookmarks) {
      if (existingUrls.has(bookmark.url)) existingBookmarkCount++;
      else newBookmarkCount++;
    }
    return { bookmarks: parsed.bookmarks, folders: parsed.folders, newBookmarkCount, existingBookmarkCount, error: null as string | null };
  }, [fileContent, currentBookmarks]);

  const option = (checked: boolean, danger = false) =>
    `flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
      checked ? (danger ? 'border-danger/50 bg-danger/[0.06]' : 'border-jade/40 bg-jade/[0.05]') : 'border-line-strong hover:border-ink/40'
    }`;

  return (
    <Modal title="Import bookmarks" description="Check what is in the file before it goes into your vault." onClose={onClose}>
      {analysis.error && <ErrorBox message={analysis.error} />}

      {!analysis.error && (
        <dl className="mb-6 grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-canvas text-center">
          <div className="p-2 sm:p-3"><dt className="text-xs text-faint">In the file</dt><dd className="mt-1 font-semibold text-2xl tracking-tight tabular-nums text-ink">{n(analysis.bookmarks.length)}</dd></div>
          <div className="p-2 sm:p-3"><dt className="text-xs text-faint">New</dt><dd className="mt-1 font-semibold text-2xl tracking-tight tabular-nums text-jade">{n(analysis.newBookmarkCount)}</dd></div>
          <div className="p-2 sm:p-3"><dt className="text-xs text-faint">Folders</dt><dd className="mt-1 font-semibold text-2xl tracking-tight tabular-nums text-ink">{n(analysis.folders.length)}</dd></div>
        </dl>
      )}

      <fieldset className="space-y-2" disabled={Boolean(analysis.error)}>
        <legend className="mb-2 text-sm font-medium text-ink">How to import</legend>
        <label className={option(!isOverwrite)}>
          <input type="radio" name="import-mode" checked={!isOverwrite} onChange={() => setIsOverwrite(false)} className="mt-0.5 size-4 shrink-0 accent-jade" />
          <span>
            <span className="block text-sm font-medium text-ink">Add the new ones</span>
            <span className="block text-sm text-mute">
              Keeps everything you have. {analysis.existingBookmarkCount > 0 ? `${n(analysis.existingBookmarkCount)} already in your vault will be skipped.` : 'Nothing in the file is a duplicate.'}
            </span>
          </span>
        </label>
        <label className={option(isOverwrite, true)}>
          <input type="radio" name="import-mode" checked={isOverwrite} onChange={() => setIsOverwrite(true)} className="mt-0.5 size-4 shrink-0 accent-danger" />
          <span>
            <span className={`block text-sm font-medium ${isOverwrite ? 'text-danger' : 'text-ink'}`}>Replace my whole vault</span>
            <span className="block text-sm text-mute">Deletes every bookmark and folder you have now, then imports the file.</span>
          </span>
        </label>
      </fieldset>

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button onClick={onClose} className={btn.quiet}>Cancel</button>
        <button onClick={() => onConfirm(isOverwrite)} disabled={Boolean(analysis.error)} className={isOverwrite ? btn.danger : btn.primary}>
          {isOverwrite ? `Replace with ${n(analysis.bookmarks.length)} bookmarks` : `Add ${n(analysis.newBookmarkCount)} bookmarks`}
        </button>
      </div>
    </Modal>
  );
};

export default ImportModal;
