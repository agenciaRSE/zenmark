import { mergeVaults, type VaultData } from './vault-sync';

export type SaveStatus = 'saved' | 'saving' | 'unsaved';

function same(a: VaultData, b: VaultData) {
  return (a.bookmarks === b.bookmarks && a.folders === b.folders) || JSON.stringify(a) === JSON.stringify(b);
}

/**
 * A single writer for an unlocked vault. React can debounce writes while
 * editing, and await the same flush immediately before lock or sign-out.
 */
export function createVaultSaves(
  initial: VaultData,
  save: (snapshot: VaultData) => Promise<VaultData>,
  onStatus: (status: SaveStatus) => void,
  onMerged: (data: VaultData) => void,
  onError: (message: string) => void
) {
  let stored = initial;
  let base = initial;
  let pending: VaultData | null = null;
  let running: Promise<VaultData | null> | null = null;

  function stage(data: VaultData) {
    // An undo while a request is in flight must survive that earlier write.
    pending = !running && same(data, stored) ? null : data;
    onStatus(pending ? 'saving' : 'saved');
  }

  async function drain(): Promise<VaultData | null> {
    onStatus('saving');
    while (pending) {
      const draft: VaultData = pending;
      pending = null;
      try {
        // If a conflict added remote changes during a write, rebase newer
        // edits from the still-visible UI on the merged server copy.
        stored = await save(same(base, stored) ? draft : mergeVaults(base, draft, stored));
        base = draft;
      } catch (error) {
        pending ??= draft;
        onStatus('unsaved');
        onError(error instanceof Error ? error.message : 'Could not save your edits.');
        return null;
      }
    }
    if (!same(base, stored)) onMerged(stored);
    base = stored;
    onStatus('saved');
    return stored;
  }

  function flush() {
    if (running) return running;
    if (!pending) return Promise.resolve(stored);
    running = drain().finally(() => { running = null; });
    return running;
  }

  return { stage, flush, hasChanges: () => Boolean(pending || running) };
}
