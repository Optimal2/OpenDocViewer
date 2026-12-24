// @vitest-environment jsdom
// File: src/contexts/ViewerProvider.printFailedPages.test.js
/**
 * Printing a session in which one page failed to load. The real provider hands its page URLs to
 * the real print helpers, so the tests hold whichever side keeps the page numbers aligned: a
 * healthy page prints as itself with its own page context, and a failed page is never replaced
 * by another page.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => ({ states: [] }));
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
vi.mock('../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../utils/printDom.js', () => ({ renderSingleDocument: vi.fn(), renderMultiDocument: vi.fn() }));
// The copy marker carries the page number of the context each PDF page is given.
vi.mock('../utils/printTemplate.js', () => ({
  applyTemplateTokensEscaped: () => '',
  makeBaseTokenContext: () => ({}),
  makePageTokenContext: (_base, pageInfo) => ({ originalPageNumber: pageInfo?.originalPageNumber }),
  resolveCopyMarkerText: (context) => String(context?.originalPageNumber ?? ''),
}));
vi.mock('../utils/printSanitize.js', () => ({ isSafeImageSrc: () => true }));
vi.mock('../utils/printWatermark.js', () => ({ resolveWatermarkAssetSrc: () => null }));
vi.mock('../utils/pdfWorkerDispatcher.js', () => ({
  createPdfWithWorkerDispatcher: vi.fn(async () => new Blob(['pdf'], { type: 'application/pdf' })),
  resolveAutoPdfWorkerBatchSize: () => 1,
}));

import { ViewerProvider } from './ViewerProvider.jsx';
import { handlePrintAll, handlePrintSequence } from '../utils/printCore.js';
import { renderMultiDocument } from '../utils/printDom.js';
import { handlePdfOutput } from '../utils/printPdf.js';
import { createPdfWithWorkerDispatcher } from '../utils/pdfWorkerDispatcher.js';

const FAILED_PAGE = 2;
const pageUrl = (pageNumber) => `blob:page-${pageNumber}`;
const contextsFor = (pageNumbers) => pageNumbers.map((originalPageNumber) => ({ originalPageNumber }));

/** A four-page session whose second page failed, behind the handle the print helpers use. */
function setup() {
  const api = ViewerProvider({ children: null }).props.value;
  for (let pageNumber = 1; pageNumber <= 4; pageNumber += 1) {
    const failed = pageNumber === FAILED_PAGE;
    api.insertPageAtIndex({
      sourceKey: `source-${pageNumber}`,
      pageIndex: 0,
      fileExtension: 'png',
      status: failed ? -1 : 1,
      fullSizeStatus: failed ? -1 : 1,
      fullSizeUrl: failed ? '/lost.png' : pageUrl(pageNumber),
    }, pageNumber - 1);
  }
  return { current: {
    getAllPrintableDataUrls: (pageIndexes, options) => api.getPrintablePageUrls(pageIndexes, options),
    releasePrintableDataUrls: (urls) => api.releasePrintablePageUrls(urls),
  } };
}

/** @returns {Array<{ url: *, page: * }>} Every page handed to the print document, with its context. */
function printedPages() {
  return renderMultiDocument.mock.calls.flatMap(([, options]) => options.dataUrls.map((url, index) => ({
    url,
    page: options.pageContexts[index]?.originalPageNumber,
  })));
}

beforeEach(() => {
  harness.states = [];
  vi.clearAllMocks();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('printing with a page that failed to load', () => {
  it('prints the requested page of a range after the failed page', async () => {
    await handlePrintAll(setup(), { pageRange: { from: 3, to: 3 }, pageContexts: contextsFor([3]) });
    expect(printedPages()).toEqual([{ url: pageUrl(3), page: 3 }]);
  });

  it('prints the requested page of a sequence after the failed page', async () => {
    await handlePrintSequence(setup(), [4, 3], { pageContexts: contextsFor([4, 3]) });
    expect(printedPages()).toEqual([{ url: pageUrl(4), page: 4 }, { url: pageUrl(3), page: 3 }]);
  });

  it('never prints another page in place of the failed page', async () => {
    await handlePrintSequence(setup(), [FAILED_PAGE], { pageContexts: contextsFor([FAILED_PAGE]) });
    const printedUrls = printedPages().map(({ url }) => url);
    for (const other of [1, 3, 4]) expect(printedUrls).not.toContain(pageUrl(other));
  });

  it('keeps each page with its own context when all pages are printed', async () => {
    await handlePrintAll(setup(), { pageContexts: contextsFor([1, 2, 3, 4]) });
    // The failed page keeps its place without a URL, which prints a stand-in sheet.
    expect(printedPages()).toEqual([
      { url: pageUrl(1), page: 1 },
      { url: null, page: 2 },
      { url: pageUrl(3), page: 3 },
      { url: pageUrl(4), page: 4 },
    ]);
  });

  it('keeps each page with its own context in a generated PDF', async () => {
    vi.stubGlobal('Worker', class {});
    await handlePdfOutput(setup(), [1, 2, 3, 4], {
      pageContexts: contextsFor([1, 2, 3, 4]),
      pdfCfg: { workerPageThreshold: 1 },
      deferOutput: true,
    });
    const pages = createPdfWithWorkerDispatcher.mock.calls.flatMap(([job]) => job.urls.map((url, index) => ({
      url,
      page: job.pagePlans[index].copyText,
      unavailableText: job.pagePlans[index].unavailableText,
    })));
    expect(pages).toEqual([
      { url: pageUrl(1), page: '1' },
      { url: null, page: '2', unavailableText: 'Page 2 could not be loaded.' },
      { url: pageUrl(3), page: '3' },
      { url: pageUrl(4), page: '4' },
    ]);
  });
});
