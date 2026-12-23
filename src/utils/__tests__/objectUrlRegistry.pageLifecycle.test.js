// File: src/utils/__tests__/objectUrlRegistry.pageLifecycle.test.js
/**
 * Tracked object URLs stay valid for as long as the page can still be shown: `beforeunload` is
 * only a request to leave, and a persisted `pagehide` puts the page in the back/forward cache.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

let page;
let registry;

beforeEach(async () => {
  // The registry installs its listeners once per module instance, on the global object.
  page = new EventTarget();
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.stubGlobal('removeEventListener', page.removeEventListener.bind(page));
  vi.resetModules();
  registry = await import('../objectUrlRegistry.js');
});
afterEach(() => {
  registry.revokeAllTrackedObjectUrls();
  vi.unstubAllGlobals();
});

it('keeps tracked URLs after a beforeunload that does not end the page', () => {
  const url = registry.createTrackedObjectUrl(new Blob(['page']));
  page.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  expect(registry.isTrackedObjectUrl(url)).toBe(true);
});

it('keeps tracked URLs when the page is put in the back/forward cache', () => {
  const url = registry.createTrackedObjectUrl(new Blob(['page']));
  page.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }));
  expect(registry.isTrackedObjectUrl(url)).toBe(true);

  // The page was shown again and now ends.
  page.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: false }));
  expect(registry.isTrackedObjectUrl(url)).toBe(false);
});
