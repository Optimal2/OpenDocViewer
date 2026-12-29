// File: src/utils/__tests__/sourceTempStoreFallback.test.js
// @vitest-environment node
/**
 * The source temp store when browser storage fails: a source that was fetched stays readable, a
 * session starts without a database, and a failed promotion is neither repeated in full for every
 * later source nor left behind on disk.
 *
 * The database is a small in-memory stand-in with the parts the store uses. Writes are applied
 * when the transaction commits, and a commit above the record quota aborts the transaction with a
 * QuotaExceededError, which is how browsers report a full disk.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../documentLoadingConfig.js', () => ({
  MAX_RELOAD_CACHE_TTL_MS: 24 * 60 * 60 * 1000,
  getDocumentLoadingConfig: () => ({
    sourceStore: {
      mode: 'adaptive',
      switchToIndexedDbAboveSourceCount: 0,
      switchToIndexedDbAboveTotalMiB: 0,
      protection: 'none',
      staleSessionTtlMs: 24 * 60 * 60 * 1000,
      reloadCacheTtlMs: 0,
      blobCacheEntries: 1,
    },
  }),
}));

import { createSourceTempStore } from '../sourceTempStore.js';

class FakeTransaction {
  constructor(database) {
    this.database = database;
    this.pending = 0;
    this.finished = false;
    this.error = null;
    this.writes = [];
  }

  /** Run one request and call its handler; `run` gives the request's result. */
  fire(request, run) {
    this.pending += 1;
    queueMicrotask(() => {
      request.result = run();
      request.onsuccess?.();
      this.pending -= 1;
      // A macrotask later, so that promise continuations can still add requests or handlers.
      setTimeout(() => this.commitWhenIdle(), 0);
    });
    return request;
  }

  /** Let one request fail, which aborts its transaction. */
  fail(request) {
    queueMicrotask(() => {
      this.finished = true;
      this.error = new DOMException('Internal error', 'UnknownError');
      request.error = this.error;
      request.onerror?.();
      this.onabort?.();
    });
    return request;
  }

  commitWhenIdle() {
    if (this.finished || this.pending > 0) return;
    this.finished = true;
    if (this.database.failNextDeletion && this.writes.some((write) => !write.record)) {
      this.database.failNextDeletion = false;
      this.error = new DOMException('Internal error', 'UnknownError');
      this.onabort?.();
      return;
    }
    const next = new Map(this.database.records);
    let added = false;
    for (const write of this.writes) {
      if (write.record) {
        next.set(write.id, write.record);
        added = true;
      } else {
        next.delete(write.id);
      }
    }
    if (added && next.size > this.database.maxRecords) {
      this.error = new DOMException('Quota exceeded', 'QuotaExceededError');
      this.onabort?.();
      return;
    }
    this.database.records = next;
    this.oncomplete?.();
  }

  objectStore() {
    return {
      put: (record) => {
        this.database.putCount += 1;
        this.writes.push({ id: record.id, record });
        return this.fire({}, () => record.id);
      },
      get: (id) => (this.database.failReads
        ? this.fail({})
        : this.fire({}, () => this.database.records.get(id))),
      delete: (id) => {
        this.writes.push({ id });
        return this.fire({}, () => undefined);
      },
      index: (field) => ({ openCursor: (range) => this.openCursor(field, range) }),
    };
  }

  openCursor(field, range) {
    const matches = [...this.database.records.values()].filter((record) => range.includes(record[field]));
    const request = {};
    let position = 0;
    const step = () => this.fire(request, () => {
      const value = matches[position];
      if (!value) return null;
      return {
        value,
        delete: () => { this.writes.push({ id: value.id }); },
        continue: () => { position += 1; step(); },
      };
    });
    return step();
  }
}

class FakeConnection {
  constructor(database) {
    this.database = database;
    this.closed = false;
    this.onclose = null;
  }

  transaction() {
    if (this.closed) throw new DOMException('The database connection is closing', 'InvalidStateError');
    return new FakeTransaction(this.database);
  }
}

