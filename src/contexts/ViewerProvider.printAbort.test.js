// File: src/contexts/ViewerProvider.printAbort.test.js
/** A print or PDF that is cancelled while its pages are collected: no further page is rendered. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const harness = vi.hoisted(() => ({ states: [], renderer: null }));
// Same deterministic harness as ViewerProvider.printLease.test.js.
vi.mock('react', async (original) => ({
  ...await original(),
  useState: (initial) => {
    const slot = harness.states.length;
    harness.states.push(typeof initial === 'function' ? initial() : initial);
    return [harness.states[slot], (next) => { harness.states[slot] = typeof next === 'function' ? next(harness.states[slot]) : next; }];
  },
  useRef: (current) => ({ current }), useCallback: (fn) => fn, useMemo: (fn) => fn(), useEffect: () => {},
}));
vi.mock('../utils/pageAssetRenderer.js', () => ({ createPageAssetRenderer: () => harness.renderer }));
vi.mock('../utils/sourceTempStore.js', () => ({ createSourceTempStore: () => ({ ready: async () => {}, dispose: async () => {}, getStats: () => ({}) }) }));
vi.mock('../utils/pageAssetStore.js', () => ({ createPageAssetStore: () => ({
  ready: async () => {}, dispose: async () => {}, getStats: () => ({}), getAsset: async () => null, putAsset: async () => {},
}) }));
import { ViewerProvider } from './ViewerProvider.jsx';
import { getDocumentLoadingConfig } from '../utils/documentLoadingConfig.js';
import { isTrackedObjectUrl } from '../utils/objectUrlRegistry.js';

let api;
let controller;
let createUrl;

/** Three pages that are not in memory; the print is cancelled while the first one is rendered. */
beforeEach(async () => {
  harness.states = [];
  controller = new AbortController();
  harness.renderer = {
    updateConfig: vi.fn(),
    dispose: async () => {},
    renderPageAsset: vi.fn(async () => {
      controller.abort();
      return { blob: new Blob(['raster']), width: 100, height: 140 };
    }),
  };
  api = ViewerProvider({ children: null }).props.value;
  await api.initializeDocumentSession({ config: getDocumentLoadingConfig({}) });
  api.registerSourceDescriptor({ sourceKey: 'pdf', fileExtension: 'pdf', fileIndex: 0 });
  for (const pageIndex of [0, 1, 2]) {
    api.insertPageAtIndex({ sourceKey: 'pdf', pageIndex, fileExtension: 'pdf', status: 0 }, pageIndex);
  }
  createUrl = vi.spyOn(URL, 'createObjectURL');
});
afterEach(async () => {
  createUrl.mockRestore();
  await api.disposeDocumentSession();
});

const collect = () => api.getPrintablePageUrls([0, 1, 2], { signal: controller.signal }).then(() => null, (error) => error);

it('renders no further page and rejects with an AbortError when it is cancelled', async () => {
  const error = await collect();
  expect(error?.name).toBe('AbortError');
  expect(harness.renderer.renderPageAsset).toHaveBeenCalledTimes(1);
});

it('keeps no page URL from a cancelled collection', async () => {
  await collect();
  const urls = createUrl.mock.results.map(({ value }) => value);
  expect(urls).toHaveLength(1);
  expect(urls.filter((url) => isTrackedObjectUrl(url))).toEqual([]);
});
