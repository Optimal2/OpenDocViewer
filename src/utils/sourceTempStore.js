// File: src/utils/sourceTempStore.js
/**
 * OpenDocViewer — Browser-side temporary source storage.
 *
 * PURPOSE
 *   Decouple source fetching from later page rasterization. The loader can fetch expiring URLs early,
 *   store the original bytes in a short-lived client-side temp layer, and let the viewer render page
 *   images lazily on demand.
 *
 * STORAGE STRATEGY
 *   - memory: keep everything in JS heap (small runs only)
 *   - indexeddb: keep payloads in browser disk-backed storage
 *   - adaptive: start in memory, promote to IndexedDB above configured thresholds
 *
 *   A source that was fetched always stays readable: when the database cannot be opened or a write
 *   fails, the bytes are kept in memory instead.
 *
 * SECURITY MODEL
 *   Optional AES-GCM wraps IndexedDB payloads with a per-session key. Normal temp sessions keep that
 *   key in memory; opt-in reload cache sessions persist the key for the configured short TTL so the
 *   same-origin viewer can decrypt cached blobs after a reload or a new host handoff. When the
 *   wrapping is requested but Web Crypto is missing, nothing is written to IndexedDB.
 */

import logger from '../logging/systemLogger.js';
import { getDocumentLoadingConfig, MAX_RELOAD_CACHE_TTL_MS } from './documentLoadingConfig.js';
import {
  getReloadCacheAesKey,
  reloadKeyDeadline,
  reloadRecordTime,
  getReloadCacheAesKeyStorageState,
} from './reloadCacheCrypto.js';

const DB_NAME = 'OpenDocViewerTempStore';
const DB_VERSION = 1;
const STORE_NAME = 'sources';
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;
// Upper bound only. Normal defaults are 24h and reload caches are short lived.
const MAX_STALE_SESSION_TTL_MS = ONE_YEAR_MS;
const MAX_CACHE_ERROR_MESSAGE_LENGTH = 160;
const AES_GCM_256_KEY_ALGORITHM = { name: 'AES-GCM', length: 256 };
const AES_GCM_KEY_USAGES = ['encrypt', 'decrypt'];

/**
 * @param {string} sourceKey
 * @param {string} sessionId
 * @returns {string}
 */
function makeStorageKey(sourceKey, sessionId) {
  return `${sessionId}::${sourceKey}`;
}

/**
 * @returns {boolean}
 */
function hasIndexedDb() {
  try {
    return typeof indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

/**
 * @returns {boolean}
 */
function hasWebCrypto() {
  try {
    return !!(globalThis.crypto && globalThis.crypto.subtle && globalThis.crypto.getRandomValues);
  } catch {
    return false;
  }
}

let fallbackSessionCounter = 0;

/**
 * @returns {string}
 */
function createSessionId() {
  try {
    const cryptoObj = globalThis.crypto;
    if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
      return cryptoObj.randomUUID();
    }
    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      const bytes = cryptoObj.getRandomValues(new Uint8Array(16));
      const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
      return `odv_${Date.now().toString(36)}_${hex}`;
    }
  } catch {}

  fallbackSessionCounter += 1;
  const perfNow = typeof globalThis.performance?.now === 'function' ? globalThis.performance.now() : 0;
  return `odv_${Date.now().toString(36)}_${Math.floor(perfNow * 1000).toString(36)}_${fallbackSessionCounter.toString(36)}`;
}

/**
 * @param {unknown} value
 * @param {number} fallback
 * @param {number} max
 * @param {number} min
 * @returns {number}
 */
function normalizeTtlMs(value, fallback = 0, max = MAX_RELOAD_CACHE_TTL_MS, min = 0) {
  const lowerBound = Math.max(0, Number(min) || 0);
  const upperBound = Math.max(lowerBound, Number(max) || lowerBound);
  const fallbackValue = Math.min(upperBound, Math.max(lowerBound, Number(fallback) || 0));
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return fallbackValue;
  return Math.min(upperBound, Math.max(lowerBound, Math.floor(numericValue)));
}

/**
 * @param {unknown} value
 * @param {number} fallback
 * @returns {number}
 */
