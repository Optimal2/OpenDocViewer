// File: src/contexts/ViewerProvider.boostEviction.test.js
/**
 * A resolution boost that fails after the page's ordinary image was evicted from the cache: the
 * page has not failed, and whoever waits for its image gets an ordinary render. A failed ordinary
 * render is not repeated for whoever waited for it.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

/** `deferred`: null applies state updates at once, an array collects them like React between renders. */
const harness = vi.hoisted(() => ({ states: [], renderer: null, deferred: null }));
// Same deterministic harness as ViewerProvider.test.js, with updates that can be held back.
vi.mock('react', async (original) => ({
  ...await original(),
  useState: (initial) => {
    const slot = harness.states.length;
    harness.states.push(typeof initial === 'function' ? initial() : initial);
    return [harness.states[slot], (next) => {
      const apply = () => { harness.states[slot] = typeof next === 'function' ? next(harness.states[slot]) : next; };
      if (harness.deferred) harness.deferred.push(apply);
      else apply();
    }];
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
import { resolvePdfViewportResolution } from '../utils/pdfResolution.js';
import { getPdfResolutionInputs } from '../utils/pdfResolutionRuntime.js';

let api;

const pageAt = (index) => harness.states.find((state) => Array.isArray(state) && state[0]?.sourceKey === 'pdf')[index];

/**
 * Render page 1, start its boost and render page 2 meanwhile, which evicts page 1's image.
 * @returns {Promise<{ boost: Promise<boolean>, failBoost: function(): void }>}
 */
async function evictDuringBoost() {
  const config = getDocumentLoadingConfig({ documentLoading: {
    mode: 'auto',
    render: {
      pdfResolution: { mode: 'fixed', fixedScale: 2 },
      thumbnailSourceStrategy: 'dedicated',
      fullPageCacheLimit: 1,
      // The boost waits in the renderer while the other page is rendered.
      maxConcurrentMainThreadRenders: 4,
    },
    assetStore: { persistFullPagesInBackground: false },
  } });
  expect(config.render.fullPageCacheLimit).toBe(1);
  const viewport = { width: 595, height: 842 };
  const resolve = (options) => resolvePdfViewportResolution(viewport, getPdfResolutionInputs(config.render, options));
  let failBoost;
  let boostStarted;
  const started = new Promise((done) => { boostStarted = done; });
  harness.renderer = {
    updateConfig: () => {}, dispose: async () => {},
    resolvePdfPageResolution: async (_page, options) => resolve(options),
    // Only the boost asks for a scale of its own.
    renderPageAsset: (_page, options) => {
      if (options.fullPageScale) {
        boostStarted();
        return new Promise((_done, reject) => { failBoost = () => reject(new Error('canvas allocation failed')); });
      }
      return Promise.resolve({ blob: new Blob(['raster']), width: 1190, height: 1684, pdfResolution: resolve(options) });
    },
  };
  api = ViewerProvider({ children: null }).props.value;
  await api.initializeDocumentSession({ config });
  api.registerSourceDescriptor({ sourceKey: 'pdf', fileExtension: 'pdf', fileIndex: 0 });
  api.insertPagesAtIndex([0, 1].map((pageIndex) => ({ sourceKey: 'pdf', pageIndex, fileExtension: 'pdf', status: 0 })), 0);

  await api.ensurePageAsset(0, 'full');
  const boost = api.enhancePdfPageResolution(0);
  await started;
  await api.ensurePageAsset(1, 'full');
  expect(pageAt(0)).toMatchObject({ status: 1, fullSizeStatus: 0, fullSizeUrl: '' });
  return { boost, failBoost };
}

/** Apply the held-back state updates and stop holding them back. */
function applyDeferredUpdates() {
  const updates = harness.deferred || [];
  harness.deferred = null;
  for (const apply of updates) apply();
}

beforeEach(() => { harness.states = []; harness.deferred = null; });
afterEach(async () => {
  applyDeferredUpdates();
  await api.disposeDocumentSession();
});

it('leaves an evicted page ready to be rendered and printed when its boost fails', async () => {
  const { boost, failBoost } = await evictDuringBoost();

  failBoost();
  expect(await boost).toBe(false);

  expect(pageAt(0)).toMatchObject({ status: 1, fullSizeStatus: 0 });
  const [printable] = await api.getPrintablePageUrls([0]);
  expect(printable).toMatch(/^blob:/);
  const url = await api.ensurePageAsset(0, 'full');
  expect(url).toMatch(/^blob:/);
  expect(pageAt(0)).toMatchObject({ status: 1, fullSizeStatus: 1, fullSizeUrl: url });
});

it('gives a caller that waited during the failed boost the ordinary image', async () => {
  const { boost, failBoost } = await evictDuringBoost();
  const waiting = api.ensurePageAsset(0, 'full');

  failBoost();
  expect(await boost).toBe(false);
  const url = await waiting;

  expect(url).toEqual(expect.stringMatching(/^blob:/));
  expect(pageAt(0)).toMatchObject({ status: 1, fullSizeStatus: 1, fullSizeUrl: url });
});

it('does not repeat a failed ordinary render for a caller that waited for it', async () => {
  const renderPageAsset = vi.fn(async () => { throw new Error('the page cannot be decoded'); });
  harness.renderer = { updateConfig: () => {}, dispose: async () => {}, renderPageAsset };
  api = ViewerProvider({ children: null }).props.value;
  await api.initializeDocumentSession({ config: getDocumentLoadingConfig({ documentLoading: {
    render: { thumbnailSourceStrategy: 'dedicated' },
  } }) });
  api.registerSourceDescriptor({ sourceKey: 'pdf', fileExtension: 'png', fileIndex: 0 });
  api.insertPagesAtIndex([{ sourceKey: 'pdf', pageIndex: 0, fileExtension: 'png', status: 0 }], 0);

  // The failed status is not visible to the waiting caller until React has applied the update.
  harness.deferred = [];
  const urls = await Promise.all([api.ensurePageAsset(0, 'full'), api.ensurePageAsset(0, 'full')]);

  expect(urls).toEqual([null, null]);
  expect(renderPageAsset).toHaveBeenCalledTimes(1);
  applyDeferredUpdates();
  expect(pageAt(0)).toMatchObject({ status: -1, fullSizeStatus: -1 });
});