class FakeDatabase {
  constructor() {
    this.records = new Map();
    this.maxRecords = Infinity;
    this.putCount = 0;
    this.canOpen = true;
    this.failNextDeletion = false;
    this.failReads = false;
    this.connections = [];
  }

  /** Close every open connection, as the browser does by itself after a storage error. */
  closeConnections({ notify }) {
    for (const connection of this.connections.splice(0)) {
      connection.closed = true;
      if (notify) connection.onclose?.();
    }
  }

  open() {
    const request = {};
    queueMicrotask(() => {
      if (this.canOpen) {
        request.result = new FakeConnection(this);
        this.connections.push(request.result);
        request.onsuccess?.();
      } else {
        request.error = new DOMException('Storage is blocked', 'SecurityError');
        request.onerror?.();
      }
    });
    return request;
  }
}

let database;

beforeEach(() => {
  database = new FakeDatabase();
  vi.stubGlobal('indexedDB', { open: () => database.open() });
  // Newer Node versions have navigator.locks, and it keeps locks between sessions in one process.
  vi.stubGlobal('navigator', { locks: { request: async (name, options, run) => run({ name }) } });
  vi.stubGlobal('IDBKeyRange', {
    only: (value) => ({ includes: (candidate) => candidate === value }),
    upperBound: (value) => ({ includes: (candidate) => candidate <= value }),
  });
});
afterEach(() => vi.unstubAllGlobals());

const put = (store, name) => store.putSource({
  sourceKey: name,
  blob: new Blob([`content of ${name}`], { type: 'text/plain' }),
});

async function readText(store, name) {
  const blob = await store.getBlob(name);
  return blob ? blob.text() : null;
}

describe('source temp store in IndexedDB mode', () => {
  it('stores and reads sources through the database while it works', async () => {
    const store = await createSourceTempStore({ mode: 'indexeddb' }).ready();
    await put(store, 'a');
    await put(store, 'b');

    expect(store.getStats().mode).toBe('indexeddb');
    expect(database.records.size).toBe(2);
    expect(await readText(store, 'a')).toBe('content of a');
    expect(await readText(store, 'b')).toBe('content of b');
  });

  it('keeps a source readable when the write to the database fails', async () => {
    const store = await createSourceTempStore({ mode: 'indexeddb' }).ready();
    await put(store, 'a');
    database.maxRecords = 1;

    await expect(put(store, 'b')).resolves.toMatchObject({ sourceKey: 'b' });
    await expect(put(store, 'c')).resolves.toMatchObject({ sourceKey: 'c' });

    // The blob cache holds one entry, so these reads need the store itself.
    expect(await readText(store, 'a')).toBe('content of a');
    expect(await readText(store, 'b')).toBe('content of b');
    expect(await readText(store, 'c')).toBe('content of c');
    expect(store.getStats().sourceCount).toBe(3);
  });

  it('returns the new content of a source that is stored again after a failed write', async () => {
    const store = await createSourceTempStore({ mode: 'indexeddb' }).ready();
    database.maxRecords = 0;
    await put(store, 'a');
    expect(database.records.size).toBe(0);
    database.maxRecords = Infinity;

    await store.putSource({ sourceKey: 'a', blob: new Blob(['new content'], { type: 'text/plain' }) });
    // The blob cache holds one entry, so the next source replaces 'a' there.
    await put(store, 'b');

    expect(database.records.size).toBe(2);
    expect(await readText(store, 'a')).toBe('new content');
  });

  it('reads stored sources after the connection was closed without a close event', async () => {
    const store = await createSourceTempStore({ mode: 'indexeddb' }).ready();
    await put(store, 'a');
    await put(store, 'b');

    database.closeConnections({ notify: false });

    await expect(readText(store, 'a')).resolves.toBe('content of a');
    await expect(readText(store, 'b')).resolves.toBe('content of b');
  });

  it('uses a new connection for reads and writes after a close event', async () => {
    const store = await createSourceTempStore({ mode: 'indexeddb' }).ready();
    await put(store, 'a');
    await put(store, 'b');

    database.closeConnections({ notify: true });
    await put(store, 'c');

    expect(database.records.size).toBe(3);
    expect(await readText(store, 'a')).toBe('content of a');
    expect(await readText(store, 'b')).toBe('content of b');
  });

  it('reports a source as missing when its record cannot be read, and reads it again later', async () => {
    const store = await createSourceTempStore({ mode: 'indexeddb', reloadCacheTtlMs: 60 * 60 * 1000 }).ready();
    await put(store, 'a');
    // The blob cache holds one entry, so 'a' has to be read from the database.
    await put(store, 'b');

    database.failReads = true;
    await expect(store.getBlob('a')).resolves.toBeNull();
    expect(store.getStats()).toMatchObject({
      cacheMisses: 1,
      cacheReadFailures: 1,
      lastCacheMissReason: 'read-error',
      lastCacheReadFailure: 'Internal error',
    });

    database.failReads = false;
    expect(await readText(store, 'a')).toBe('content of a');
  });

  it('starts and keeps sources in memory when the database cannot be opened', async () => {
    database.canOpen = false;
    const store = createSourceTempStore({ mode: 'indexeddb' });

    await expect(store.ready()).resolves.toBe(store);
    await put(store, 'a');
    await put(store, 'b');

    expect(store.getStats().mode).toBe('memory');
    expect(await readText(store, 'a')).toBe('content of a');
    expect(await readText(store, 'b')).toBe('content of b');
  });
});

