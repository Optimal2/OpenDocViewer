import { beforeEach, describe, expect, it, vi } from 'vitest';
const harness = vi.hoisted(() => ({ states: [], assets: new Map(), renderer: null, raster: null }));
// Same deterministic harness as ViewerProvider.printLease.test.js: execute provider callbacks
// with direct state/ref updates. These tests exercise the edited-page branch of
// getPrintablePageUrls: which URL a page comes back as, and what is leased and revoked.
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
  ready: async () => {}, dispose: async () => {}, getStats: () => ({}),
  getAsset: async (key) => harness.assets.get(key) || null,
  putAsset: async (entry) => { harness.assets.set(entry.assetKey, { blob: entry.blob, meta: entry }); },
}) }));
vi.mock('../utils/pageEditRaster.js', () => ({ renderEditedPageBlob: (...args) => harness.raster(...args) }));
import { ViewerProvider } from './ViewerProvider.jsx';
import { getDocumentLoadingConfig } from '../utils/documentLoadingConfig.js';
import { resolvePdfViewportResolution } from '../utils/pdfResolution.js';
import { getPdfResolutionInputs } from '../utils/pdfResolutionRuntime.js';
import { isTrackedObjectUrl } from '../utils/objectUrlRegistry.js';

const TURNED = { transform: { scale: 1, dx: 0, dy: 0, rotation: 90 }, image: { brightness: 100, contrast: 100, grayscale: 0, invert: false } };

beforeEach(() => {
  harness.states = [];
  harness.assets.clear();
  harness.raster = vi.fn(async () => new Blob(['edited'], { type: 'image/png' }));
});

async function setup(pageCount = 2) {
  const config = getDocumentLoadingConfig({ documentLoading: {
    render: { pdfResolution: { mode: 'fixed', fixedScale: 2 }, thumbnailSourceStrategy: 'dedicated' },
    assetStore: { persistFullPagesInBackground: false },
  } });
  const viewport = { width: 595, height: 842 };
  harness.renderer = {
    updateConfig: vi.fn(), dispose: async () => {},
    resolvePdfPageResolution: async (_page, options) => resolvePdfViewportResolution(viewport, getPdfResolutionInputs(config.render, options)),
    renderPageAsset: vi.fn(async (_page, options) => {
      const pdfResolution = resolvePdfViewportResolution(viewport, getPdfResolutionInputs(config.render, options));
      return { blob: new Blob(['raster']), width: Math.ceil(595 * pdfResolution.scale), height: Math.ceil(842 * pdfResolution.scale), pdfResolution };
    }),
  };
  const api = ViewerProvider({ children: null }).props.value;
  await api.initializeDocumentSession({ config });
  api.registerSourceDescriptor({ sourceKey: 'pdf', fileExtension: 'pdf', fileIndex: 0 });
  for (let index = 0; index < pageCount; index += 1) {
    api.insertPageAtIndex({ sourceKey: 'pdf', pageIndex: index, fileExtension: 'pdf', status: 0 }, index);
  }
  return api;
}

describe('getPrintablePageUrls with page edits', () => {
  it('returns the source pages and rasters nothing without edits or with an empty map', async () => {
    const api = await setup();
    const sources = [await api.ensurePageAsset(0, 'full'), await api.ensurePageAsset(1, 'full')];
    try {
      expect(await api.getPrintablePageUrls([0, 1])).toEqual(sources);
      expect(await api.getPrintablePageUrls([0, 1], { pageEdits: new Map(), zoom: 1 })).toEqual(sources);
      expect(await api.getPrintablePageUrls([0, 1], {})).toEqual(sources);
      expect(harness.raster).not.toHaveBeenCalled();
    } finally {
      await api.disposeDocumentSession();
    }
  });

  it('swaps only the edited page for a raster of it, by original page number, at the view zoom', async () => {
    const api = await setup();
    const sources = [await api.ensurePageAsset(0, 'full'), await api.ensurePageAsset(1, 'full')];
    try {
      const urls = await api.getPrintablePageUrls([0, 1], { pageEdits: new Map([[2, TURNED]]), zoom: 0.5 });
      expect(urls[0]).toBe(sources[0]);
      expect(urls[1]).not.toBe(sources[1]);
      expect(isTrackedObjectUrl(urls[1])).toBe(true);
      expect(harness.raster).toHaveBeenCalledTimes(1);
      expect(harness.raster).toHaveBeenCalledWith(sources[1], TURNED, { zoom: 0.5 });
    } finally {
      await api.disposeDocumentSession();
    }
  });

  it('keeps the page asset alive and revokes the raster when the print flow releases it', async () => {
    const api = await setup();
    const source = await api.ensurePageAsset(0, 'full');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');
    try {
      const urls = await api.getPrintablePageUrls([0], { pageEdits: new Map([[1, TURNED]]), zoom: 1 });
      const edited = urls[0];
      // The source's own lease ended when the raster replaced it; the live page still shows it.
      expect(isTrackedObjectUrl(source)).toBe(true);
      expect(revokeSpy.mock.calls.filter(([url]) => url === source)).toHaveLength(0);

      api.releasePrintablePageUrls(urls);
      expect(isTrackedObjectUrl(edited)).toBe(false);
      expect(revokeSpy.mock.calls.filter(([url]) => url === edited)).toHaveLength(1);
      expect(isTrackedObjectUrl(source)).toBe(true);
    } finally {
      revokeSpy.mockRestore();
      await api.disposeDocumentSession();
    }
  });

  it('gives each occurrence of a repeated edited page its own raster and lease', async () => {
    const api = await setup();
    await api.ensurePageAsset(0, 'full');
    try {
      const urls = await api.getPrintablePageUrls([0, 0], { pageEdits: new Map([[1, TURNED]]), zoom: 1 });
      expect(urls).toHaveLength(2);
      expect(urls[0]).not.toBe(urls[1]);
      api.releasePrintablePageUrls(urls);
      urls.forEach((url) => expect(isTrackedObjectUrl(url)).toBe(false));
    } finally {
      await api.disposeDocumentSession();
    }
  });

  it('prints the page unedited, still leased, when the raster fails', async () => {
    const api = await setup();
    const source = await api.ensurePageAsset(0, 'full');
    harness.raster = vi.fn(async () => { throw new Error('tainted'); });
    try {
      const urls = await api.getPrintablePageUrls([0], { pageEdits: new Map([[1, TURNED]]), zoom: 1 });
      expect(urls).toEqual([source]);
      // The lease is still held: a second lease-and-release must not revoke the URL under it.
      api.releasePrintablePageUrls(urls);
      expect(isTrackedObjectUrl(source)).toBe(true);
    } finally {
      await api.disposeDocumentSession();
    }
  });
});
