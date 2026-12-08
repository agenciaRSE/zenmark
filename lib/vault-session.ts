import { ApiError, type Api } from './api';
import {
  base64ToBytes,
  bytesToBase64,
  changePassphrase,
  createVaultKeys,
  decryptVault,
  encryptVault,
  unlockWithPassphrase,
  unlockWithRecoveryKey,
  type VaultKeys
} from './security';
import { emptyVault, mergeVaults, type VaultData } from './vault-sync';

const MAX_SAVE_ATTEMPTS = 3;

const normalise = (raw: any): VaultData => ({
  bookmarks: Array.isArray(raw?.bookmarks) ? raw.bookmarks : [],
  folders: Array.isArray(raw?.folders) ? raw.folders : []
});

/** Plain-object form, for chrome.storage.session (in-memory) in the extension. */
export interface VaultSessionState {
  keys: VaultKeys;
  vaultKey: string;
  version: number;
  base: VaultData;
}

/**
 * An unlocked vault: the raw vault key plus what this device last synced.
 * Owns encryption, optimistic-concurrency saves and the merge on conflict, so
 * the web app and the extension behave identically.
 */
export class VaultSession {
  private constructor(
    private api: Api,
    private keys: VaultKeys,
    private vaultKey: Uint8Array,
    private version: number,
    /** The vault as last stored on the server by or for this device. */
    private base: VaultData
  ) {}

  /** Unlocks the account's vault. Throws DecryptionError on a wrong secret. */
  static async unlock(api: Api, secret: { passphrase: string } | { recoveryKey: string }) {
    const stored = await api.getVault();
    if (!stored) throw new Error('This account has no vault yet.');
    const vaultKey =
      'passphrase' in secret
        ? await unlockWithPassphrase(stored.keys, secret.passphrase)
        : await unlockWithRecoveryKey(stored.keys, secret.recoveryKey);
    const data = normalise(await decryptVault(stored.blob, vaultKey));
    return { session: new VaultSession(api, stored.keys, vaultKey, stored.version, data), data };
  }

  /** Creates the first vault for a new account. Show `recoveryKey` to the user once. */
  static async create(api: Api, passphrase: string, initial: VaultData = emptyVault()) {
    const { keys, vaultKey, recoveryKey } = await createVaultKeys(passphrase);
    const session = new VaultSession(api, keys, vaultKey, 0, emptyVault());
    const data = await session.save(initial);
    return { session, data, recoveryKey };
  }

  static fromState(api: Api, state: VaultSessionState) {
    return new VaultSession(api, state.keys, base64ToBytes(state.vaultKey), state.version, normalise(state.base));
  }

  toState(): VaultSessionState {
    return { keys: this.keys, vaultKey: bytesToBase64(this.vaultKey), version: this.version, base: this.base };
  }

  /**
   * Stores `local`. If another device saved first, merges its changes in and
   * retries. Returns what was stored: the caller should show it, since it may
   * include changes made elsewhere.
   */
  async save(local: VaultData): Promise<VaultData> {
    let next = normalise(local);
    for (let attempt = 1; ; attempt++) {
      const blob = await encryptVault(next, this.vaultKey);
      try {
        const { version } = await this.api.putVault({ keys: this.keys, blob, version: this.version });
        this.version = version;
        this.base = next;
        return next;
      } catch (err) {
        if (!(err instanceof ApiError) || err.status !== 409 || attempt >= MAX_SAVE_ATTEMPTS) throw err;
        const remote = await this.api.getVault();
        if (!remote) throw err;
        const remoteData = normalise(await decryptVault(remote.blob, this.vaultKey));
        next = mergeVaults(this.base, next, remoteData);
        this.base = remoteData;
        this.version = remote.version;
        this.keys = remote.keys;
      }
    }
  }

  /** Re-wraps the vault key under a new passphrase and stores it with `current`. */
  async changePassphrase(newPassphrase: string, current: VaultData): Promise<VaultData> {
    const previous = this.keys;
    this.keys = await changePassphrase(this.keys, this.vaultKey, newPassphrase);
    try {
      return await this.save(current);
    } catch (err) {
      this.keys = previous;
      throw err;
    }
  }
}