function normalizePositiveInteger(value, fallback = 1) {
  const numericValue = Number(value);
  if (Number.isFinite(numericValue) && numericValue >= 1) return Math.floor(numericValue);
  return Math.max(1, Math.floor(Number(fallback) || 1));
}

/**
 * @param {IDBRequest} request
 * @returns {Promise<any>}
 */
function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB request failed'));
  });
}

/**
 * @param {IDBTransaction} tx
 * @returns {Promise<void>}
 */
function transactionDone(tx) {
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
  // A failed request is reported to the caller first, and then nobody awaits this promise.
  done.catch(() => {});
  return done;
}

/**
 * @returns {Promise<IDBDatabase>}
 */
function openTempStoreDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      const store = db.objectStoreNames.contains(STORE_NAME)
        ? req.transaction.objectStore(STORE_NAME)
        : db.createObjectStore(STORE_NAME, { keyPath: 'id' });

      if (!store.indexNames.contains('sessionId')) store.createIndex('sessionId', 'sessionId', { unique: false });
      if (!store.indexNames.contains('createdAt')) store.createIndex('createdAt', 'createdAt', { unique: false });
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB temp store'));
  });
}


/**
 * @typedef {Object} SourceStoreStats
 * @property {'memory'|'indexeddb'} mode
 * @property {number} sourceCount
 * @property {number} totalBytes
 * @property {boolean} encrypted
 * @property {boolean} indexedDbAvailable
 * @property {number} reloadCacheTtlMs
 * @property {number} cacheHits
 * @property {number} cacheMisses
 * @property {number} cacheReadFailures
 * @property {string} lastCacheMissReason
 * @property {string} lastCacheReadFailure
 * @property {string} sessionId
 * @property {string} keyStorage
 */

/**
 * @typedef {Object} SourceMeta
 * @property {string} sourceKey
 * @property {string} sessionId
 * @property {string} storageKey
 * @property {string} fileExtension
 * @property {string} mimeType
 * @property {string} originalUrl
 * @property {number} fileIndex
 * @property {number} sizeBytes
 * @property {number} createdAt
 * @property {boolean} encrypted
 */

/**
 * @typedef {Object} PutSourceOptions
 * @property {string} sourceKey
 * @property {Blob} blob
 * @property {string=} fileExtension
 * @property {string=} mimeType
 * @property {string=} originalUrl
 * @property {number=} fileIndex
 */

class BlobLruCache {
  /**
   * @param {number} limit
   */
  constructor(limit) {
    this.limit = Math.max(1, Number(limit) || 1);
    /** @type {Map<string, Blob>} */
    this.map = new Map();
  }

  /**
   * @param {string} key
   * @returns {(Blob|null)}
   */
  get(key) {
    if (!this.map.has(key)) return null;
    const value = this.map.get(key) || null;
    this.map.delete(key);
    if (!value) return null;
    this.map.set(key, value);
    return value;
  }

  /**
   * @param {string} key
   * @param {Blob} value
   * @returns {void}
   */
  set(key, value) {
    this.map.delete(key);
    this.map.set(key, value);
    while (this.map.size > this.limit) {
      const oldestKey = this.map.keys().next().value;
      this.map.delete(oldestKey);
    }
  }

  /**
   * @param {string} key
   * @returns {void}
   */
  delete(key) {
    this.map.delete(key);
  }

  clear() {
    this.map.clear();
  }
}

/**
 * @param {Object=} opts
 * @returns {SourceTempStore}
 */
export function createSourceTempStore(opts = {}) {
  return new SourceTempStore(opts);
}

