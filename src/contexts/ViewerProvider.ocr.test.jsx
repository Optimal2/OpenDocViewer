// @vitest-environment jsdom
// File: src/contexts/ViewerProvider.ocr.test.jsx
/**
 * The provider's OCR wiring at the switch: with the shipped configuration (no `ocr` section, or
 * `enabled` anything but the literal true) the OCR module src/ocr/index.js is never evaluated,
 * no Worker is constructed, `ocrPages` stays empty and no OCR element exists while a session is
 * initialised and pages are inserted; with `enabled: true` the module is imported exactly once,
 * the focus page is recognised from its rendered image, the outcome is exposed per page key, and
 * recognition pauses while a print flow holds page URLs and while the viewer compares two
 * pages (`setOcrSuspended`, which writes nothing with the shipped configuration). The module is replaced by a counting
 * mock that keeps the real cache, window and queue but a fake engine, so no tesseract.js runs.
 *
 * The text-only entry (src/ocr/pdfText.js) is counted the same way: never evaluated with the
 * shipped configuration, and with `pdfTextLayer.enabled: true` alone it is the only one
 * evaluated, no engine is built, no page image is fetched and a raster page is left an image.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useContext, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { ViewerProvider } from './ViewerProvider.jsx';
import ViewerContext from './viewerContext.js';
import { isOcrModuleRequested, resetOcrModuleForTests } from '../utils/ocrLoader.js';
import { makeOcrPageKey } from '../utils/ocrPageKey.js';

const ocrModule = vi.hoisted(() => ({ evaluations: 0, textEvaluations: 0, probes: [], engines: [], recognitions: [] }));

vi.mock('../ocr/pdfText.js', async () => {
  ocrModule.textEvaluations += 1;
  const { createOcrResultCache } = await import('../ocr/resultCache.js');
  const { planOcrWindow } = await import('../ocr/window.js');
  const { createOcrQueue } = await import('../ocr/queue.js');
  const { detectTextLanguage } = await import('../ocr/detectLanguage.js');
  return {
    createOcrResultCache,
    planOcrWindow,
    createOcrQueue,
    detectTextLanguage,
    // The real entry has no engine factory, which is how the hook tells there is nothing to
    // recognise with. Named here as undefined because a vitest mock throws on reading an
    // export its factory did not return, where a real module namespace answers undefined.
    createConfiguredOcrEngine: undefined,
    resolveOcrConcurrency: undefined,
    createOcrBoostController: undefined,
    disposeOcrImagePreparer: undefined,
    createPdfTextProber: () => ({
      probe: async (sourceKey, pageIndex) => {
        ocrModule.probes.push(`${sourceKey}:${pageIndex}`);
        return { usable: false, verdict: 'empty' };
      },
      retainSources: async () => {},
      releaseAll: async () => {},
    }),
  };
});

vi.mock('../ocr/index.js', async () => {
  ocrModule.evaluations += 1;
  const { createOcrResultCache } = await import('../ocr/resultCache.js');
  const { planOcrWindow } = await import('../ocr/window.js');
  const { createOcrQueue } = await import('../ocr/queue.js');
  const { detectTextLanguage } = await import('../ocr/detectLanguage.js');
  return {
    createOcrResultCache,
    planOcrWindow,
    createOcrQueue,
    detectTextLanguage,
    prepareOcrImage: async (blob, options) => ({ blob, width: options?.fallbackSize?.width || 0, height: options?.fallbackSize?.height || 0, rulingLinePixels: 0 }),
    // The hook ends the shared preparation worker on unmount (imagePreparer.test.js has the real one).
    disposeOcrImagePreparer: () => {},
    createConfiguredOcrEngine: () => {
      const engine = {
        recognize: async (image) => {
          ocrModule.recognitions.push(image);
          return { text: 'Hej världen', confidence: 92, words: [{ text: 'Hej', confidence: 92, bbox: { x0: 1, y0: 2, x1: 30, y1: 20 } }] };
        },
        terminate: async () => {},
        getFailure: () => null,
      };
      ocrModule.engines.push(engine);
      return { engine, setup: { languages: ['swe', 'eng'], assetUrls: {}, warnings: [], workerCount: 1 }, workerCount: 1 };
    },
    // One engine here: the pages in flight stay one whatever is pending (the real planning is
    // tested in setup.test.js and useOcrTextLayers.test.jsx).
    resolveOcrConcurrency: () => 1,
    createPdfTextProber: () => ({
      probe: async () => ({ usable: false, verdict: 'empty' }),
      retainSources: async () => {},
      releaseAll: async () => {},
    }),
  };
});
vi.mock('../utils/sourceTempStore.js', () => ({ createSourceTempStore: () => ({
  ready: async () => {}, dispose: async () => {}, getStats: () => ({}), getArrayBuffer: async () => new ArrayBuffer(8),
}) }));
vi.mock('../utils/pageAssetStore.js', () => ({ createPageAssetStore: () => ({
  ready: async () => {}, dispose: async () => {}, getStats: () => ({}),
}) }));
vi.mock('../utils/pageAssetRenderer.js', () => ({ createPageAssetRenderer: () => ({
  updateConfig() {}, dispose: async () => {},
  resolvePdfPageResolution: () => new Promise(() => {}),
}) }));
vi.mock('../utils/pdfSignatureInspector.js', () => ({ getDocumentSignatures: vi.fn(async () => ({ signatures: [] })), disposePdfSignatureWorker: vi.fn() }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => options?.defaultValue || key }) }));

const PAGE_URL = '/pages/scan-0.png';
const PAGE_KEY = makeOcrPageKey('scan', 0);

let root;
let container;
let workerConstructions;
let fetchedUrls;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // A fresh module registry per test, so the mocked src/ocr/index.js is evaluated (and counted)
  // again on the next dynamic import instead of being served from the registry.
  vi.resetModules();
  ocrModule.evaluations = 0;
  ocrModule.textEvaluations = 0;
  ocrModule.probes.length = 0;
  ocrModule.engines.length = 0;
  ocrModule.recognitions.length = 0;
  resetOcrModuleForTests();
  workerConstructions = [];
  fetchedUrls = [];
  vi.stubGlobal('Worker', class FakeWorker {
    constructor(url) { workerConstructions.push(String(url)); }
    postMessage() {}
    terminate() {}
    addEventListener() {}
    removeEventListener() {}
  });
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    fetchedUrls.push(String(url));
    return { ok: true, status: 200, blob: async () => new Blob(['png'], { type: 'image/png' }) };
  }));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  vi.unstubAllGlobals();
});

// A short settle for negative checks (nothing must happen); the dynamic import of the mocked
// OCR module resolves on a macrotask, so positive checks wait for their condition instead.
const flush = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 20));
  for (let index = 0; index < 10; index += 1) await Promise.resolve();
});

async function waitFor(condition, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error('Condition not met in time');
    await flush();
  }
}

/**
 * Render the provider with one rendered PNG page. `focus` mirrors the viewer, which hands the
 * displayed page's index to the provider.
 */
