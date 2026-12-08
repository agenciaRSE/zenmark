import { CloudAPI } from '../lib/api';
import { encryptData, decryptData, sanitizeString, sanitizeUrl } from '../../../lib/security';
import type { Bookmark, Folder, User } from '../../../types';

/**
 * ZenMark extension service worker.
 *
 * Security model
 * --------------
 * The master passphrase and the decrypted vault live in `chrome.storage.session`
 * only. That area is in-memory, is wiped when the browser closes, and is
 * unreadable from content scripts. The previous version wrote both to
 * `chrome.storage.local`, which persists to disk in cleartext — anyone with
 * access to the browser profile could read every bookmark and the passphrase
 * that decrypts the cloud vault, which defeats the point of encrypting it.
 *
 * The trade-off is deliberate: after a browser restart the vault is locked and
 * the user signs in again.
 */

interface VaultData {
  bookmarks: Bookmark[];
  folders: Folder[];
}

interface UnlockedState {
  user: User;
  passphrase: string;
  vault: VaultData;
}

const emptyVault = (): VaultData => ({ bookmarks: [], folders: [] });

const SESSION_KEY = 'zenmark_unlocked';
const IMPORTED_FLAG_KEY = 'hasImportedFlag';

/** Reads the unlocked state. Returns null when the vault is locked. */
async function readState(): Promise<UnlockedState | null> {
  const stored = await chrome.storage.session.get(SESSION_KEY);
  const state = stored[SESSION_KEY] as UnlockedState | undefined;
  if (!state?.passphrase || !state?.user) return null;
  return { ...state, vault: state.vault ?? emptyVault() };
}

async function writeState(state: UnlockedState): Promise<void> {
  await chrome.storage.session.set({ [SESSION_KEY]: state });
}

async function clearState(): Promise<void> {
  await chrome.storage.session.remove(SESSION_KEY);
}

async function hasImported(): Promise<boolean> {
  const stored = await chrome.storage.local.get(IMPORTED_FLAG_KEY);
  return Boolean(stored[IMPORTED_FLAG_KEY]);
}

async function syncVaultToCloud(state: UnlockedState): Promise<void> {
  const encrypted = await encryptData(state.vault, state.passphrase);
  await CloudAPI.saveVault(encrypted);
}

/** Normalises anything that came from the browser's own bookmark store. */
function toBookmark(raw: { title?: string; url?: string; dateAdded?: number }, folderId: string) {
  const url = sanitizeUrl(raw.url || '');
  if (!url) return null;
  return {
    id: crypto.randomUUID(),
    title: sanitizeString(raw.title || 'Untitled'),
    url,
    folderId,
    createdAt: raw.dateAdded || Date.now()
  } as Bookmark;
}

function convertNodes(
  nodes: chrome.bookmarks.BookmarkTreeNode[],
  parentId: string | null = null
): VaultData {
  let bookmarks: Bookmark[] = [];
  let folders: Folder[] = [];

  for (const node of nodes) {
    if (node.url) {
      const bookmark = toBookmark(node, parentId || 'root');
      if (bookmark) bookmarks.push(bookmark);
    } else if (node.children) {
      const newFolderId = crypto.randomUUID();
      folders.push({
        id: newFolderId,
        name: sanitizeString(node.title || 'Imported Folder'),
        parentId,
        createdAt: node.dateAdded || Date.now()
      });
      const sub = convertNodes(node.children, newFolderId);
      bookmarks = bookmarks.concat(sub.bookmarks);
      folders = folders.concat(sub.folders);
    }
  }

  return { bookmarks, folders };
}

async function collectBrowserBookmarks(): Promise<VaultData> {
  const tree = await chrome.bookmarks.getTree();
  return convertNodes(tree[0]?.children ?? []);
}

// --- Periodic sync -----------------------------------------------------------