export class SourceTempStore {
  /**
   * @param {Object=} opts
   */
  constructor(opts = {}) {
    const cfg = getDocumentLoadingConfig();
    this.config = {
      ...cfg.sourceStore,
      ...opts,
    };

    this.reloadCacheTtlMs = normalizeTtlMs(
      this.config.reloadCacheTtlMs,
      cfg.sourceStore.reloadCacheTtlMs,
      MAX_RELOAD_CACHE_TTL_MS,
    );
    this.staleSessionTtlMs = normalizeTtlMs(
      this.config.staleSessionTtlMs,
      cfg.sourceStore.staleSessionTtlMs,
      MAX_STALE_SESSION_TTL_MS,
      1000,
    );
    this.sessionId = String(opts.sessionId || '').trim() || createSessionId();
    /** @type {Map<string, { blob: Blob, meta: SourceMeta }>} */
    this.memoryEntries = new Map();
    /** @type {Map<string, SourceMeta>} */
    this.meta = new Map();
    this.blobCache = new BlobLruCache(normalizePositiveInteger(this.config.blobCacheEntries, 1));

    this.sourceCount = 0;
    this.totalBytes = 0;
    this.cacheHits = 0;
    this.cacheMisses = 0;
    this.cacheReadFailures = 0;
    this.lastCacheMissReason = '';
    this.lastCacheReadFailure = '';

    /** @type {'memory'|'indexeddb'} */
    this.mode = 'memory';
    this.requestedMode = String(this.config.mode || 'adaptive').toLowerCase();
    this.indexedDbAvailable = hasIndexedDb();
    this.encryptionRequested = this.config.protection === 'aes-gcm-session';
    this.encryptionAvailable = this.encryptionRequested && hasWebCrypto();
    /** Protection was requested but cannot be given, so nothing may be written to IndexedDB. */
    this.persistenceBlocked = this.encryptionRequested && !this.encryptionAvailable;
    /** A failed promotion is not repeated: the thresholds stay exceeded for every later source. */
    this.promotionFailed = false;
    this.hasIndexedDbRecords = false;
    this.dbPromise = null;
    this.keyPromise = null;
    this.cleanupPromise = null;
    this.writeQueue = Promise.resolve();

    const expectedSourceCount = Math.max(0, Number(this.config.expectedSourceCount) || 0);
    const countThreshold = Math.max(0, Number(this.config.switchToIndexedDbAboveSourceCount) || 0);
    if (
      (this.reloadCacheTtlMs > 0 && this.indexedDbAvailable)
      || this.requestedMode === 'indexeddb'
      || (this.requestedMode === 'adaptive' && countThreshold > 0 && expectedSourceCount >= countThreshold)
    ) {
      if (this.indexedDbAvailable) this.mode = 'indexeddb';
      else logger.warn('IndexedDB temp store requested but unavailable; falling back to memory mode');
    }

    if (this.persistenceBlocked && this.indexedDbAvailable) {
      logger.warn('Temp store protection requires Web Crypto, which is unavailable; sources are kept in memory');
      this.mode = 'memory';
    }
  }

  /**
   * @returns {Promise<SourceTempStore>}
   */
  async ready() {
    if (this.mode === 'indexeddb') {
      try {
        await this.ensureDb();
      } catch (error) {
        logger.warn('Failed to open IndexedDB temp store; continuing in memory mode', {
          error: String(error?.message || error),
        });
        this.mode = 'memory';
        return this;
      }
    }
    await this.cleanupStaleSessions();
    // A shared lease survives idle time and is released on cleanup or tab close.
    const locks = globalThis.navigator?.locks;
    if (this.indexedDbAvailable && locks?.request && !this.sessionLease) {
      this.sessionLease = new Promise((resolve) => {
        const held = new Promise((release) => { this.releaseLease = release; });
        this.leaseDone = locks.request(`${DB_NAME}:${this.sessionId}`, { mode: 'shared' }, () => {
          resolve();
          return held;
        }).catch(() => resolve());
      });
      await this.sessionLease;
    }
    return this;
  }

  /**
   * @returns {string}
   */
  getSessionId() {
    return this.sessionId;
  }

  /**
   * @returns {SourceStoreStats}
   */
  getStats() {
    return {
      mode: this.mode,
      sourceCount: this.sourceCount,
      totalBytes: this.totalBytes,
      encrypted: this.mode === 'indexeddb' && this.encryptionAvailable,
      indexedDbAvailable: this.indexedDbAvailable,
      reloadCacheTtlMs: this.reloadCacheTtlMs,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      cacheReadFailures: this.cacheReadFailures,
      lastCacheMissReason: this.lastCacheMissReason,
      lastCacheReadFailure: this.lastCacheReadFailure,
      sessionId: this.sessionId,
      keyStorage: this.encryptionAvailable && this.reloadCacheTtlMs > 0
        ? getReloadCacheAesKeyStorageState(this.sessionId, 'source')
        : '',
    };
  }