async function renderProviderWithOnePage({ focus = null } = {}) {
  let api;
  function Consumer() {
    api = useContext(ViewerContext);
    const { setOcrFocusPageIndexes } = api;
    useEffect(() => {
      if (focus) setOcrFocusPageIndexes(focus);
    }, [setOcrFocusPageIndexes]);
    return createElement('div', { className: 'consumer' });
  }
  await act(async () => { root.render(createElement(ViewerProvider, null, createElement(Consumer))); });
  await act(async () => { await api.initializeDocumentSession(); });
  await act(async () => {
    api.insertPagesAtIndex([{
      sourceKey: 'scan', fileExtension: 'png', pageIndex: 0, status: 1, fullSizeStatus: 1, fullSizeUrl: PAGE_URL, realWidth: 1240, realHeight: 1754,
    }], 0);
  });
  await act(async () => { api.patchPageAtIndex(0, { thumbnailStatus: 1 }); });
  await flush();
  return () => api;
}

it('never evaluates the OCR module, starts no worker, fetches no page and adds no OCR element with the shipped configuration', async () => {
  const api = await renderProviderWithOnePage({ focus: [0] });
  expect(ocrModule.evaluations).toBe(0);
  expect(ocrModule.textEvaluations).toBe(0);
  expect(workerConstructions.filter((url) => /ocr|tesseract|blob:/i.test(url))).toEqual([]);
  expect(fetchedUrls).toEqual([]);
  expect(api().ocrPages).toEqual({});
  expect(api().ocrEngineFailure).toBeNull();
  expect(container.querySelector('[data-odv-ocr], .ocr-text-layer')).toBeNull();
  // Entering a compare mode writes no provider state while pages have no text.
  const before = api();
  await act(async () => { api().setOcrSuspended(true); });
  expect(api().ocrSuspended).toBe(false);
  expect(api()).toBe(before);
});

