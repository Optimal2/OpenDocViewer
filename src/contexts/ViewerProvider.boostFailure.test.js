// File: src/contexts/ViewerProvider.boostFailure.test.js
/**
 * A resolution boost whose render fails leaves the page as it was: the ordinary raster stays
 * displayed, the page is not marked as failed and it can still be printed.
 */
import { beforeEach, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => ({ states: [], renderer: null }));
// Same deterministic harness as ViewerProvider.test.js.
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
import { resolvePdfViewportResolution } from '../utils/pdfResolution.js';
import { getPdfResolutionInputs } from '../utils/pdfResolutionRuntime.js';
import { isTrackedObjectUrl } from '../utils/objectUrlRegistry.js';

beforeEach(() => { harness.states = []; });

async function setup() {
  const config = getDocumentLoadingConfig({ documentLoading: {
    render: { pdfResolution: { mode: 'fixed', fixedScale: 2 }, thumbnailSourceStrategy: 'dedicated' },
    assetStore: { persistFullPagesInBackground: false },
  } });
  const viewport = { width: 595, height: 842 };
  const resolve = (options) => resolvePdfViewportResolution(viewport, getPdfResolutionInputs(config.render, options));
  harness.renderer = {
    updateConfig: () => {}, dispose: async () => {},
    resolvePdfPageResolution: async (_page, options) => resolve(options),
    renderPageAsset: vi.fn(async (_page, options) => ({
      blob: new Blob(['raster']), width: 1190, height: 1684, pdfResolution: resolve(options),
    })),
  };
  const api = ViewerProvider({ children: null }).props.value;
  await api.initializeDocumentSession({ config });
  api.registerSourceDescriptor({ sourceKey: 'pdf', fileExtension: 'pdf', fileIndex: 0 });
  api.insertPageAtIndex({ sourceKey: 'pdf', pageIndex: 0, fileExtension: 'pdf', status: 0 }, 0);
  return api;
}

const currentPage = () => harness.states.find((state) => Array.isArray(state) && state[0]?.sourceKey === 'pdf')[0];

it('keeps the displayed page usable and printable when the boosted render fails', async () => {
  const api = await setup();
  const original = await api.ensurePageAsset(0, 'full');
  try {
    expect(currentPage()).toMatchObject({ status: 1, fullSizeStatus: 1, fullSizeUrl: original });
    harness.renderer.renderPageAsset.mockRejectedValueOnce(new Error('canvas allocation failed'));

    expect(await api.enhancePdfPageResolution(0)).toBe(false);
    expect(harness.renderer.renderPageAsset).toHaveBeenCalledTimes(2);

    expect(isTrackedObjectUrl(original)).toBe(true);
    expect(currentPage()).toMatchObject({ status: 1, fullSizeStatus: 1, fullSizeUrl: original });
    expect(await api.getPrintablePageUrls([0])).toEqual([original]);
  } finally {
    await api.disposeDocumentSession();
  }
});
