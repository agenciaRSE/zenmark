import { createApi } from '../../../lib/api';
import { sanitizeString, sanitizeUrl } from '../../../lib/security';
import { VaultSession, type VaultSessionState } from '../../../lib/vault-session';
import { mergeImport, type VaultData } from '../../../lib/vault-sync';
import type { Bookmark, Folder } from '../../../types';

/**
 * ZenMark extension service worker.
 *
 * Two secrets, two storage areas:
 *   - The API session token (proves the email) lives in chrome.storage.local,
 *     like a browser cookie. It cannot decrypt anything.
 *   - The raw vault key and the decrypted vault live in chrome.storage.session
 *     only: in memory, wiped when the browser closes, unreadable from content
 *     scripts. The vault passphrase is used once to unwrap the key and is
 *     never stored.
 *
 * After a browser restart the account is still signed in but the vault is
 * locked: the user types the passphrase again.
 */

const TOKEN_KEY = 'zm_token';
const SESSION_KEY = 'zm_unlocked';
const IMPORTED_FLAG_KEY = 'hasImportedFlag';
const API_ORIGIN: string = (import.meta as any).env?.VITE_API_ORIGIN || 'https://zenmark.one';

const api = createApi({
  base: API_ORIGIN,
  getToken: async () => {
    const stored = await chrome.storage.local.get(TOKEN_KEY);
    return typeof stored[TOKEN_KEY] === 'string' ? stored[TOKEN_KEY] : null;
  }
});

interface UnlockedState {
  email: string;
  vault: VaultSessionState;
}

async function readState(): Promise<UnlockedState | null> {
  const stored = await chrome.storage.session.get(SESSION_KEY);
  const state = stored[SESSION_KEY] as UnlockedState | undefined;
  return state?.vault?.vaultKey ? state : null;
}

async function requireUnlocked() {
  const state = await readState();
  if (!state) throw new Error('Vault is locked. Unlock it with your passphrase.');
  return { email: state.email, session: VaultSession.fromState(api, state.vault) };
}

/** Saves through the session (merging with other devices) and keeps the in-memory copy current. */
async function store(email: string, session: VaultSession, data: VaultData): Promise<VaultData> {
  const stored = await session.save(data);
  await chrome.storage.session.set({ [SESSION_KEY]: { email, vault: session.toState() } });
  return stored;
}

const currentVault = (session: VaultSession): VaultData => session.toState().base;

/** Normalises anything that came from the browser's own bookmark store. */
function toBookmark(raw: { title?: string; url?: string; dateAdded?: number }, folderId: string): Bookmark | null {
  const url = sanitizeUrl(raw.url || '');
  if (!url) return null;
  return {
    id: crypto.randomUUID(),
    title: sanitizeString(raw.title || 'Untitled'),
    url,
    folderId,
    createdAt: raw.dateAdded || Date.now()
  };
}