  /**
   * Update runtime thresholds for the active session. Demotion back from IndexedDB to memory is
   * intentionally unsupported; sessions only move toward more conservative storage.
   *
   * @param {Object=} nextConfig
   * @returns {void}
   */
  updateConfig(nextConfig = {}) {
    this.config = {
      ...this.config,
      ...(nextConfig || {}),
    };
    this.reloadCacheTtlMs = normalizeTtlMs(
      this.config.reloadCacheTtlMs,
      this.reloadCacheTtlMs,
      MAX_RELOAD_CACHE_TTL_MS,
    );
    this.staleSessionTtlMs = normalizeTtlMs(
      this.config.staleSessionTtlMs,
      this.staleSessionTtlMs,
      MAX_STALE_SESSION_TTL_MS,
      1000,
    );
    this.requestedMode = String(this.config.mode || this.requestedMode || 'adaptive').toLowerCase();
    this.blobCache.limit = normalizePositiveInteger(this.config.blobCacheEntries, this.blobCache.limit);
  }

  /**
   * Force promotion to IndexedDB for the current session when supported. Runs in the write queue, so
   * it never overlaps with a write or with a promotion that a new source started.
   *
   * @returns {Promise<SourceStoreStats>}
   */
  async promoteToIndexedDb() {
    this.requestedMode = 'indexeddb';
    await this.enqueueWrite(() => this.maybePromote());
    return this.getStats();
  }

  /**
   * @template T
   * @param {function(): Promise<T>} fn
   * @returns {Promise<T>}
   */
  enqueueWrite(fn) {
    // Keep the queue alive after a failed write. The returned promise still
    // rejects for the caller, while the next write can continue from the tail.
    const next = this.writeQueue.then(() => fn(), () => fn());
    this.writeQueue = next.then(() => undefined, () => undefined);
    return next;
  }

  /**
   * @param {PutSourceOptions} options
   * @returns {Promise<SourceMeta>}
   */
  async putSource(options) {
    return this.enqueueWrite(async () => {
      const blob = options?.blob instanceof Blob ? options.blob : new Blob();
      const sourceKey = String(options?.sourceKey || '');
      if (!sourceKey) throw new Error('putSource requires sourceKey');

      const meta = {
        sourceKey,
        sessionId: this.sessionId,
        storageKey: makeStorageKey(sourceKey, this.sessionId),
        fileExtension: String(options?.fileExtension || '').toLowerCase(),
        mimeType: String(options?.mimeType || blob.type || 'application/octet-stream'),
        originalUrl: String(options?.originalUrl || ''),
        fileIndex: Number.isFinite(options?.fileIndex) ? Number(options.fileIndex) : 0,
        sizeBytes: Number(blob.size || 0),
        createdAt: Date.now(),
        encrypted: this.mode === 'indexeddb' && this.encryptionAvailable,
      };

      const previousMeta = this.meta.get(sourceKey) || null;
      const isUpdate = !!previousMeta;

      if (this.mode === 'memory') {
        this.memoryEntries.set(sourceKey, { blob, meta });
        this.meta.set(sourceKey, meta);
        this.blobCache.set(sourceKey, blob);
        if (!isUpdate) {
          this.sourceCount += 1;
          this.totalBytes += meta.sizeBytes;
        } else {
          this.totalBytes += meta.sizeBytes - previousMeta.sizeBytes;
        }
        await this.maybePromote();
        return this.meta.get(sourceKey) || meta;
      }

      try {
        await this.putIndexedDbEntry(meta, blob);
        this.memoryEntries.delete(sourceKey);
      } catch (error) {
        logger.warn('Failed to write source to IndexedDB temp store; keeping it in memory', {
          sizeBytes: meta.sizeBytes,
          error: String(error?.message || error),
        });
        meta.encrypted = false;
        this.memoryEntries.set(sourceKey, { blob, meta });
      }
      this.meta.set(sourceKey, meta);
      this.blobCache.set(sourceKey, blob);
      if (!isUpdate) {
        this.sourceCount += 1;
        this.totalBytes += meta.sizeBytes;
      } else {
        this.totalBytes += meta.sizeBytes - previousMeta.sizeBytes;
      }
      return meta;
    });
  }

