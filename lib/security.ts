/**
 * ZenMark security module: vault cryptography plus bookmark parsing/export.
 *
 * Key model (payload v3)
 * ----------------------
 * Every vault has a random 256-bit vault key. It never leaves the client
 * unencrypted. Two wrapped copies are stored next to the vault:
 *
 *   - `pass`: wrapped with a key derived from the vault passphrase
 *             (PBKDF2-SHA256, 600k iterations, random salt);
 *   - `rec`:  wrapped with a key derived from the recovery key
 *             (160 random bits shown to the user once, HKDF-SHA256).
 *
 * Signing in (magic link) and unlocking (passphrase) are separate: the server
 * authenticates the email but never sees the passphrase, the recovery key or
 * the vault key. Changing the passphrase re-wraps the vault key; the bookmarks
 * are not re-encrypted. Losing both the passphrase and the recovery key loses
 * the vault, by design.
 *
 * The vault itself is gzip-compressed JSON encrypted with AES-256-GCM.
 */

const ALGO = 'AES-GCM';
const KEYS_VERSION = 3;
const PBKDF2_ITERATIONS = 600000;
/** Refuse stored parameters weaker than this: a tampered server copy must not downgrade the KDF. */
const MIN_ITERATIONS = 600000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const VAULT_KEY_BYTES = 32;
const RECOVERY_BYTES = 20;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Upper bounds for untrusted import files, to keep parsing bounded. */
const MAX_IMPORT_BYTES = 20 * 1024 * 1024;
const MAX_IMPORT_ITEMS = 50000;
const MAX_IMPORT_DEPTH = 32;

export class DecryptionError extends Error {
  constructor(message = 'Unable to decrypt vault') {
    super(message);
    this.name = 'DecryptionError';
  }
}

/** Stored next to the vault. Holds only wrapped (encrypted) copies of the vault key. */
export interface VaultKeys {
  v: 3;
  kdf: 'PBKDF2-SHA256';
  it: number;
  salt: string;
  pass: { iv: string; key: string };
  rec: { iv: string; key: string };
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const asBuf = (bytes: Uint8Array) => bytes as unknown as BufferSource;

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
};

export const base64ToBytes = (base64: string): Uint8Array => {
  if (typeof base64 !== 'string' || !base64) throw new DecryptionError('Invalid base64 data');
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    throw new DecryptionError('Invalid base64 data');
  }
};

const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

const aesKey = (raw: Uint8Array) =>
  crypto.subtle.importKey('raw', asBuf(raw), ALGO, false, ['encrypt', 'decrypt']);

async function seal(key: CryptoKey, plain: Uint8Array) {
  const iv = random(IV_BYTES);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: ALGO, iv: asBuf(iv) }, key, asBuf(plain)));
  return { iv: bytesToBase64(iv), data: bytesToBase64(data) };
}

async function open(key: CryptoKey, iv: string, data: string, what: string): Promise<Uint8Array> {
  try {
    const plain = await crypto.subtle.decrypt(
      { name: ALGO, iv: asBuf(base64ToBytes(iv)) },
      key,
      asBuf(base64ToBytes(data))
    );
    return new Uint8Array(plain);
  } catch (err) {
    if (err instanceof DecryptionError) throw err;
    // AES-GCM tag mismatch: wrong secret or tampered data.
    throw new DecryptionError(what);
  }
}

