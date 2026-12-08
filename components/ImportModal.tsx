
import React, { useState, useMemo } from 'react';
import { X, UploadCloud, AlertTriangle, Bookmark as BookmarkIcon, Folder as FolderIcon, CheckSquare, Square } from 'lucide-react';
import { parseNetscapeHTML } from '../lib/security';
import { Bookmark } from '../types';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (isOverwrite: boolean) => void;
  fileContent: string;
  currentBookmarks: Bookmark[];
}

const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose, onConfirm, fileContent, currentBookmarks }) => {
  const [isOverwrite, setIsOverwrite] = useState(false);

  const analysis = useMemo(() => {
    const empty = { bookmarks: [], folders: [], newBookmarkCount: 0, existingBookmarkCount: 0, error: null as string | null };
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
      if (existingUrls.has(bookmark.url)) {
        existingBookmarkCount++;
      } else {
        newBookmarkCount++;
      }
    }

    return {
      bookmarks: parsed.bookmarks,
      folders: parsed.folders,
      newBookmarkCount,
      existingBookmarkCount,
      error: null as string | null,
    };
  }, [fileContent, currentBookmarks]);

  const handleConfirm = () => {
    onConfirm(isOverwrite);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/95 backdrop-blur-3xl" onClick={onClose} />
      <div className="relative w-full max-w-lg p-10 rounded-[3.5rem] border-gradient bg-zinc-950/50 shadow-2xl animate-in zoom-in-95 duration-300">
        <button onClick={onClose} className="absolute top-6 right-6 p-2 text-zinc-600 hover:text-white transition-colors rounded-full"><X size={20}/></button>

        <div className="flex justify-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-white shimmer">
                <UploadCloud size={32} />
            </div>
        </div>

        <h2 className="text-3xl font-black mb-2 text-white tracking-tighter text-center">Import Bookmarks</h2>
        <p className="text-zinc-500 text-center mb-8">Review the contents of the file before importing.</p>
        
        {analysis.error && (
          <div className="mb-6 flex items-start gap-3 p-5 rounded-2xl bg-red-500/[0.03] border border-red-500/20 text-red-400 text-[13px]" role="alert">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <span className="leading-tight font-medium">{analysis.error}</span>
          </div>
        )}

        <div className="bg-black/40 border border-white/5 rounded-2xl p-6 mb-6 space-y-4">
            <div className="flex justify-between items-center text-sm">
                <span className="flex items-center gap-2 text-zinc-400"><BookmarkIcon size={14}/> Total Bookmarks in File</span>
                <span className="font-bold text-white">{analysis.bookmarks.length}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
                <span className="flex items-center gap-2 text-zinc-400"><FolderIcon size={14}/> Total Folders in File</span>
                <span className="font-bold text-white">{analysis.folders.length}</span>
            </div>
            <div className="pt-4 border-t border-white/5">
                <div className="flex justify-between items-center text-sm text-emerald-400">
                    <span className="font-bold">New Bookmarks to Add</span>
                    <span className="font-bold">{analysis.newBookmarkCount}</span>
                </div>
                 <p className="text-xs text-zinc-500 mt-1">These bookmarks don't exist in your vault and will be added.</p>
            </div>
        </div>
        
        <div className={`p-4 rounded-xl border transition-all cursor-pointer ${isOverwrite ? 'bg-red-500/10 border-red-500/20' : 'bg-white/5 border-white/10'}`} onClick={() => setIsOverwrite(!isOverwrite)}>
            <label className="flex items-start gap-3">
                {isOverwrite ? <CheckSquare size={18} className="text-red-300 shrink-0 mt-0.5"/> : <Square size={18} className="text-zinc-500 shrink-0 mt-0.5"/>}
                <div className="text-left">
                    <span className={`font-bold text-sm ${isOverwrite ? 'text-red-300' : 'text-white'}`}>Replace entire vault</span>
                    <p className={`text-xs ${isOverwrite ? 'text-red-400/70' : 'text-zinc-500'}`}>
                        Warning: This will permanently delete all existing bookmarks and folders in your vault before importing.
                    </p>
                </div>
            </label>
        </div>

        <div className="mt-8 flex flex-col gap-3">
            <button
                onClick={handleConfirm}
                disabled={Boolean(analysis.error)}
                className="w-full py-4 bg-white text-black font-black rounded-2xl text-[10px] uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            >
                {isOverwrite ? 'Overwrite and Import' : `Merge ${analysis.newBookmarkCount} New Bookmarks`}
            </button>
            <button 
                onClick={onClose}
                className="w-full py-3 text-zinc-500 font-bold rounded-2xl text-xs uppercase tracking-widest hover:text-white transition-colors"
            >
                Cancel
            </button>
        </div>
      </div>
    </div>
  );
};

export default ImportModal;