  /**
   * @param {string} sourceKey
   * @returns {(SourceMeta|null)}
   */
  getMeta(sourceKey) {
    return this.meta.get(String(sourceKey || '')) || null;
  }

  /**
   * @param {string} sourceKey
   * @returns {Promise<(Blob|null)>}
   */
  async getBlob(sourceKey) {
    const key = String(sourceKey || '');
    if (!key) return null;

    const cached = this.blobCache.get(key);
    if (cached) return cached;

    // In IndexedDB mode this holds the sources whose write failed.
    const entry = this.memoryEntries.get(key);
    if (entry) {
      this.blobCache.set(key, entry.blob);
      return entry.blob;
    }
    if (this.mode === 'memory') return null;

    let record;
    let blob = null;
    try {
      record = await this.getIndexedDbRecord(key);
      // A live tab may hold the lease, preventing physical cleanup. Only
      // sources already owned by this viewer may outlive the reload cutoff.
      if (record && !this.meta.has(key) && this.reloadCacheTtlMs > 0) {
        const now = Date.now();
        if (record.createdAt <= now - this.reloadCacheTtlMs ||
            (record.keyExpiresAt > 0 && record.keyExpiresAt <= now)) record = null;
      }
      if (record) blob = await this.recordToBlob(record);
    } catch (error) {
      if (this.reloadCacheTtlMs > 0) {
        this.cacheMisses += 1;
        this.cacheReadFailures += 1;
        this.lastCacheMissReason = 'read-error';
        this.lastCacheReadFailure = String(error?.message || error).slice(0, MAX_CACHE_ERROR_MESSAGE_LENGTH);
      }
      logger.warn('Failed to read cached source blob; falling back to network source', {
        sourceKey: key,
        error: String(error?.message || error),
      });
      return null;
    }
    if (!record) {
      if (this.reloadCacheTtlMs > 0) {
        this.cacheMisses += 1;
        this.lastCacheMissReason = 'not-found';
      }
      return null;
    }
    if (blob && this.reloadCacheTtlMs > 0) {
      this.cacheHits += 1;
      void this.touchIndexedDbRecord(key).catch(() => {});
    }
    if (blob && !this.meta.has(key)) {
      const restoredMeta = this.recordToMeta(record);
      this.meta.set(key, restoredMeta);
      this.sourceCount += 1;
      this.totalBytes += Number(restoredMeta.sizeBytes || 0);
    }
    if (blob) this.blobCache.set(key, blob);
    return blob;
  }

  /**
   * @param {string} sourceKey
   * @returns {Promise<(ArrayBuffer|null)>}
   */
  async getArrayBuffer(sourceKey) {
    const blob = await this.getBlob(sourceKey);
    return blob ? blob.arrayBuffer() : null;
  }

  /**
   * @param {string} sourceKey
   * @returns {Promise<void>}
   */
  async deleteSource(sourceKey) {
    const key = String(sourceKey || '');
    if (!key) return;

    await this.enqueueWrite(async () => {
      const previousMeta = this.meta.get(key) || null;

      if (this.mode === 'memory') {
        this.blobCache.delete(key);
        this.memoryEntries.delete(key);
        this.meta.delete(key);
        if (previousMeta) {
          this.sourceCount = Math.max(0, this.sourceCount - 1);
          this.totalBytes = Math.max(0, this.totalBytes - Number(previousMeta.sizeBytes || 0));
        }
        return;
      }

      this.memoryEntries.delete(key);
      const db = await this.ensureDb();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const txDone = transactionDone(tx);
      const request = tx.objectStore(STORE_NAME).delete(makeStorageKey(key, this.sessionId));
      await requestToPromise(request);
      await txDone;

      this.blobCache.delete(key);
      this.meta.delete(key);
      if (previousMeta) {
        this.sourceCount = Math.max(0, this.sourceCount - 1);
        this.totalBytes = Math.max(0, this.totalBytes - Number(previousMeta.sizeBytes || 0));
      }
    });
  }