describe('source temp store without Web Crypto', () => {
  beforeEach(() => {
    // A plain-http page has randomness but no `subtle`.
    vi.stubGlobal('crypto', { getRandomValues: (bytes) => bytes });
  });

  it('keeps sources in memory when protection is requested', async () => {
    const store = await createSourceTempStore({ mode: 'indexeddb', protection: 'aes-gcm-session' }).ready();
    await put(store, 'a');
    await put(store, 'b');
    await store.promoteToIndexedDb();

    expect(store.getStats().mode).toBe('memory');
    expect(database.putCount).toBe(0);
    expect(await readText(store, 'a')).toBe('content of a');
    expect(await readText(store, 'b')).toBe('content of b');
  });

  it('still uses the database when the site has chosen protection none', async () => {
    const store = await createSourceTempStore({ mode: 'indexeddb', protection: 'none' }).ready();
    await put(store, 'a');

    expect(database.records.size).toBe(1);
  });
});

describe('source temp store promotion', () => {
  it('writes every source once when a promotion and a new source arrive together', async () => {
    const store = await createSourceTempStore({ mode: 'adaptive' }).ready();
    await put(store, 'a');
    await put(store, 'b');

    await Promise.all([store.promoteToIndexedDb(), put(store, 'c')]);

    expect(store.getStats().mode).toBe('indexeddb');
    expect(database.putCount).toBe(3);
    expect(await readText(store, 'a')).toBe('content of a');
    expect(await readText(store, 'c')).toBe('content of c');
  });
});

describe('source temp store after a failed promotion', () => {
  /** Two sources reach the threshold; the first is written, the second exceeds the quota. */
  async function storeWithFailedPromotion(options = {}) {
    database.maxRecords = 1;
    const store = await createSourceTempStore({
      mode: 'adaptive',
      switchToIndexedDbAboveSourceCount: 2,
      ...options,
    }).ready();
    await put(store, 'a');
    await put(store, 'b');
    expect(store.getStats().mode).toBe('memory');
    expect(database.putCount).toBe(2);
    return store;
  }

  it('does not write the earlier sources again for every later source', async () => {
    const store = await storeWithFailedPromotion();

    await put(store, 'c');
    await put(store, 'd');
    await put(store, 'e');

    expect(database.putCount).toBe(2);
    expect(await readText(store, 'a')).toBe('content of a');
    expect(await readText(store, 'e')).toBe('content of e');
  });

  it('leaves no records of the session in the database after cleanup', async () => {
    const store = await storeWithFailedPromotion();

    await store.cleanup();

    expect([...database.records.keys()]).toEqual([]);
  });

  it('does not describe the sources kept in memory as encrypted', async () => {
    const store = await storeWithFailedPromotion({ protection: 'aes-gcm-session' });

    expect(store.getMeta('a').encrypted).toBe(false);
    expect(store.getMeta('b').encrypted).toBe(false);
  });

  it('removes the records at cleanup when the first deletion failed', async () => {
    database.failNextDeletion = true;
    const store = await storeWithFailedPromotion();
    expect(database.failNextDeletion).toBe(false);
    expect(database.records.size).toBe(1);

    await store.cleanup();

    expect([...database.records.keys()]).toEqual([]);
  });
});

