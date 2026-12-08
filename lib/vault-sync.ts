import type { Bookmark, Folder } from '../types';

export interface VaultData {
  bookmarks: Bookmark[];
  folders: Folder[];
}

export const emptyVault = (): VaultData => ({ bookmarks: [], folders: [] });

function mergeList<T extends { id: string }>(base: T[], local: T[], remote: T[]): T[] {
  const baseById = new Map(base.map(item => [item.id, item]));
  const localIds = new Set(local.map(item => item.id));
  const remoteIds = new Set(remote.map(item => item.id));
  const merged = new Map<string, T>();

  for (const item of remote) {
    // Deleted here since the last sync: keep it deleted.
    if (baseById.has(item.id) && !localIds.has(item.id)) continue;
    merged.set(item.id, item);
  }

  for (const item of local) {
    const before = baseById.get(item.id);
    const deletedRemotely = before !== undefined && !remoteIds.has(item.id);
    const changedHere = before === undefined || JSON.stringify(before) !== JSON.stringify(item);
    // Deleted elsewhere and untouched here: honour the deletion.
    if (deletedRemotely && !changedHere) continue;
    // Changed here, or new: this device wins.
    if (changedHere || !merged.has(item.id)) merged.set(item.id, item);
  }

  return [...merged.values()];
}

/**
 * Three-way merge used when the server rejects a write because another device
 * saved first (HTTP 409).
 *
 * `base` is the vault as last synced by this device, `local` is what this
 * device holds now and `remote` is the newer server copy. Additions from both
 * sides are kept, deletions from either side are honoured unless the other
 * side edited the item, and when both sides edited the same item this device
 * wins.
 */
export function mergeVaults(base: VaultData, local: VaultData, remote: VaultData): VaultData {
  const folders = mergeList(base.folders, local.folders, remote.folders);
  const folderIds = new Set(folders.map(f => f.id));
  const bookmarks = mergeList(base.bookmarks, local.bookmarks, remote.bookmarks).map(b =>
    // A bookmark added on one side into a folder deleted on the other would
    // otherwise become invisible.
    b.folderId === 'root' || folderIds.has(b.folderId) ? b : { ...b, folderId: 'root' }
  );
  return {
    bookmarks,
    folders: folders.map(f => (f.parentId && !folderIds.has(f.parentId) ? { ...f, parentId: null } : f))
  };
}

/**
 * Adds an imported tree (browser bookmarks, an HTML file) to a vault without
 * duplicating it: a folder with the same name under the same parent is reused,
 * and a URL already in the vault is skipped. Importing twice changes nothing.
 */
export function mergeImport(current: VaultData, imported: VaultData): VaultData {
  const key = (parentId: string | null, name: string) => `${parentId ?? ''}\u0000${name.trim().toLowerCase()}`;
  const existing = new Map(current.folders.map(f => [key(f.parentId, f.name), f.id]));
  const idMap = new Map<string, string>();
  const folders = [...current.folders];

  // Imported folders are listed parent-first, so a parent is always mapped before its children.
  for (const folder of imported.folders) {
    const parentId = folder.parentId ? idMap.get(folder.parentId) ?? null : null;
    const match = existing.get(key(parentId, folder.name));
    if (match) {
      idMap.set(folder.id, match);
    } else {
      idMap.set(folder.id, folder.id);
      existing.set(key(parentId, folder.name), folder.id);
      folders.push({ ...folder, parentId });
    }
  }

  const urls = new Set(current.bookmarks.map(b => b.url));
  const bookmarks = [...current.bookmarks];
  for (const bookmark of imported.bookmarks) {
    if (urls.has(bookmark.url)) continue;
    urls.add(bookmark.url);
    bookmarks.push({ ...bookmark, folderId: bookmark.folderId === 'root' ? 'root' : idMap.get(bookmark.folderId) ?? 'root' });
  }

  return { bookmarks, folders };
}