  /**
   * @returns {Promise<void>}
   */
  async cleanup() {
    await this.enqueueWrite(async () => {
      this.blobCache.clear();
      this.memoryEntries.clear();
      this.meta.clear();
      this.sourceCount = 0;
      this.totalBytes = 0;
      this.cacheHits = 0;
      this.cacheMisses = 0;
      this.cacheReadFailures = 0;
      this.lastCacheMissReason = '';
      this.lastCacheReadFailure = '';

      if (!this.indexedDbAvailable) return;
      if (this.mode !== 'indexeddb' && !this.hasIndexedDbRecords) return;
      await this.deleteSessionRecords();
    });
    this.releaseLease?.();
    await this.leaseDone;
    this.sessionLease = null;
  }

  /**
   * Remove this session's records from the database. Never throws. Call it from inside the write
   * queue only.
   * @returns {Promise<void>}
   */
  async deleteSessionRecords() {
    // Reload-cache sessions intentionally survive explicit viewer cleanup
    // so a short follow-up launch can reuse fetched source blobs.
    if (this.reloadCacheTtlMs > 0) return;

    try {
      const db = await this.ensureDb();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('sessionId');
      await new Promise((resolve, reject) => {
        const req = index.openCursor(IDBKeyRange.only(this.sessionId));
        req.onerror = () => reject(req.error || new Error('Failed to iterate temp store session records'));
        req.onsuccess = () => {
          const cursor = req.result;
          if (!cursor) {
            resolve(undefined);
            return;
          }
          cursor.delete();
          cursor.continue();
        };
      });
      await transactionDone(tx);
      this.hasIndexedDbRecords = false;
    } catch (error) {
      logger.warn('Failed to clean IndexedDB temp store session', {
        error: String(error?.message || error),
      });
    }
  }

  /**
   * @returns {Promise<void>}
   */
  async cleanupStaleSessions() {
    if (!this.indexedDbAvailable) return;
    if (this.cleanupPromise) return this.cleanupPromise;

    this.cleanupPromise = (async () => {
      try {
        const db = await this.ensureDb();
        const staleCutoff = Date.now() - this.staleSessionTtlMs;
        const candidates = new Set();
        const tx = db.transaction(STORE_NAME, 'readonly');
        const index = tx.objectStore(STORE_NAME).index('createdAt');
        await new Promise((resolve, reject) => {
          const req = index.openCursor(IDBKeyRange.upperBound(staleCutoff));
          req.onerror = () => reject(req.error || new Error('Failed to list stale sessions'));
          req.onsuccess = () => {
            const cursor = req.result;
            if (!cursor) return resolve(undefined);
            candidates.add(cursor.value.sessionId);
            cursor.continue();
          };
        });
        await transactionDone(tx);
        if (this.reloadCacheTtlMs > 0) candidates.add(this.sessionId);

        // A lock request can outlive an IndexedDB transaction. Recheck age
        // inside a fresh transaction after acquiring each exclusive lease.
        const locks = globalThis.navigator?.locks;
        for (const id of candidates) {
          const purge = async () => {
            const cutoff = id === this.sessionId && this.reloadCacheTtlMs > 0
              ? Math.max(staleCutoff, Date.now() - this.reloadCacheTtlMs) : staleCutoff;
            const write = db.transaction(STORE_NAME, 'readwrite');
            const sessions = write.objectStore(STORE_NAME).index('sessionId');
            await new Promise((resolve, reject) => {
              const req = sessions.openCursor(IDBKeyRange.only(id));
              req.onerror = () => reject(req.error || new Error('Failed to clean session'));
              req.onsuccess = () => {
                const cursor = req.result;
                if (!cursor) return resolve(undefined);
                if (cursor.value.createdAt <= cutoff || cursor.value.keyExpiresAt > 0 && cursor.value.keyExpiresAt <= Date.now()) cursor.delete();
                cursor.continue();
              };
            });
            await transactionDone(write);
          };
          if (locks?.request) {
            await locks.request(`${DB_NAME}:${id}`, { ifAvailable: true }, (lock) => lock && purge());
          } else {
            await purge();
          }
        }
      } catch (error) {
        logger.warn('Failed to clean stale temp-store sessions', {
          error: String(error?.message || error),
        });
      } finally {
        this.cleanupPromise = null;
      }
    })();

    return this.cleanupPromise;
  }