async function passphraseKey(passphrase: string, salt: Uint8Array, iterations: number) {
  if (!Number.isInteger(iterations) || iterations < MIN_ITERATIONS) {
    throw new DecryptionError('Refusing to derive a key with weakened KDF parameters');
  }
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: asBuf(salt), iterations, hash: 'SHA-256' },
    base,
    { name: ALGO, length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function recoveryKeyKey(recovery: Uint8Array, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', asBuf(recovery), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: asBuf(salt), info: asBuf(enc.encode('zenmark-recovery-v3')) },
    base,
    { name: ALGO, length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/** Recovery key as shown to the user: 32 base32 characters in groups of four. */
export function formatRecoveryKey(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out.match(/.{1,4}/g)!.join('-');
}

/** Accepts the recovery key with or without dashes, spaces or lowercase. */
export function parseRecoveryKey(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  if (clean.length !== Math.ceil((RECOVERY_BYTES * 8) / 5)) {
    throw new DecryptionError('That recovery key is not the right length');
  }
  const out: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of clean) {
    value = (value << 5) | BASE32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out.slice(0, RECOVERY_BYTES));
}

/**
 * Creates a new vault key and its two wrapped copies.
 * Returns the raw vault key (keep in memory only) and the recovery key (show once).
 */
export async function createVaultKeys(passphrase: string) {
  const vaultKey = random(VAULT_KEY_BYTES);
  const recovery = random(RECOVERY_BYTES);
  const salt = random(SALT_BYTES);

  const pass = await seal(await passphraseKey(passphrase, salt, PBKDF2_ITERATIONS), vaultKey);
  const rec = await seal(await recoveryKeyKey(recovery, salt), vaultKey);

  const keys: VaultKeys = {
    v: KEYS_VERSION,
    kdf: 'PBKDF2-SHA256',
    it: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    pass: { iv: pass.iv, key: pass.data },
    rec: { iv: rec.iv, key: rec.data }
  };
  return { keys, vaultKey, recoveryKey: formatRecoveryKey(recovery) };
}

function parseKeys(stored: string | VaultKeys): VaultKeys {
  let keys: VaultKeys;
  try {
    keys = typeof stored === 'string' ? JSON.parse(stored) : stored;
  } catch {
    throw new DecryptionError('Vault keys are not valid JSON');
  }
  if (!keys || keys.v !== KEYS_VERSION || !keys.pass || !keys.rec || !keys.salt) {
    throw new DecryptionError('Vault keys are malformed');
  }
  return keys;
}

const checkVaultKey = (key: Uint8Array) => {
  if (key.byteLength !== VAULT_KEY_BYTES) throw new DecryptionError('Vault key has the wrong size');
  return key;
};

export async function unlockWithPassphrase(stored: string | VaultKeys, passphrase: string) {
  const keys = parseKeys(stored);
  const kek = await passphraseKey(passphrase, base64ToBytes(keys.salt), keys.it);
  return checkVaultKey(await open(kek, keys.pass.iv, keys.pass.key, 'Wrong passphrase'));
}

export async function unlockWithRecoveryKey(stored: string | VaultKeys, recoveryKey: string) {
  const keys = parseKeys(stored);
  const kek = await recoveryKeyKey(parseRecoveryKey(recoveryKey), base64ToBytes(keys.salt));
  return checkVaultKey(await open(kek, keys.rec.iv, keys.rec.key, 'Wrong recovery key'));
}

/** Re-wraps the vault key under a new passphrase. The recovery copy is kept as is. */
export async function changePassphrase(stored: string | VaultKeys, vaultKey: Uint8Array, newPassphrase: string) {
  const keys = parseKeys(stored);
  const salt = base64ToBytes(keys.salt);
  const pass = await seal(await passphraseKey(newPassphrase, salt, keys.it), checkVaultKey(vaultKey));
  return { ...keys, pass: { iv: pass.iv, key: pass.data } } satisfies VaultKeys;
}

async function gzip(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([asBuf(bytes) as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([asBuf(bytes) as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Encrypts the vault contents with the vault key. Fresh IV on every write. */
export async function encryptVault(data: unknown, vaultKey: Uint8Array): Promise<string> {
  const sealed = await seal(await aesKey(checkVaultKey(vaultKey)), await gzip(enc.encode(JSON.stringify(data))));
  return JSON.stringify({ v: KEYS_VERSION, z: 'gzip', iv: sealed.iv, data: sealed.data });
}

/**
 * Decrypts the vault. Throws `DecryptionError` on any failure and never
 * returns a placeholder: callers use the result to decide whether the vault is
 * loaded, and a silent empty result would let a failure overwrite the stored
 * vault with nothing.
 */
export async function decryptVault(blob: string, vaultKey: Uint8Array): Promise<any> {
  let payload: any;
  try {
    payload = JSON.parse(blob);
  } catch {
    throw new DecryptionError('Vault payload is not valid JSON');
  }
  if (!payload || payload.v !== KEYS_VERSION || typeof payload.data !== 'string') {
    throw new DecryptionError('Vault payload is malformed');
  }
  const plain = await open(await aesKey(checkVaultKey(vaultKey)), payload.iv, payload.data, 'Vault data is corrupted');
  try {
    return JSON.parse(dec.decode(payload.z === 'gzip' ? await gunzip(plain) : plain));
  } catch {
    throw new DecryptionError('Decrypted vault is not valid JSON');
  }
}

/**
 * Escapes a value for safe interpolation into generated HTML.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Normalises free-text fields: drops angle brackets and control characters and
 * caps the length. This is a storage-hygiene measure only — output escaping is
 * what actually prevents injection.
 */
export function sanitizeString(str: string): string {
  if (!str) return '';
  return str
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .substring(0, 255);
}

/**
 * Validates URLs to prevent XSS and malicious protocols.
 * Anything that is not http(s) or mailto is rejected outright.
 */
export function sanitizeUrl(url: string): string {
  if (!url || typeof url !== 'string') return '';
  const cleanUrl = url.trim();
  if (!cleanUrl) return '';

  // A bare "example.com" has no scheme; anything else keeps the scheme it
  // declared so it can be checked against the allowlist below.
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(cleanUrl);

  try {
    const parsed = new URL(hasScheme ? cleanUrl : `https://${cleanUrl}`);
    if (['http:', 'https:', 'mailto:'].includes(parsed.protocol)) {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Parses Netscape HTML bookmark format (Chrome/Firefox/Safari export).
 *
 * The input is an untrusted user-supplied file. DOMParser with 'text/html'
 * never executes scripts, and the traversal is bounded in both depth and item
 * count so a hostile file cannot hang the tab.
 */
export function parseNetscapeHTML(htmlString: string) {
  if (typeof htmlString !== 'string') {
    throw new Error('Import file could not be read');
  }
  if (htmlString.length > MAX_IMPORT_BYTES) {
    throw new Error('Import file is too large (limit 20 MB)');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlString, 'text/html');

  const bookmarks: any[] = [];
  const folders: any[] = [];

  const atCapacity = () => bookmarks.length + folders.length >= MAX_IMPORT_ITEMS;

  const parseAddDate = (raw: string | null): number => {
    const seconds = Number.parseInt(raw || '', 10);
    if (!Number.isFinite(seconds) || seconds <= 0) return Date.now();
    return seconds * 1000;
  };

  function walk(node: Node, parentId: string | null = 'root', depth = 0) {
    if (depth > MAX_IMPORT_DEPTH || atCapacity()) return;

    const children = node.childNodes;
    for (let i = 0; i < children.length; i++) {
      if (atCapacity()) return;
      const child = children[i] as HTMLElement;

      if (child.nodeName === 'DT') {
        const firstChild = Array.from(child.childNodes).find(
          n => n.nodeName === 'A' || n.nodeName === 'H3'
        ) as HTMLElement | undefined;

        if (firstChild) {
          if (firstChild.nodeName === 'A') {
            bookmarks.push({
              id: crypto.randomUUID(),
              title: sanitizeString(firstChild.textContent || 'Untitled'),
              url: sanitizeUrl(firstChild.getAttribute('href') || ''),
              folderId: parentId || 'root',
              createdAt: parseAddDate(firstChild.getAttribute('add_date'))
            });
          } else if (firstChild.nodeName === 'H3') {
            const newFolderId = crypto.randomUUID();

            folders.push({
              id: newFolderId,
              name: sanitizeString(firstChild.textContent || 'Untitled Collection'),
              parentId: parentId === 'root' ? null : parentId,
              createdAt: parseAddDate(firstChild.getAttribute('add_date'))
            });

            const nextDL = Array.from(child.childNodes).find(n => n.nodeName === 'DL');
            if (nextDL) {
              walk(nextDL, newFolderId, depth + 1);
            }
          }
        }
      } else if (child.nodeName === 'DL') {
        walk(child, parentId, depth + 1);
      }
    }
  }

  const rootDL = doc.querySelector('dl');
  if (rootDL) {
    walk(rootDL);
  } else {
    const allLinks = doc.querySelectorAll('a');
    allLinks.forEach(link => {
      if (atCapacity()) return;
      bookmarks.push({
        id: crypto.randomUUID(),
        title: sanitizeString(link.textContent || 'Untitled'),
        url: sanitizeUrl(link.getAttribute('href') || ''),
        folderId: 'root',
        createdAt: Date.now()
      });
    });
  }

  return {
    bookmarks: bookmarks.filter(b => b.url),
    folders
  };
}

/**
 * Generates a Netscape HTML string from bookmarks and folders.
 * Every interpolated value is escaped: bookmark titles and URLs are
 * user-controlled and end up in a file the browser will happily render.
 */
export function generateNetscapeHTML(bookmarks: any[], folders: any[]): string {
  let html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file.
     It will be read and overwritten.
     DO NOT EDIT! -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
`;

  const addDate = (value: unknown): number => {
    const ms = Number(value);
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
  };

  function getFolderContent(folderId: string | null, indent: number, depth = 0): string {
    if (depth > MAX_IMPORT_DEPTH) return '';

    let content = '';
    const prefix = '    '.repeat(indent);

    // Process subfolders
    const subfolders = folders.filter(
      f => f.parentId === folderId || (folderId === null && !f.parentId)
    );
    subfolders.forEach(f => {
      content += `${prefix}<DT><H3 ADD_DATE="${addDate(f.createdAt)}">${escapeHtml(f.name)}</H3>\n`;
      content += `${prefix}<DL><p>\n`;
      content += getFolderContent(f.id, indent + 1, depth + 1);
      content += `${prefix}</DL><p>\n`;
    });

    // Process bookmarks in this folder
    const currentBookmarks = bookmarks.filter(b => b.folderId === (folderId || 'root'));
    currentBookmarks.forEach(b => {
      const href = sanitizeUrl(b.url);
      if (!href) return;
      content += `${prefix}<DT><A HREF="${escapeHtml(href)}" ADD_DATE="${addDate(b.createdAt)}">${escapeHtml(b.title)}</A>\n`;
    });

    return content;
  }

  html += getFolderContent(null, 1);
  html += '</DL><p>\n';

  return html;
}
