// @vitest-environment node
// File: src/utils/__tests__/pageAssetStoreFallback.test.js
/**
 * The page-asset store stays in memory when the browser cannot provide the requested storage:
 * no Web Crypto for `aes-gcm-session`, or an IndexedDB database that does not open.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const log = vi.hoisted(() => ({
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
}));
vi.mock('../../logging/systemLogger.js', () => ({ default: log }));

import { createPageAssetStore } from '../pageAssetStore.js';

/**
 * The small part of IndexedDB the store uses. Records end up in `records`, keyed by id.
 * `writeError` applies from write number `failFromWrite` on.
 * @param {{ openError?: Error, writeError?: Error, failFromWrite?: number }=} options
 */
function createIndexedDbStub({ openError, writeError, failFromWrite = 1 } = {}) {
  const records = new Map();
  const writes = { count: 0 };

  function makeTransaction() {
    const tx = {};
    const succeed = (result) => {
      const request = { result };
      queueMicrotask(() => {
        request.onsuccess?.();
        // A transaction completes in a later task than its last request.
        setTimeout(() => tx.oncomplete?.(), 0);
      });
      return request;
    };
    tx.objectStore = () => ({
      put: (record) => {
        writes.count += 1;
        if (writeError && writes.count >= failFromWrite) {
          const request = { error: writeError };
          queueMicrotask(() => request.onerror?.());
          return request;
        }
        records.set(record.id, record);
        return succeed(record.id);
      },
      get: (id) => succeed(records.get(id)),
      index: (name) => ({
        openCursor: (sessionId) => (name === 'sessionId' ? openSessionCursor(sessionId) : succeed(null)),
      }),
    });

    /** Step through the records of one session; the transaction completes after the last step. */
    function openSessionCursor(sessionId) {
      const ids = [...records.values()].filter((record) => record.sessionId === sessionId).map(({ id }) => id);
      const request = {};
      const step = () => queueMicrotask(() => {
        const id = ids.shift();
        request.result = id === undefined
          ? null
          : { delete: () => { records.delete(id); }, continue: step };
        request.onsuccess?.();
        if (id === undefined) setTimeout(() => tx.oncomplete?.(), 0);
      });
      step();
      return request;
    }
    return tx;
  }

  const indexedDB = {
    open: () => {
      const request = { result: { transaction: makeTransaction }, error: openError || null };
      queueMicrotask(() => {
        if (openError) request.onerror?.();
        else request.onsuccess?.();
      });
      return request;
    },
  };
  return { indexedDB, records, writes };
}

function pageAsset() {
  return {
    assetKey: 'page-1',
    sourceKey: 'source-1',
    pageIndex: 0,
    variant: 'full',
    blob: new Blob(['page image'], { type: 'image/png' }),
  };
}

async function readBack(store) {
  const asset = await store.getAsset('page-1');
  return asset ? asset.blob.text() : null;
}

beforeEach(() => {
  Object.values(log).forEach((fn) => fn.mockClear());
  vi.stubGlobal('IDBKeyRange', { upperBound: (value) => value, only: (value) => value });
});
afterEach(() => vi.unstubAllGlobals());

describe('page-asset store without Web Crypto', () => {
  let records;

  beforeEach(() => {
    const stub = createIndexedDbStub();
    records = stub.records;
    vi.stubGlobal('indexedDB', stub.indexedDB);
    // A plain-http page has randomness but no `subtle`.
    vi.stubGlobal('crypto', { getRandomValues: (bytes) => bytes });
  });

  it('keeps page images in memory in indexeddb mode and logs a warning', async () => {
    const store = createPageAssetStore({
      mode: 'indexeddb', protection: 'aes-gcm-session', sessionId: 'test-session',
    });
    await store.ready();
    await store.putAsset(pageAsset());

    expect([...records.values()]).toEqual([]);
    expect(await readBack(store)).toBe('page image');
    expect(log.warn).toHaveBeenCalled();
  });

  it('keeps page images in memory when a memory-mode store is asked to promote', async () => {
    const store = createPageAssetStore({
      mode: 'memory', protection: 'aes-gcm-session', sessionId: 'test-session',
    });
    await store.ready();
    await store.putAsset(pageAsset());
    await store.promoteToIndexedDb();

    expect([...records.values()]).toEqual([]);
    expect(await readBack(store)).toBe('page image');
  });

  // Control: passes before and after the fix.
  it('still uses IndexedDB when the site has chosen protection none', async () => {
    const store = createPageAssetStore({
      mode: 'indexeddb', protection: 'none', sessionId: 'test-session',
    });
    await store.ready();
    await store.putAsset(pageAsset());

    expect(records.size).toBe(1);
    expect(await readBack(store)).toBe('page image');
  });
});