  /**
   * @returns {Promise<IDBDatabase>}
   */
  async ensureDb() {
    if (!this.indexedDbAvailable) throw new Error('IndexedDB is not available');
    if (!this.dbPromise) {
      const opening = openTempStoreDb();
      this.dbPromise = opening;
      const forget = () => {
        if (this.dbPromise === opening) this.dbPromise = null;
      };
      // Do not keep a failed attempt or a connection that the browser has closed: a later call may
      // succeed.
      opening.then((db) => { db.onclose = forget; }, forget);
    }
    return this.dbPromise;
  }

  /**
   * @returns {Promise<(CryptoKey|null)>}
   */
  async ensureKey() {
    if (!this.encryptionAvailable) return null;
    if (!this.keyPromise) {
      if (this.reloadCacheTtlMs > 0) {
        this.keyPromise = getReloadCacheAesKey(this.sessionId, this.reloadCacheTtlMs, 'source')
          .then((key) => key || globalThis.crypto.subtle.generateKey(
            AES_GCM_256_KEY_ALGORITHM,
            false,
            AES_GCM_KEY_USAGES
          ));
      } else {
        this.keyPromise = globalThis.crypto.subtle.generateKey(
          AES_GCM_256_KEY_ALGORITHM,
          false,
          AES_GCM_KEY_USAGES
        );
      }
    }
    return this.keyPromise;
  }

  /**
   * Call it from inside the write queue only.
   * @returns {Promise<void>}
   */
  async maybePromote() {
    if (!this.indexedDbAvailable || this.persistenceBlocked || this.promotionFailed) return;
    if (this.mode !== 'memory') return;
    if (this.requestedMode === 'memory') return;

    const sourceThreshold = Math.max(0, Number(this.config.switchToIndexedDbAboveSourceCount) || 0);
    const sizeThresholdMiB = Math.max(0, Number(this.config.switchToIndexedDbAboveTotalMiB) || 0);
    const aboveSourceThreshold = sourceThreshold > 0 && this.sourceCount >= sourceThreshold;
    const aboveSizeThreshold = sizeThresholdMiB > 0 && this.totalBytes >= sizeThresholdMiB * 1024 * 1024;
    if (this.requestedMode !== 'indexeddb' && !aboveSourceThreshold && !aboveSizeThreshold) return;

    logger.info('Promoting temp store from memory to IndexedDB', {
      sourceCount: this.sourceCount,
      totalBytes: this.totalBytes,
    });

    try {
      await this.ensureDb();
      const entries = Array.from(this.memoryEntries.entries());
      for (const [sourceKey, entry] of entries) {
        const promotedMeta = {
          ...entry.meta,
          encrypted: this.encryptionAvailable,
        };
        await this.putIndexedDbEntry(promotedMeta, entry.blob);
        this.meta.set(sourceKey, promotedMeta);
        // Keep memory metadata coherent until the whole promotion succeeds; if
        // a later IndexedDB write fails, the store falls back to memory mode.
        this.memoryEntries.set(sourceKey, { blob: entry.blob, meta: promotedMeta });
      }
      this.mode = 'indexeddb';
      this.memoryEntries.clear();
      this.blobCache.clear();
    } catch (error) {
      logger.warn('Failed to promote temp store to IndexedDB; continuing in memory mode', {
        error: String(error?.message || error),
      });
      this.mode = 'memory';
      this.promotionFailed = true;
      for (const [sourceKey, entry] of this.memoryEntries) {
        if (!entry.meta.encrypted) continue;
        const meta = { ...entry.meta, encrypted: false };
        this.meta.set(sourceKey, meta);
        this.memoryEntries.set(sourceKey, { blob: entry.blob, meta });
      }
      // The records written before the failure are not read again and would only hold the quota.
      if (this.hasIndexedDbRecords) await this.deleteSessionRecords();
    }
  }

  /**
   * @param {SourceMeta} meta
   * @param {Blob} blob
   * @returns {Promise<void>}
   */
  async putIndexedDbEntry(meta, blob) {
    const record = await this.makeIndexedDbRecord(meta, blob);
    const db = await this.ensureDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const txDone = transactionDone(tx);
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(record);
    await requestToPromise(request);
    await txDone;
    this.hasIndexedDbRecords = true;
  }

