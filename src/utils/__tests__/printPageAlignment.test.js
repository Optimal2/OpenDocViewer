/** @vitest-environment node */
// Printing a session where one page failed to load: every printed page must be the requested page,
// together with that page's own document details. The print helpers run against the real
// ViewerProvider page list (same harness as ViewerProvider.printLease.test.js), so the tests hold
// whether the provider or the print helpers account for the missing page.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => ({ states: [], assets: new Map(), renderer: null }));
const pdf = vi.hoisted(() => ({ pages: [] }));

vi.mock('react', async (original) => ({
  ...await original(),
  useState: (initial) => {
    const slot = harness.states.length;
    harness.states.push(typeof initial === 'function' ? initial() : initial);
    return [harness.states[slot], (next) => { harness.states[slot] = typeof next === 'function' ? next(harness.states[slot]) : next; }];
  },
  useRef: (current) => ({ current }), useCallback: (fn) => fn, useMemo: (fn) => fn(), useEffect: () => {},
}));
vi.mock('../pageAssetRenderer.js', () => ({ createPageAssetRenderer: () => harness.renderer }));
vi.mock('../sourceTempStore.js', () => ({ createSourceTempStore: () => ({ ready: async () => {}, dispose: async () => {}, getStats: () => ({}) }) }));
vi.mock('../pageAssetStore.js', () => ({ createPageAssetStore: () => ({
  ready: async () => {}, dispose: async () => {}, getStats: () => ({}),
  getAsset: async (key) => harness.assets.get(key) || null,
  putAsset: async (entry) => { harness.assets.set(entry.assetKey, { blob: entry.blob, meta: entry }); },
}) }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../printDom.js', () => ({ renderSingleDocument: vi.fn(), renderMultiDocument: vi.fn() }));
vi.mock('../printWatermark.js', () => ({ resolveWatermarkAssetSrc: () => null }));
vi.mock('../pdfWorkerDispatcher.js', () => ({
  createPdfWithWorkerDispatcher: () => null,
  resolveAutoPdfWorkerBatchSize: () => 1,
}));
vi.mock('jspdf', () => {
  class JsPdfMock {
    constructor() { this.addPage(); }
    addPage() { pdf.pages.push({ text: '', imageUrl: '' }); }
    addImage(image) { pdf.pages.at(-1).imageUrl = image?.src || ''; }
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    getTextWidth(text) { return String(text).length; }
    text(text) { pdf.pages.at(-1).text += String(text); }
    output() { return new Blob(['%PDF'], { type: 'application/pdf' }); }
  }
  return { jsPDF: JsPdfMock, default: { jsPDF: JsPdfMock } };
});

import { ViewerProvider } from '../../contexts/ViewerProvider.jsx';
import { getDocumentLoadingConfig } from '../documentLoadingConfig.js';
import { resolvePdfViewportResolution } from '../pdfResolution.js';
import { getPdfResolutionInputs } from '../pdfResolutionRuntime.js';
import { handlePrintAll, handlePrintRange, handlePrintSequence } from '../printCore.js';
import { renderMultiDocument } from '../printDom.js';
import { createPdfFromDocumentHandle } from '../printPdf.js';

const PAGE_COUNT = 4;
const FAILED_PAGE = 2;

class ImmediateImage {
  constructor() {
    this.naturalWidth = 32;
    this.naturalHeight = 24;
    this.currentSrc = '';
  }
  set src(value) {
    this.currentSrc = value;
    queueMicrotask(() => this.onload?.());
  }
  get src() { return this.currentSrc; }
}

let api;
/** Printable URL of each page that loaded, by URL. */
let pageByUrl;

beforeEach(async () => {
  harness.states = [];
  harness.assets.clear();
  pdf.pages.length = 0;
  renderMultiDocument.mockClear();

  const config = getDocumentLoadingConfig({ documentLoading: {
    render: { pdfResolution: { mode: 'fixed', fixedScale: 2 }, thumbnailSourceStrategy: 'dedicated' },
    assetStore: { persistFullPagesInBackground: false },
  } });
  const viewport = { width: 595, height: 842 };
  const resolve = (options) => resolvePdfViewportResolution(viewport, getPdfResolutionInputs(config.render, options));
  harness.renderer = {
    updateConfig: vi.fn(), dispose: async () => {},
    resolvePdfPageResolution: async (_page, options) => resolve(options),
    renderPageAsset: async (_page, options) => ({
      blob: new Blob(['raster']), width: 1190, height: 1684, pdfResolution: resolve(options),
    }),
  };
  api = ViewerProvider({ children: null }).props.value;
  await api.initializeDocumentSession({ config });
  api.registerSourceDescriptor({ sourceKey: 'pdf', fileExtension: 'pdf', fileIndex: 0 });
  pageByUrl = new Map();
  for (let page = 1; page <= PAGE_COUNT; page += 1) {
    api.insertPageAtIndex({
      sourceKey: 'pdf', pageIndex: page - 1, fileExtension: 'pdf', status: page === FAILED_PAGE ? -1 : 0,
    }, page - 1);
    if (page === FAILED_PAGE) continue;
    pageByUrl.set(await api.ensurePageAsset(page - 1, 'full'), page);
  }
  expect(pageByUrl.size).toBe(PAGE_COUNT - 1);
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await api.disposeDocumentSession();
});

/** The part of the DocumentRender handle that printing uses. */
function makeRenderRef() {
  return { current: {
    async getAllPrintableDataUrls(pageIndexes, _options) { return api.getPrintablePageUrls(pageIndexes); },
    async exportAllPagesAsDataUrls(pageIndexes, _options) { return api.getPrintablePageUrls(pageIndexes); },
    releasePrintableDataUrls(urls) { api.releasePrintablePageUrls(urls); },
  } };
}

/** Print options for the requested pages, as usePrintPipeline builds them. */
function makeOptions(pageNumbers) {
  return {
    pageNumbers,
    pageContexts: pageNumbers.map((page) => ({ originalPageNumber: page, documentId: `DOC-${page}` })),
  };
}

/** Run a direct print with a minimal iframe and list each printed page with its details. */
async function collectPrintedPages(print) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('document', {
    createElement: () => ({
      style: {}, setAttribute: () => {}, remove: () => {},
      contentWindow: { addEventListener: () => {} }, contentDocument: {},
    }),
    body: { appendChild: () => {} },
  });
  await print(makeRenderRef());
  expect(renderMultiDocument).toHaveBeenCalledTimes(1);
  const { dataUrls, pageContexts } = renderMultiDocument.mock.calls[0][1];
  return dataUrls.map((url, index) => ({
    page: pageByUrl.get(url), details: pageContexts[index]?.originalPageNumber,
  }));
}

describe('direct print with a page that failed to load', () => {
  it('prints the page asked for in a custom sequence', async () => {
    const printed = await collectPrintedPages((ref) => handlePrintSequence(ref, [3], makeOptions([3])));
    expect(printed).toEqual([{ page: 3, details: 3 }]);
  });

  it('prints the pages asked for in a range', async () => {
    const printed = await collectPrintedPages((ref) => handlePrintRange(ref, 3, 4, makeOptions([3, 4])));
    expect(printed).toEqual([{ page: 3, details: 3 }, { page: 4, details: 4 }]);
  });

  it('keeps each page with its own details when all pages are printed', async () => {
    const printed = await collectPrintedPages((ref) => handlePrintAll(ref, makeOptions([1, 2, 3, 4])));
    // The sheet that stands in for the failed page has no page image, but the details of that page.
    expect(printed).toEqual([
      { page: 1, details: 1 },
      { page: undefined, details: 2 },
      { page: 3, details: 3 },
      { page: 4, details: 4 },
    ]);
    expect(renderMultiDocument.mock.calls[0][1].dataUrls[FAILED_PAGE - 1]).toBeNull();
  });
});

describe('generated PDF with a page that failed to load', () => {
  it('never puts another page\'s document details on a page', async () => {
    vi.stubGlobal('Image', ImmediateImage);
    await createPdfFromDocumentHandle(makeRenderRef(), [1, 2, 3, 4], {
      ...makeOptions([1, 2, 3, 4]),
      printFooterCfg: { enabled: true, template: '{{doc.documentId}}' },
    });
    expect(pdf.pages).toHaveLength(PAGE_COUNT);
    const [first, failed, third, fourth] = pdf.pages;
    expect([first, third, fourth].map(({ text, imageUrl }) => ({ page: pageByUrl.get(imageUrl), details: text })))
      .toEqual([{ page: 1, details: 'DOC-1' }, { page: 3, details: 'DOC-3' }, { page: 4, details: 'DOC-4' }]);
    // The failed page is a stand-in sheet with its own details and no image.
    expect(failed.imageUrl).toBe('');
    expect(failed.text).toContain('DOC-2');
    expect(failed.text).toContain('Page 2 could not be loaded.');
  });

  it('prints matching details when every requested page loaded', async () => {
    vi.stubGlobal('Image', ImmediateImage);
    await createPdfFromDocumentHandle(makeRenderRef(), [4, 3], {
      ...makeOptions([4, 3]),
      printFooterCfg: { enabled: true, template: '{{doc.documentId}}' },
    });
    expect(pdf.pages.map(({ text, imageUrl }) => ({ page: pageByUrl.get(imageUrl), details: text })))
      .toEqual([{ page: 4, details: 'DOC-4' }, { page: 3, details: 'DOC-3' }]);
  });
});
