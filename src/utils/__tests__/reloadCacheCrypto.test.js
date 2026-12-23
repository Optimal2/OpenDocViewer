// File: src/utils/__tests__/reloadCacheCrypto.test.js
// @vitest-environment node
/**
 * Reload-cache keys: asking for one session's key removes the expired keys of other sessions and
 * leaves everything else in the storage alone.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { getReloadCacheAesKey } from '../reloadCacheCrypto.js';

const PREFIX = 'OpenDocViewer.reloadCacheKey.v1';

/** The part of the Storage interface the module uses. */
class MemoryStorage {
  constructor() { this.entries = new Map(); }
  get length() { return this.entries.size; }
  key(index) { return [...this.entries.keys()][index] ?? null; }
  getItem(name) { return this.entries.get(name) ?? null; }
  setItem(name, value) { this.entries.set(name, String(value)); }
  removeItem(name) { this.entries.delete(name); }
}

let local;

beforeEach(() => {
  local = new MemoryStorage();
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', new MemoryStorage());
});
afterEach(() => vi.unstubAllGlobals());

it('removes the expired keys of other sessions and keeps the valid ones', async () => {
  const now = Date.now();
  local.setItem(`${PREFIX}:source:expired-1`, JSON.stringify({ expiresAt: now - 1000, key: 'AA==' }));
  local.setItem(`${PREFIX}:source:expired-2`, JSON.stringify({ expiresAt: now - 1000, key: 'AA==' }));
  local.setItem(`${PREFIX}:asset:valid`, JSON.stringify({ expiresAt: now + 60000, key: 'AA==' }));
  local.setItem('another-setting', 'kept');

  await getReloadCacheAesKey('current', 60000, 'source');

  expect([...local.entries.keys()].sort()).toEqual([
    `${PREFIX}:asset:valid`,
    `${PREFIX}:source:current`,
    'another-setting',
  ].sort());
});