  /**
   * @param {SourceMeta} meta
   * @param {Blob} blob
   * @returns {Promise<Object>}
   */
  async makeIndexedDbRecord(meta, blob) {
    const base = {
      id: meta.storageKey,
      sessionId: meta.sessionId,
      sourceKey: meta.sourceKey,
      fileExtension: meta.fileExtension,
      mimeType: meta.mimeType,
      originalUrl: meta.originalUrl,
      fileIndex: meta.fileIndex,
      sizeBytes: meta.sizeBytes,
      createdAt: meta.createdAt,
      encrypted: false,
      payload: null,
      iv: null,
    };

    const buffer = await blob.arrayBuffer();
    if (!this.encryptionAvailable) {
      return {
        ...base,
        payload: buffer,
      };
    }

    const key = await this.ensureKey();
    if (!key) throw new Error('Temp-store payload cannot be protected without a session key');

    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const cipherBuffer = await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      buffer
    );

    return {
      ...base,
      encrypted: true,
      keyExpiresAt: reloadKeyDeadline(key),
      createdAt: reloadRecordTime(base.createdAt, this.reloadCacheTtlMs, reloadKeyDeadline(key)),
      payload: cipherBuffer,
      iv: Array.from(iv),
    };
  }

  /**
   * @param {string} sourceKey
   * @returns {Promise<(Object|null)>}
   */
  async getIndexedDbRecord(sourceKey) {
    const connecting = this.ensureDb();
    const attempt = this.dbPromise;
    const db = await connecting;
    let tx;
    try {
      tx = db.transaction(STORE_NAME, 'readonly');
    } catch {
      // The connection has been closed. The record may still be on disk: open the database once more.
      if (this.dbPromise === attempt) this.dbPromise = null;
      tx = (await this.ensureDb()).transaction(STORE_NAME, 'readonly');
    }
    const txDone = transactionDone(tx);
    const store = tx.objectStore(STORE_NAME);
    const record = await requestToPromise(store.get(makeStorageKey(sourceKey, this.sessionId)));
    await txDone;
    return record || null;
  }

  /**
   * @param {string} sourceKey
   * @returns {Promise<void>}
   */
  async touchIndexedDbRecord(sourceKey) {
    const db = await this.ensureDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const txDone = transactionDone(tx);
    const store = tx.objectStore(STORE_NAME);
    const storageKey = makeStorageKey(sourceKey, this.sessionId);
    const record = await requestToPromise(store.get(storageKey));
    if (record) {
      record.createdAt = reloadRecordTime(Date.now(), this.reloadCacheTtlMs, record.keyExpiresAt);
      await requestToPromise(store.put(record));
    }
    await txDone;
  }

  /**
   * @param {*} record
   * @returns {SourceMeta}
   */
  recordToMeta(record) {
    return {
      sourceKey: String(record?.sourceKey || ''),
      sessionId: String(record?.sessionId || ''),
      storageKey: String(record?.id || ''),
      fileExtension: String(record?.fileExtension || '').toLowerCase(),
      mimeType: String(record?.mimeType || 'application/octet-stream'),
      originalUrl: String(record?.originalUrl || ''),
      fileIndex: Number.isFinite(record?.fileIndex) ? Number(record.fileIndex) : 0,
      sizeBytes: Number(record?.sizeBytes || 0),
      createdAt: Number(record?.createdAt || 0),
      encrypted: !!record?.encrypted,
    };
  }

  /**
   * @param {*} record
   * @returns {Promise<(Blob|null)>}
   */
  async recordToBlob(record) {
    if (!record || !record.payload) return null;

    let buffer = record.payload;
    if (record.encrypted) {
      const key = await this.ensureKey();
      if (!key) throw new Error('Encrypted temp-store payload cannot be read without a session key');
      const iv = new Uint8Array(Array.isArray(record.iv) ? record.iv : []);
      buffer = await globalThis.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        record.payload
      );
    }

    return new Blob([buffer], { type: String(record.mimeType || 'application/octet-stream') });
  }
}