describe('source temp store records on disk', () => {
  const HOUR_MS = 60 * 60 * 1000;
  const openStore = (sessionId, options = {}) => createSourceTempStore({ mode: 'indexeddb', sessionId, ...options }).ready();
  const age = (id, ms) => { database.records.get(id).createdAt -= ms; };

  it('holds no readable content when protection is requested', async () => {
    const store = await openStore('one', { protection: 'aes-gcm-session' });
    await put(store, 'a');
    await put(store, 'b');

    const record = database.records.get('one::a');
    expect(record.encrypted).toBe(true);
    expect(new TextDecoder().decode(record.payload)).not.toContain('content of a');
    // The blob cache holds only the last source, so this read decrypts the record.
    expect(await readText(store, 'a')).toBe('content of a');
  });

  it('are removed by cleanup for that session only', async () => {
    const one = await openStore('one');
    const two = await openStore('two');
    await put(one, 'a');
    await put(two, 'a');

    await one.cleanup();

    expect([...database.records.keys()]).toEqual(['two::a']);
  });

  it('leaves old records in a session held by another tab until it releases its lock', async () => {
    const held = new Set();
    vi.stubGlobal('navigator', { locks: {
      async request(name, options, run) {
        if (options.ifAvailable && held.has(name)) return run(null);
        held.add(name);
        try { return await run({ name }); } finally { held.delete(name); }
      },
    } });
    const first = await openStore('active', { reloadCacheTtlMs: 48 * HOUR_MS });
    await put(first, 'a');
    age('active::a', 25 * HOUR_MS);
    await openStore('second');
    expect(database.records.has('active::a')).toBe(true);
    const reloaded = await openStore('active', { reloadCacheTtlMs: HOUR_MS });
    expect(await readText(reloaded, 'a')).toBeNull();
    expect(database.records.has('active::a')).toBe(true);
    expect(await readText(first, 'a')).toBe('content of a');
    await reloaded.cleanup();
    await first.cleanup();
    await openStore('third');
    expect(database.records.has('active::a')).toBe(false);
  });

  it('are removed at the next start when an earlier session left them and they are stale', async () => {
    await put(await openStore('abandoned'), 'a');
    await put(await openStore('recent'), 'a');
    age('abandoned::a', 25 * HOUR_MS);

    await openStore('new');

    expect([...database.records.keys()]).toEqual(['recent::a']);
  });

  it('expires late writes with the original encryption key on reload', async () => {
    const data = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value),
      removeItem: (key) => data.delete(key),
    });
    let now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
    try {
      const options = { reloadCacheTtlMs: HOUR_MS, protection: 'aes-gcm-session' };
      const first = await openStore('protected', options);
      await put(first, 'a');
      now += 55 * 60000;
      const second = await openStore('protected', options);
      await put(second, 'late');
      await second.touchIndexedDbRecord('late');
      await first.cleanup();
      await second.cleanup();
      now += 10 * 60000;
      const third = await openStore('protected', options);
      expect(database.records.has('protected::late')).toBe(false);
      expect(await readText(third, 'late')).toBeNull();
      expect(third.getStats().cacheReadFailures).toBe(0);
    } finally { clock.mockRestore(); }
  });

  it('can be reused by the reload cache until its time limit', async () => {
    const reload = { reloadCacheTtlMs: HOUR_MS };
    const before = await openStore('reload', reload);
    await put(before, 'expired');
    await put(before, 'valid');
    await before.cleanup();
    age('reload::expired', 2 * HOUR_MS);

    const after = await openStore('reload', reload);

    expect(await readText(after, 'expired')).toBeNull();
    expect(await readText(after, 'valid')).toBe('content of valid');
  });
});