chrome.alarms.onAlarm.addListener(async alarm => {
  if (alarm.name !== 'auto-sync') return;

  const { syncEnabled } = await chrome.storage.sync.get('syncEnabled');
  if (!syncEnabled) return;

  // Locked vault: nothing to encrypt with, so skip silently until the user
  // unlocks again. Never fall back to writing an unencrypted or empty vault.
  const state = await readState();
  if (!state) return;

  try {
    const { bookmarks: browserBookmarks } = await collectBrowserBookmarks();
    const knownUrls = new Set(state.vault.bookmarks.map(b => b.url));
    const additions = browserBookmarks.filter(b => !knownUrls.has(b.url));

    if (additions.length === 0) return;

    state.vault.bookmarks.push(...additions);
    await syncVaultToCloud(state);
    await writeState(state);
  } catch (error) {
    console.error('Automatic sync failed:', error);
  }
});

// --- Messaging ---------------------------------------------------------------

type Message =
  | { type: 'GET_SESSION' }
  | { type: 'LOGIN'; payload: { email: string; password: string } }
  | { type: 'REGISTER'; payload: { email: string; password: string } }
  | { type: 'LOGOUT' }
  | { type: 'IMPORT_CHROME_BOOKMARKS'; payload: { overwrite: boolean } }
  | { type: 'SAVE_BOOKMARK'; payload: { title: string; url: string; folderId: string } };

async function handleMessage(message: Message): Promise<unknown> {
  switch (message.type) {
    case 'GET_SESSION': {
      const state = await readState();
      return {
        user: state?.user ?? null,
        vault: state?.vault ?? emptyVault(),
        hasImportedOnce: await hasImported()
      };
    }

    case 'LOGIN': {
      const user = await CloudAPI.login(message.payload.email, message.payload.password);
      const state: UnlockedState = {
        user,
        passphrase: message.payload.password,
        vault: emptyVault()
      };

      const encrypted = await CloudAPI.fetchVault();
      if (encrypted) {
        // decryptData throws on failure; letting it propagate keeps us from
        // treating an undecryptable vault as an empty one and overwriting it.
        const decrypted = await decryptData(encrypted, state.passphrase, user.email);
        state.vault = {
          bookmarks: decrypted?.bookmarks ?? [],
          folders: decrypted?.folders ?? []
        };
      }

      await writeState(state);
      return { success: true, user, vault: state.vault, hasImportedOnce: await hasImported() };
    }

    case 'REGISTER': {
      await CloudAPI.register(
        message.payload.email,
        message.payload.email.split('@')[0],
        message.payload.password
      );
      return { success: true, message: 'Registration successful. Please log in.' };
    }

    case 'LOGOUT': {
      await clearState();
      await CloudAPI.signOut();
      await chrome.storage.local.remove(IMPORTED_FLAG_KEY);
      return { success: true };
    }

    case 'IMPORT_CHROME_BOOKMARKS': {
      const state = await readState();
      if (!state) throw new Error('Vault is locked. Sign in again.');

      const imported = await collectBrowserBookmarks();
      if (message.payload.overwrite) {
        state.vault = imported;
      } else {
        state.vault.bookmarks.push(...imported.bookmarks);
        state.vault.folders.push(...imported.folders);
      }

      await syncVaultToCloud(state);
      await writeState(state);
      await chrome.storage.local.set({ [IMPORTED_FLAG_KEY]: true });
      return { success: true, vault: state.vault };
    }

    case 'SAVE_BOOKMARK': {
      const state = await readState();
      if (!state) throw new Error('Vault is locked. Sign in again.');

      const bookmark = toBookmark(message.payload, message.payload.folderId || 'root');
      if (!bookmark) throw new Error('That page has no address ZenMark can store.');

      state.vault.bookmarks.push(bookmark);
      await syncVaultToCloud(state);
      await writeState(state);
      return { success: true, vault: state.vault };
    }

    default:
      throw new Error('Unknown message type');
  }
}

chrome.runtime.onMessage.addListener((message: Message, sender, sendResponse) => {
  // Only the extension's own pages may drive the vault. `externally_connectable`
  // is not declared, so web pages cannot reach this listener at all; the check
  // additionally rejects anything arriving from a tab.
  if (sender.id !== chrome.runtime.id || sender.tab) {
    sendResponse({ error: 'Rejected: untrusted sender' });
    return false;
  }

  handleMessage(message)
    .then(sendResponse)
    .catch((error: unknown) => {
      const detail = error instanceof Error ? error.message : 'Unexpected error';
      console.error('Background handler failed:', error);
      sendResponse({ error: detail });
    });

  return true; // response is sent asynchronously
});
