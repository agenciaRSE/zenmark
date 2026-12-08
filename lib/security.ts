/**
 * ZenMark Security & Utility Module v3.0
 * Implements Zero-Knowledge encryption and Bookmark parsing/generation utilities.
 */

const ALGO = 'AES-GCM';

/**
 * Legacy parameters (payload v1): fixed 100k iterations and the account email
 * used directly as the KDF salt. Kept only so existing vaults stay readable.
 */
const LEGACY_ITERATIONS = 100000;

/**
 * Current parameters (payload v2): OWASP-recommended iteration count for
 * PBKDF2-SHA256 plus a per-vault random salt.
 */
const CURRENT_VERSION = 2;
const CURRENT_ITERATIONS = 600000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

/** Refuse to derive a key with parameters weaker than the original release. */
const MIN_ACCEPTED_ITERATIONS = LEGACY_ITERATIONS;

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

// Helper: Convert string to buffer
const strToBuf = (str: string) => new TextEncoder().encode(str);

/**
 * Convert buffer to base64 safely without stack overflow
 */
const bufToBase64 = (buf: ArrayBuffer | Uint8Array): string => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

/**
 * Convert base64 to buffer safely
 */
const base64ToBuf = (base64: string): Uint8Array => {
  if (typeof base64 !== 'string' || !base64) {
    throw new DecryptionError('Invalid base64 data structure');
  }
  try {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    throw new DecryptionError('Invalid base64 data structure');
  }
};

/**
 * Derives a cryptographic key from a password and a raw binary salt.
 */
async function deriveKey(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  if (!Number.isInteger(iterations) || iterations < MIN_ACCEPTED_ITERATIONS) {
    throw new DecryptionError('Refusing to derive a key with weakened KDF parameters');
  }

  const baseKey = await crypto.subtle.importKey(
    'raw',
    strToBuf(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations,
      hash: 'SHA-256'
    },
    baseKey,
    { name: ALGO, length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/** The salt used by payload v1: the normalised email, as raw UTF-8 bytes. */
const legacySalt = (email: string) => strToBuf(email.toLowerCase().trim());

/**
 * Encrypts data object using AES-GCM with a random per-write salt and IV.
 * Always writes the current payload version, so re-saving an old vault
 * transparently upgrades it to the stronger KDF parameters.
 */
export async function encryptData(data: any, password: string, _email?: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(password, salt, CURRENT_ITERATIONS);
  const encodedData = strToBuf(JSON.stringify(data));

  const encrypted = await crypto.subtle.encrypt(
    { name: ALGO, iv: iv as unknown as BufferSource },
    key,
    encodedData as unknown as BufferSource
  );

  return JSON.stringify({
    v: CURRENT_VERSION,
    kdf: 'PBKDF2-SHA256',
    it: CURRENT_ITERATIONS,
    salt: bufToBase64(salt),
    iv: bufToBase64(iv),
    data: bufToBase64(encrypted)
  });
}

/**
 * Decrypts AES-GCM data.
 *
 * Throws `DecryptionError` on any failure. It deliberately never returns a
 * placeholder value: callers use the result to decide whether the vault is
 * loaded, and a silent empty result would let an unrelated failure overwrite
 * the stored vault with nothing.
 */
export async function decryptData(
  encryptedStr: string,
  password: string,
  email: string
): Promise<any> {
  let payload: any;
  try {
    payload = JSON.parse(encryptedStr);
  } catch {
    throw new DecryptionError('Vault payload is not valid JSON');
  }

  if (!payload || typeof payload !== 'object' || typeof payload.data !== 'string') {
    throw new DecryptionError('Vault payload is malformed');
  }

  const version = typeof payload.v === 'number' ? payload.v : 1;
  let salt: Uint8Array;
  let iterations: number;

  if (version >= 2) {
    salt = base64ToBuf(payload.salt);
    iterations = typeof payload.it === 'number' ? payload.it : CURRENT_ITERATIONS;
  } else {
    salt = legacySalt(email);
    iterations = LEGACY_ITERATIONS;
  }

  const key = await deriveKey(password, salt, iterations);

  let decrypted: ArrayBuffer;
  try {
    decrypted = await crypto.subtle.decrypt(
      { name: ALGO, iv: base64ToBuf(payload.iv) as unknown as BufferSource },
      key,
      base64ToBuf(payload.data) as unknown as BufferSource
    );
  } catch {
    // AES-GCM authentication failed: wrong passphrase or tampered ciphertext.
    throw new DecryptionError('Wrong passphrase or corrupted vault data');
  }

  try {
    return JSON.parse(new TextDecoder().decode(decrypted));
  } catch {
    throw new DecryptionError('Decrypted vault is not valid JSON');
  }
}

/**
 * Reports whether a stored payload still uses the legacy KDF parameters and
 * should be re-encrypted on the next write.
 */
export function isLegacyPayload(encryptedStr: string): boolean {
  try {
    const payload = JSON.parse(encryptedStr);
    return !payload || typeof payload.v !== 'number' || payload.v < CURRENT_VERSION;
  } catch {
    return false;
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