describe('page-asset store without IndexedDB', () => {
  it('logs a warning when IndexedDB was requested', () => {
    vi.stubGlobal('indexedDB', undefined);
    const store = createPageAssetStore({ mode: 'indexeddb', protection: 'none', sessionId: 'test-session' });

    expect(store.getStats().mode).toBe('memory');
    expect(log.warn).toHaveBeenCalledTimes(1);
  });
});

describe('page-asset store with a database that does not open', () => {
  it('becomes ready in memory mode and serves page images from there', async () => {
    const { indexedDB, records } = createIndexedDbStub({ openError: new Error('open refused') });
    vi.stubGlobal('indexedDB', indexedDB);
    const store = createPageAssetStore({
      mode: 'indexeddb', protection: 'aes-gcm-session', sessionId: 'test-session',
    });

    const outcome = await store.ready().then(() => 'ready', (error) => `rejected: ${error.message}`);

    expect(outcome).toBe('ready');
    expect(store.getStats().mode).toBe('memory');
    await store.putAsset(pageAsset());
    expect(await readBack(store)).toBe('page image');
    expect(records.size).toBe(0);
  });
});

describe('page-asset store with a database that refuses writes', () => {
  const writeError = new Error('quota exceeded');

  it('keeps a page image in memory when its write fails', async () => {
    vi.stubGlobal('indexedDB', createIndexedDbStub({ writeError }).indexedDB);
    const store = createPageAssetStore({
      mode: 'indexeddb', protection: 'none', sessionId: 'test-session', blobCacheEntries: 1,
    });
    await store.ready();

    await store.putAsset(pageAsset());
    // The blob cache holds one entry, so the first image has to come from the store itself.
    await store.putAsset({ ...pageAsset(), assetKey: 'page-2' });

    expect(await readBack(store)).toBe('page image');
  });

  it('does not repeat a failed promotion for every later page image', async () => {
    const stub = createIndexedDbStub({ writeError });
    vi.stubGlobal('indexedDB', stub.indexedDB);
    const store = createPageAssetStore({ mode: 'memory', protection: 'none', sessionId: 'test-session' });
    await store.ready();
    await store.putAsset(pageAsset());

    await store.promoteToIndexedDb();
    await store.putAsset({ ...pageAsset(), assetKey: 'page-2' });

    expect(stub.writes.count).toBe(1);
    expect(store.getStats().mode).toBe('memory');
    expect(await readBack(store)).toBe('page image');
  });

  it('removes the records a promotion had written before it failed', async () => {
    const stub = createIndexedDbStub({ writeError, failFromWrite: 2 });
    vi.stubGlobal('indexedDB', stub.indexedDB);
    const store = createPageAssetStore({
      mode: 'memory', protection: 'none', sessionId: 'test-session', reloadCacheTtlMs: 0,
    });
    await store.ready();
    await store.putAsset(pageAsset());
    await store.putAsset({ ...pageAsset(), assetKey: 'page-2', blob: new Blob(['second image']) });

    await store.promoteToIndexedDb();

    expect(stub.writes.count).toBe(2);
    expect([...stub.records.keys()]).toEqual([]);
    expect(await readBack(store)).toBe('page image');
    expect(await (await store.getAsset('page-2')).blob.text()).toBe('second image');
  });
});

describe('page-asset store cleanup', () => {
  it('removes the records of its own session only', async () => {
    const stub = createIndexedDbStub();
    vi.stubGlobal('indexedDB', stub.indexedDB);
    stub.records.set('other', { id: 'other', sessionId: 'other-session' });
    const store = createPageAssetStore({
      mode: 'indexeddb', protection: 'none', sessionId: 'test-session', reloadCacheTtlMs: 0,
    });
    await store.ready();
    await store.putAsset(pageAsset());
    await store.putAsset({ ...pageAsset(), assetKey: 'page-2' });
    expect(stub.records.size).toBe(3);

    await store.cleanup();

    expect([...stub.records.keys()]).toEqual(['other']);
  });
});
