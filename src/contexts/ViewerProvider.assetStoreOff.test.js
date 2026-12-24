// File: src/contexts/ViewerProvider.assetStoreOff.test.js
/**
 * A session with the page-asset store turned off: the page images an earlier session left in the
 * browser database are removed once they are old, and newer ones, which another tab may use, stay.
 * The same goes for the reload-cache keys in the browser storage when both reload caches are off.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => ({ states: [], logInfo: null }));
// Same deterministic harness as ViewerProvider.test.js: provider callbacks run with direct
// state/ref updates and without effects. The page-asset store is the real one.
vi.mock('react', async (original) => ({
  ...await original(),
  useState: (initial) => {
    const slot = harness.states.length;
    harness.states.push(typeof initial === 'function' ? initial() : initial);
    return [harness.states[slot], (next) => { harness.states[slot] = typeof next === 'function' ? next(harness.states[slot]) : next; }];
  },
  useRef: (current) => ({ current }), useCallback: (fn) => fn, useMemo: (fn) => fn(), useEffect: () => {},
}));
vi.mock('../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: (...args) => harness.logInfo(...args), warn: () => {}, error: () => {} },
}));
vi.mock('../utils/pageAssetRenderer.js', () => ({ createPageAssetRenderer: () => ({ updateConfig: () => {}, dispose: async () => {} }) }));
vi.mock('../utils/sourceTempStore.js', () => ({ createSourceTempStore: () => ({ ready: async () => {}, cleanup: async () => {}, getStats: () => ({}) }) }));

import { ViewerProvider } from './ViewerProvider.jsx';
import { getDocumentLoadingConfig } from '../utils/documentLoadingConfig.js';

const STALE_AFTER_MS = 60 * 60 * 1000;

/** The page image records in the database, by id. */
let records;
let closeConnection;

/** A transaction whose index cursor walks the records up to a value and can delete them. */
function makeTransaction() {
  const tx = {
    objectStore: () => ({
      index: (field) => ({
        openCursor: (upperBound) => {
          const ids = [...records.values()].filter((record) => record[field] <= upperBound).map((record) => record.id);
          const request = { result: null };
          const step = () => queueMicrotask(() => {
            const id = ids.shift();
            request.result = id === undefined ? null : { delete: () => records.delete(id), continue: step };
            request.onsuccess();
            // A transaction completes in a later task than its last request.
            if (id === undefined) setTimeout(() => tx.oncomplete(), 0);
          });
          step();
          return request;
        },
      }),
    }),
  };
  return tx;
}

beforeEach(() => {
  harness.states = [];
  harness.logInfo = vi.fn();
  records = new Map();
  closeConnection = vi.fn();
  vi.stubGlobal('IDBKeyRange', { upperBound: (value) => value });
  vi.stubGlobal('indexedDB', {
    open: () => {
      const request = { result: { transaction: makeTransaction, close: closeConnection } };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

it('removes old page images from the database when the page-asset store is off, and keeps newer ones', async () => {
  const now = Date.now();
  records.set('old', { id: 'old', createdAt: now - 2 * STALE_AFTER_MS });
  records.set('recent', { id: 'recent', createdAt: now });
  const api = ViewerProvider({ children: null }).props.value;

  await api.initializeDocumentSession({
    config: getDocumentLoadingConfig({ documentLoading: { assetStore: { enabled: false, staleSessionTtlMs: STALE_AFTER_MS } } }),
  });

  // The session does not wait for the removal, which ends by closing its connection.
  await vi.waitFor(() => expect(closeConnection).toHaveBeenCalledTimes(1));
  expect([...records.keys()]).toEqual(['recent']);
  expect(harness.logInfo).toHaveBeenCalledWith('Initialized document session', expect.objectContaining({ assetMode: 'disabled' }));
});

it('removes expired reload-cache keys at a session start with both reload caches off', async () => {
  const prefix = 'OpenDocViewer.reloadCacheKey.v1';
  const now = Date.now();
  const entries = new Map([
    [`${prefix}:asset:expired`, JSON.stringify({ expiresAt: now - 1000, key: 'AA==' })],
    [`${prefix}:asset:valid`, JSON.stringify({ expiresAt: now + STALE_AFTER_MS, key: 'AA==' })],
    ['other.setting', 'kept'],
  ]);
  vi.stubGlobal('localStorage', {
    get length() { return entries.size; },
    key: (index) => [...entries.keys()][index] ?? null,
    getItem: (name) => entries.get(name) ?? null,
    setItem: (name, value) => { entries.set(name, String(value)); },
    removeItem: (name) => { entries.delete(name); },
  });
  const api = ViewerProvider({ children: null }).props.value;

  await api.initializeDocumentSession({
    config: getDocumentLoadingConfig({ documentLoading: { sourceStore: { reloadCacheTtlMs: 0 }, assetStore: { reloadCacheTtlMs: 0, enabled: false } } }),
  });

  expect([...entries.keys()]).toEqual([`${prefix}:asset:valid`, 'other.setting']);
  // The page image removal ends before the stubs are taken away.
  await vi.waitFor(() => expect(closeConnection).toHaveBeenCalledTimes(1));
});
