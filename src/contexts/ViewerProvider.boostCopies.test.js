// File: src/contexts/ViewerProvider.boostCopies.test.js
/**
 * The same PDF listed twice in a session has the same source key both times. The resolution boost
 * belongs to one page of the session: boosting it leaves the other copy's page to be boosted.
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
import { readPdfResolutionBoostStatus } from '../utils/pdfResolutionBoost.js';
import { getPdfResolutionInputs } from '../utils/pdfResolutionRuntime.js';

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
  for (const allPagesIndex of [0, 1]) {
    api.insertPageAtIndex({ sourceKey: 'pdf', pageIndex: 0, allPagesIndex, fileExtension: 'pdf', status: 0 }, allPagesIndex);
  }
  return api;
}

const statuses = () => {
  const pages = harness.states.find((state) => Array.isArray(state) && state[0]?.sourceKey === 'pdf');
  const boostState = harness.states.find((state) => state?.boostedKeys);
  return pages.map((page) => readPdfResolutionBoostStatus(page, boostState));
};

it('boosts the page of each copy of the same document on its own', async () => {
  const api = await setup();
  try {
    const originals = [await api.ensurePageAsset(0, 'full'), await api.ensurePageAsset(1, 'full')];

    expect(await api.enhancePdfPageResolution(0)).toBe(true);
    expect(statuses()).toEqual(['done', 'available']);
    expect(await api.ensurePageAsset(1, 'full')).toBe(originals[1]);

    expect(await api.enhancePdfPageResolution(1)).toBe(true);
    expect(statuses()).toEqual(['done', 'done']);
    expect(await api.ensurePageAsset(1, 'full')).not.toBe(originals[1]);
    expect(harness.renderer.renderPageAsset).toHaveBeenCalledTimes(4);
  } finally {
    await api.disposeDocumentSession();
  }
});