it.each([
  ['enabled false', { ocr: { enabled: false } }],
  ['the string "true"', { ocr: { enabled: 'true', languages: ['swe'] } }],
  ['the number 1', { ocr: { enabled: 1 } }],
  ['pdfTextLayer.enabled as the string "true"', { pdfTextLayer: { enabled: 'true' } }],
  ['pdfTextLayer.enabled false', { ocr: { enabled: false }, pdfTextLayer: { enabled: false } }],
])('keeps the module out when a site file sets %s', async (_label, config) => {
  vi.stubGlobal('__ODV_CONFIG__', config);
  const api = await renderProviderWithOnePage({ focus: [0] });
  expect(ocrModule.evaluations).toBe(0);
  expect(ocrModule.textEvaluations).toBe(0);
  expect(workerConstructions.filter((url) => /ocr|tesseract|blob:/i.test(url))).toEqual([]);
  expect(fetchedUrls).toEqual([]);
  expect(api().ocrPages).toEqual({});
});

it('imports only the text-only entry with pdfTextLayer.enabled alone: no engine, no page image, a raster page stays an image', async () => {
  vi.stubGlobal('__ODV_CONFIG__', { ocr: { enabled: false }, pdfTextLayer: { enabled: true } });
  const api = await renderProviderWithOnePage({ focus: [0] });
  await waitFor(() => api().ocrPages[PAGE_KEY]?.status === 'skipped');
  expect(ocrModule.textEvaluations).toBe(1);
  expect(ocrModule.evaluations).toBe(0);
  expect(isOcrModuleRequested()).toBe(false);
  expect(ocrModule.engines).toEqual([]);
  expect(ocrModule.recognitions).toEqual([]);
  // The raster page is neither read nor fetched.
  expect(ocrModule.probes).toEqual([]);
  expect(fetchedUrls).toEqual([]);
  expect(api().ocrPages[PAGE_KEY]).toEqual({ status: 'skipped', reason: 'recognition-off' });
  expect(api().ocrEngineFailure).toBeNull();
  expect(workerConstructions.filter((url) => /ocr|tesseract|blob:/i.test(url))).toEqual([]);
});

it('imports the module once and recognises the focus page from its rendered image when enabled is the literal true', async () => {
  vi.stubGlobal('__ODV_CONFIG__', { ocr: { enabled: true } });
  const api = await renderProviderWithOnePage({ focus: [0] });
  await waitFor(() => api().ocrPages[PAGE_KEY]?.status === 'done');
  expect(ocrModule.evaluations).toBe(1);
  // The loader hands over the full module alone; the text-only entry is not asked for.
  expect(ocrModule.textEvaluations).toBe(0);
  expect(ocrModule.engines).toHaveLength(1);
  expect(fetchedUrls).toEqual([PAGE_URL]);
  expect(ocrModule.recognitions).toHaveLength(1);
  expect(ocrModule.recognitions[0]).toBeInstanceOf(Blob);
  expect(api().ocrPages[PAGE_KEY]).toMatchObject({ status: 'done', text: 'Hej världen', imageWidth: 1240, imageHeight: 1754 });
  expect(api().ocrPages[PAGE_KEY].words).toEqual([{ text: 'Hej', confidence: 92, bbox: { x0: 1, y0: 2, x1: 30, y1: 20 } }]);
  // No element yet: the text layer that shows these outcomes is the next version.
  expect(container.querySelector('[data-odv-ocr], .ocr-text-layer')).toBeNull();
});

