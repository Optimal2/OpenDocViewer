// File: src/contexts/ViewerProvider.sourcePages.test.js
/**
 * Several files in one session: the renderer is asked for the page inside its own file, not for the
 * position in the session, and each page has its own place in the page image store.
 */
import { beforeEach, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => ({ states: [], assets: new Map(), renderer: null }));
// Same deterministic harness as ViewerProvider.test.js: provider callbacks run with direct
// state/ref updates and without effects.
vi.mock('react', async (original) => ({
  ...await original(),
  useState: (initial) => {
    const slot = harness.states.length;
    harness.states.push(typeof initial === 'function' ? initial() : initial);
    return [harness.states[slot], (next) => { harness.states[slot] = typeof next === 'function' ? next(harness.states[slot]) : next; }];
  },
  useRef: (current) => ({ current }), useCallback: (fn) => fn, useMemo: (fn) => fn(), useEffect: () => {},
}));
vi.mock('../logging/systemLogger.js', () => ({ default: { debug() {}, info() {}, warn() {}, error() {} } }));
vi.mock('../utils/pageAssetRenderer.js', () => ({ createPageAssetRenderer: () => harness.renderer }));
vi.mock('../utils/sourceTempStore.js', () => ({ createSourceTempStore: () => ({ ready: async () => {}, cleanup: async () => {}, getStats: () => ({}) }) }));
vi.mock('../utils/pageAssetStore.js', () => ({ createPageAssetStore: () => ({
  ready: async () => {}, cleanup: async () => {}, getStats: () => ({}),
  getAsset: async (key) => harness.assets.get(key) || null,
  putAsset: async (entry) => { harness.assets.set(entry.assetKey, { blob: entry.blob, meta: entry }); },
}) }));

import { ViewerProvider } from './ViewerProvider.jsx';
import { getDocumentLoadingConfig } from '../utils/documentLoadingConfig.js';
import { revokeTrackedObjectUrl } from '../utils/objectUrlRegistry.js';

/** The width the fake renderer gives a page, so that an image can be told from another. */
const widthOf = (pageIndex) => 10 * (pageIndex + 1);

beforeEach(() => {
  harness.states = [];
  harness.assets.clear();
  harness.renderer = {
    updateConfig: () => {},
    dispose: async () => {},
    renderPageAsset: vi.fn(async ({ pageIndex }) => ({
      blob: new Blob([`page ${pageIndex}`]), width: widthOf(pageIndex), height: 5, mimeType: 'image/png',
    })),
  };
});

/** Open a session with these TIFF files of two pages each. */
async function openFiles(sourceKeys) {
  const api = ViewerProvider({ children: null }).props.value;
  await api.initializeDocumentSession({ config: getDocumentLoadingConfig({ documentLoading: {
    render: { thumbnailSourceStrategy: 'dedicated' },
    assetStore: { persistFullPagesInBackground: false },
  } }) });
  sourceKeys.forEach((sourceKey, fileIndex) => {
    api.registerSourceDescriptor({ sourceKey, fileExtension: 'tiff', fileIndex, pageCount: 2 });
    api.insertPagesAtIndex(
      [0, 1].map((pageIndex) => ({ sourceKey, fileIndex, pageIndex, fileExtension: 'tiff', status: 1 })),
      fileIndex * 2
    );
  });
  return api;
}

/** The pages are the provider's first state. */
const pageWidths = () => harness.states[0].map((page) => page.realWidth);

it('asks the renderer for the page inside its own file', async () => {
  const api = await openFiles(['first', 'second']);
  for (const position of [0, 1, 2, 3]) await api.ensurePageAsset(position, 'full');

  expect(harness.renderer.renderPageAsset.mock.calls.map(([descriptor]) => [descriptor.sourceKey, descriptor.pageIndex]))
    .toEqual([['first', 0], ['first', 1], ['second', 0], ['second', 1]]);
  await api.disposeDocumentSession();
});

it('stores and restores each page of a file as itself', async () => {
  const api = await openFiles(['first']);
  await api.ensurePageAsset(0, 'full');
  const url = await api.ensurePageAsset(1, 'full');
  expect(pageWidths()).toEqual([widthOf(0), widthOf(1)]);

  // The image is gone from memory, so the page comes back from the store without a new render.
  revokeTrackedObjectUrl(url);
  expect(await api.ensurePageAsset(1, 'full')).not.toBe(url);
  expect(pageWidths()).toEqual([widthOf(0), widthOf(1)]);
  expect(harness.renderer.renderPageAsset).toHaveBeenCalledTimes(2);
  await api.disposeDocumentSession();
});
