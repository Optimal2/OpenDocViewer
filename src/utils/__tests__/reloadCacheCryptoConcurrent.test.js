// File: src/utils/__tests__/reloadCacheCryptoConcurrent.test.js
// @vitest-environment node
/**
 * Two callers that ask for the same session's key while none is stored end up with one key.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { getReloadCacheAesKey } from '../reloadCacheCrypto.js';

/** The part of the Storage interface the module uses. */
class MemoryStorage {
  constructor() { this.entries = new Map(); }
  get length() { return this.entries.size; }
  key(index) { return [...this.entries.keys()][index] ?? null; }
  getItem(name) { return this.entries.get(name) ?? null; }
  setItem(name, value) { this.entries.set(name, String(value)); }
  removeItem(name) { this.entries.delete(name); }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', new MemoryStorage());
  vi.stubGlobal('sessionStorage', new MemoryStorage());
});
afterEach(() => vi.unstubAllGlobals());

it('gives two simultaneous callers keys that can read each other\'s data', async () => {
  const [first, second] = await Promise.all([
    getReloadCacheAesKey('current', 60000, 'source'),
    getReloadCacheAesKey('current', 60000, 'source'),
  ]);
  const iv = new Uint8Array(12);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, first, new Uint8Array([1, 2, 3]));

  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, second, encrypted)
    .then((bytes) => [...new Uint8Array(bytes)], () => 'unreadable');

  expect(decrypted).toEqual([1, 2, 3]);
});
