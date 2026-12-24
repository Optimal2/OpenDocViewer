// @vitest-environment node
/**
 * The page-asset store and a database connection that goes away while the viewer is open: a page
 * image that cannot be read is rendered again, and the database is opened again.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const log = vi.hoisted(() => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }));
vi.mock('../../logging/systemLogger.js', () => ({ default: log }));

import { createPageAssetStore } from '../pageAssetStore.js';

/** Every connection the store has opened, in order. They share one set of records. */
let connections;
let records;

function makeTransaction(connection) {
  const tx = {};
  const answer = (result, error = null) => {
    const request = { result, error };
    queueMicrotask(() => {
      if (error) {
        request.onerror?.();
        return;
      }
      request.onsuccess?.();
      // A transaction completes in a later task than its last request.
      setTimeout(() => tx.oncomplete?.(), 0);
    });
    return request;
  };
  tx.objectStore = () => ({
    put: (record) => {
      records.set(record.id, record);
      return answer(record.id);
    },
    get: (id) => answer(records.get(id), connection.readError),
    index: () => ({ openCursor: () => answer(null) }),
  });
  return tx;
}

function openConnection() {
  const connection = {
    readError: null,
    closed: false,
    transaction() {
      if (connection.closed) {
        throw Object.assign(new Error('The database connection is closing'), { name: 'InvalidStateError' });
      }
      return makeTransaction(connection);
    },
  };
  connections.push(connection);
  const request = { result: connection, error: null };
  queueMicrotask(() => request.onsuccess?.());
  return request;
}

const pageAsset = (assetKey) => ({
  assetKey,
  sourceKey: 'source-1',
  pageIndex: 0,
  variant: 'full',
  blob: new Blob([`image of ${assetKey}`], { type: 'image/png' }),
});

/** A store with two images whose blob cache only holds the second, so page-1 has to be read. */
async function openStoreWithTwoImages() {
  const store = createPageAssetStore({
    mode: 'indexeddb', protection: 'none', sessionId: 'test-session', blobCacheEntries: 1, reloadCacheTtlMs: 0,
  });
  await store.ready();
  await store.putAsset(pageAsset('page-1'));
  await store.putAsset(pageAsset('page-2'));
  expect(connections).toHaveLength(1);
  return store;
}

/** The text of an image, null when the store has none, or the reason when reading rejects. */
async function readText(store, assetKey) {
  try {
    const asset = await store.getAsset(assetKey);
    return asset ? await asset.blob.text() : null;
  } catch (error) {
    return `rejected: ${error.message}`;
  }
}

beforeEach(() => {
  connections = [];
  records = new Map();
  log.warn.mockClear();
  vi.stubGlobal('IDBKeyRange', { upperBound: (value) => value, only: (value) => value });
  vi.stubGlobal('indexedDB', { open: openConnection });
});
afterEach(() => vi.unstubAllGlobals());

it('reports a page image as missing when its record cannot be read', async () => {
  const store = await openStoreWithTwoImages();
  connections[0].readError = new Error('read failed');

  expect(await readText(store, 'page-1')).toBeNull();
  expect(log.warn).toHaveBeenCalledTimes(1);
});

it('opens the database again when the connection turns out to be closed', async () => {
  const store = await openStoreWithTwoImages();
  connections[0].closed = true;

  expect(await readText(store, 'page-1')).toBe('image of page-1');
  expect(connections).toHaveLength(2);
});

it('opens the database once when several reads meet the closed connection', async () => {
  const store = await openStoreWithTwoImages();
  connections[0].closed = true;

  const texts = await Promise.all([readText(store, 'page-1'), readText(store, 'page-1')]);

  expect(texts).toEqual(['image of page-1', 'image of page-1']);
  expect(connections).toHaveLength(2);
});

it('opens the database again after the browser has closed the connection', async () => {
  const store = await openStoreWithTwoImages();
  connections[0].onclose?.();

  expect(await readText(store, 'page-1')).toBe('image of page-1');
  expect(connections).toHaveLength(2);
});