it('recognises nothing while the loader runs; the document follows when the run ends, all pages ready or not', async () => {
  vi.stubGlobal('__ODV_CONFIG__', { ocr: { enabled: true, recognizeWholeDocument: true } });
  let api;
  function Consumer() {
    api = useContext(ViewerContext);
    return createElement('div', { className: 'consumer' });
  }
  await act(async () => { root.render(createElement(ViewerProvider, null, createElement(Consumer))); });
  await act(async () => { await api.initializeDocumentSession(); });
  const ready = (index) => ({
    sourceKey: 'scan', fileExtension: 'png', pageIndex: index, status: 1, fullSizeStatus: 1, fullSizeUrl: `/pages/scan-${index}.png`, realWidth: 1240, realHeight: 1754,
  });
  // The loader starts its run before the first page arrives, as the real loader does, and it
  // planned more pages than will ever be discovered: `allPagesReady` stays false for good,
  // which must not hold the rest of the document back once the run ends.
  await act(async () => { api.setLoadingRunActive(true); api.setPlannedPageCount(10); });
  await act(async () => { api.insertPagesAtIndex([0, 1, 2, 3, 4, 5].map(ready), 0); });
  await act(async () => { api.setOcrFocusPageIndexes([0]); });
  const done = () => Object.values(api.ocrPages).filter((entry) => entry.status === 'done').length;
  // The loader runs: the pages wait in the queue, no page image is fetched, nothing is recognised.
  await waitFor(() => Object.keys(api.ocrPages).length === 6);
  await flush();
  expect(done()).toBe(0);
  expect(fetchedUrls).toEqual([]);
  expect(ocrModule.recognitions).toHaveLength(0);

  // The run ends: the document is recognised, although not all planned pages came.
  await act(async () => { api.setLoadingRunActive(false); });
  await waitFor(() => done() === 6);
  expect(api.pageLoadState.allPagesReady).toBe(false);
  expect([...fetchedUrls].sort()).toEqual([0, 1, 2, 3, 4, 5].map((index) => `/pages/scan-${index}.png`));
});

it('does nothing until the viewer names a focus page', async () => {
  vi.stubGlobal('__ODV_CONFIG__', { ocr: { enabled: true } });
  const api = await renderProviderWithOnePage();
  // vi.resetModules() does not re-evaluate a mocked module, so the import is observed here
  // through the loader instead of the evaluation counter.
  await waitFor(() => isOcrModuleRequested() && ocrModule.engines.length === 1);
  await flush();
  expect(fetchedUrls).toEqual([]);
  expect(api().ocrPages).toEqual({});
  await act(async () => { api().setOcrFocusPageIndexes([0]); });
  await waitFor(() => api().ocrPages[PAGE_KEY]?.status === 'done');
  expect(fetchedUrls).toEqual([PAGE_URL]);
});

it('pauses recognition while a print flow holds page URLs and resumes when they are released', async () => {
  vi.stubGlobal('__ODV_CONFIG__', { ocr: { enabled: true } });
  const api = await renderProviderWithOnePage();
  await waitFor(() => isOcrModuleRequested() && ocrModule.engines.length === 1);
  let leased;
  await act(async () => { leased = await api().getPrintablePageUrls([0]); });
  expect(leased).toEqual([PAGE_URL]);
  await act(async () => { api().setOcrFocusPageIndexes([0]); });
  await waitFor(() => api().ocrPages[PAGE_KEY]?.status === 'queued');
  await flush();
  expect(fetchedUrls).toEqual([]);
  expect(api().ocrPages[PAGE_KEY]).toEqual({ status: 'queued' });

  await act(async () => { api().releasePrintablePageUrls(leased); });
  await waitFor(() => api().ocrPages[PAGE_KEY]?.status === 'done');
  expect(fetchedUrls).toEqual([PAGE_URL]);
});

it('recognises nothing while the viewer compares two pages and takes the page up when the compare mode is left', async () => {
  vi.stubGlobal('__ODV_CONFIG__', { ocr: { enabled: true } });
  const api = await renderProviderWithOnePage();
  await waitFor(() => isOcrModuleRequested() && ocrModule.engines.length === 1);
  expect(api().ocrSuspended).toBe(false);
  await act(async () => { api().setOcrSuspended(true); });
  expect(api().ocrSuspended).toBe(true);
  await act(async () => { api().setOcrFocusPageIndexes([0]); });
  await waitFor(() => api().ocrPages[PAGE_KEY]?.status === 'queued');
  await flush();
  expect(fetchedUrls).toEqual([]);
  expect(ocrModule.recognitions).toEqual([]);
  expect(api().ocrPages[PAGE_KEY]).toEqual({ status: 'queued' });

  await act(async () => { api().setOcrSuspended(false); });
  expect(api().ocrSuspended).toBe(false);
  await waitFor(() => api().ocrPages[PAGE_KEY]?.status === 'done');
  expect(fetchedUrls).toEqual([PAGE_URL]);
});

it('forgets the outcomes when the document session is disposed', async () => {
  vi.stubGlobal('__ODV_CONFIG__', { ocr: { enabled: true } });
  const api = await renderProviderWithOnePage({ focus: [0] });
  await waitFor(() => api().ocrPages[PAGE_KEY]?.status === 'done');
  await act(async () => { await api().disposeDocumentSession({ clearPages: true }); });
  await waitFor(() => Object.keys(api().ocrPages).length === 0);
  expect(api().ocrPages).toEqual({});
});
