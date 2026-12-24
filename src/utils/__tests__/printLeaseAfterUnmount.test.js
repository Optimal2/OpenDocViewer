// @vitest-environment jsdom
// A print or PDF job can outlive the page view it took its URL leases through: closing the
// comparison or hiding the viewer empties the ref. The leases must be released all the same.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../printDom.js', () => ({ renderSingleDocument: vi.fn(), renderMultiDocument: vi.fn() }));
vi.mock('../printTemplate.js', () => ({
  applyTemplateTokensEscaped: () => '',
  makeBaseTokenContext: () => ({}),
  makePageTokenContext: () => ({}),
  resolveCopyMarkerText: () => '',
}));
vi.mock('../localizedValue.js', () => ({ resolveLocalizedValue: (value) => value }));
vi.mock('../printSanitize.js', () => ({ isSafeImageSrc: () => true }));
vi.mock('../printWatermark.js', () => ({ resolveWatermarkAssetSrc: () => null }));
vi.mock('../documentLoadingConfig.js', () => ({ resolveRecommendedWorkerCount: () => 1 }));
vi.mock('../pdfWorkerDispatcher.js', () => ({
  createPdfWithWorkerDispatcher: () => null,
  resolveAutoPdfWorkerBatchSize: () => 1,
}));

import {
  handlePrint,
  handlePrintAll,
  handlePrintCurrentComparison,
  handlePrintSequence,
} from '../printCore.js';
import {
  collectPrintablePdfSources,
  handlePdfCurrent,
  handlePdfOutput,
  releasePrintablePdfSources,
} from '../printPdf.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

/** A page view that shows one page as an <img> with a blob URL. */
function makeSurfaceView(url) {
  const img = document.createElement('img');
  Object.defineProperty(img, 'currentSrc', { value: url, configurable: true });
  const release = vi.fn();
  return {
    release,
    ref: { current: { getPrintableSurface: () => img, leasePrintablePageUrl: vi.fn(), releasePrintableDataUrls: release } },
  };
}

/** A page view that hands out the URLs of all pages; `onCollect` runs while it does. */
function makeCollectionView(urls, onCollect) {
  const release = vi.fn();
  const view = { release, ref: { current: null } };
  view.ref.current = {
    getAllPrintableDataUrls: async () => {
      onCollect?.(view.ref);
      return [...urls];
    },
    releasePrintableDataUrls: release,
  };
  return view;
}

/** The browser reports that the print dialog has closed. */
function finishPrint() {
  document.querySelector('iframe').contentWindow.dispatchEvent(new Event('afterprint'));
}

describe('direct print after the page view is gone', () => {
  it('releases the page of a single-page print', () => {
    const view = makeSurfaceView('blob:single');
    handlePrint(view.ref, {});
    view.ref.current = null;
    finishPrint();
    expect(view.release.mock.calls).toEqual([[['blob:single']]]);
  });

  it('releases both panes when the comparison is closed while its pages load', () => {
    const primary = makeSurfaceView('blob:primary');
    const compare = makeSurfaceView('blob:compare');
    handlePrintCurrentComparison(primary.ref, compare.ref, {});
    compare.ref.current = null;
    finishPrint();
    expect(primary.release.mock.calls).toEqual([[['blob:primary']]]);
    expect(compare.release.mock.calls).toEqual([[['blob:compare']]]);
  });

  it.each([
    ['all pages', (ref) => handlePrintAll(ref, {})],
    ['a page sequence', (ref) => handlePrintSequence(ref, [2], {})],
  ])('releases every collected page when printing %s', async (_label, print) => {
    const view = makeCollectionView(['blob:a', 'blob:b']);
    await print(view.ref);
    view.ref.current = null;
    finishPrint();
    expect(view.release.mock.calls).toEqual([[['blob:a', 'blob:b']]]);
  });
});

describe('generated PDF after the page view is gone', () => {
  it('releases every page when the viewer is hidden while the pages are collected', async () => {
    const controller = new AbortController();
    const view = makeCollectionView(['blob:a', 'blob:b'], (ref) => {
      ref.current = null;
      controller.abort();
    });
    await expect(handlePdfOutput(view.ref, [1, 2], { signal: controller.signal })).rejects.toThrow();
    expect(view.release.mock.calls).toEqual([[['blob:a', 'blob:b']]]);
  });

  it('releases the active page when the viewer is hidden before its PDF is done', async () => {
    const controller = new AbortController();
    const view = makeSurfaceView('blob:active');
    const pending = handlePdfCurrent(view.ref, { signal: controller.signal });
    view.ref.current = null;
    controller.abort();
    await expect(pending).rejects.toThrow();
    expect(view.release.mock.calls).toEqual([[['blob:active']]]);
  });

  it('releases sources collected for a later PDF', async () => {
    const view = makeCollectionView(['blob:a', 'blob:b']);
    const urls = await collectPrintablePdfSources(view.ref, [1, 2]);
    view.ref.current = null;
    releasePrintablePdfSources(view.ref, urls);
    expect(view.release.mock.calls).toEqual([[['blob:a', 'blob:b']]]);
  });
});