function convertNodes(nodes: chrome.bookmarks.BookmarkTreeNode[], parentId: string | null = null): VaultData {
  const bookmarks: Bookmark[] = [];
  const folders: Folder[] = [];
  for (const node of nodes) {
    if (node.url) {
      const bookmark = toBookmark(node, parentId || 'root');
      if (bookmark) bookmarks.push(bookmark);
    } else if (node.children) {
      const id = crypto.randomUUID();
      folders.push({ id, name: sanitizeString(node.title || 'Imported folder'), parentId, createdAt: node.dateAdded || Date.now() });
      const sub = convertNodes(node.children, id);
      bookmarks.push(...sub.bookmarks);
      folders.push(...sub.folders);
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

  // Locked vault: nothing to encrypt with, so skip until the user unlocks.
  const state = await readState();
  if (!state) return;

  try {
    const session = VaultSession.fromState(api, state.vault);
    const current = currentVault(session);
    const merged = mergeImport(current, await collectBrowserBookmarks());
    if (merged.bookmarks.length === current.bookmarks.length && merged.folders.length === current.folders.length) return;
    await store(state.email, session, merged);
  } catch (error) {
    console.error('Automatic sync failed:', error);
  }
});

// --- Messaging ---------------------------------------------------------------

type Message =
  | { type: 'GET_SESSION' }
  | { type: 'START_SIGNIN'; payload: { email: string } }
  | { type: 'VERIFY_CODE'; payload: { email: string; code: string } }
  | { type: 'UNLOCK'; payload: { passphrase: string } }
  | { type: 'LOCK' }
  | { type: 'LOGOUT' }
  | { type: 'IMPORT_BROWSER_BOOKMARKS'; payload: { overwrite: boolean } }
  | { type: 'SAVE_BOOKMARK'; payload: { title: string; url: string; folderId: string } };

async function handleMessage(message: Message): Promise<unknown> {
  switch (message.type) {
    case 'GET_SESSION': {
      const state = await readState();
      if (state) {
        return { email: state.email, unlocked: true, vault: state.vault.base, hasImportedOnce: await hasImported() };
      }
      const me = (await chrome.storage.local.get(TOKEN_KEY))[TOKEN_KEY] ? await api.me().catch(() => null) : null;
      return { email: me?.email ?? null, unlocked: false, vault: null, hasImportedOnce: await hasImported() };
    }

    case 'START_SIGNIN':
      await api.startSignIn(message.payload.email);
      return { success: true };

    case 'VERIFY_CODE': {
      const res = await api.verifyCode(message.payload.email, message.payload.code, 'extension');
      if (!res.token) throw new Error('Sign-in did not return a session.');
      await chrome.storage.local.set({ [TOKEN_KEY]: res.token });
      return { success: true, email: res.email };
    }

    case 'UNLOCK': {
      const me = await api.me();
      if (!me) throw new Error('Signed out. Sign in again.');
      // Throws DecryptionError on a wrong passphrase; nothing is stored then.
      const { session, data } = await VaultSession.unlock(api, { passphrase: message.payload.passphrase });
      await chrome.storage.session.set({ [SESSION_KEY]: { email: me.email, vault: session.toState() } });
      return { success: true, email: me.email, vault: data, hasImportedOnce: await hasImported() };
    }

    case 'LOCK':
      await chrome.storage.session.remove(SESSION_KEY);
      return { success: true };

    case 'LOGOUT':
      await api.logout().catch(() => undefined);
      await chrome.storage.session.remove(SESSION_KEY);
      await chrome.storage.local.remove([TOKEN_KEY, IMPORTED_FLAG_KEY]);
      return { success: true };

    case 'IMPORT_BROWSER_BOOKMARKS': {
      const { email, session } = await requireUnlocked();
      const imported = await collectBrowserBookmarks();
      const next = message.payload.overwrite ? imported : mergeImport(currentVault(session), imported);
      const vault = await store(email, session, next);
      await chrome.storage.local.set({ [IMPORTED_FLAG_KEY]: true });
      return { success: true, vault };
    }

    case 'SAVE_BOOKMARK': {
      const { email, session } = await requireUnlocked();
      const bookmark = toBookmark(message.payload, message.payload.folderId || 'root');
      if (!bookmark) throw new Error('That page has no address ZenMark can store.');
      const current = currentVault(session);
      const vault = await store(email, session, { ...current, bookmarks: [...current.bookmarks, bookmark] });
      return { success: true, vault };
    }

    default:
      throw new Error('Unknown message type');
  }
}

async function hasImported(): Promise<boolean> {
  return Boolean((await chrome.storage.local.get(IMPORTED_FLAG_KEY))[IMPORTED_FLAG_KEY]);
}

chrome.runtime.onMessage.addListener((message: Message, sender, sendResponse) => {
  // Only the extension's own pages may drive the vault: the popup, and the
  // options page (which opens in a tab). `externally_connectable` is not
  // declared, so web pages cannot reach this listener at all; the check also
  // rejects anything else arriving from a tab, such as a content script.
  const ownPage = !sender.tab || (sender.url ?? '').startsWith(chrome.runtime.getURL(''));
  if (sender.id !== chrome.runtime.id || !ownPage) {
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
