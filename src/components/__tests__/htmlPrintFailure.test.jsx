// @vitest-environment jsdom
// File: src/components/__tests__/htmlPrintFailure.test.jsx
/**
 * A direct (HTML) print that cannot be carried out is reported the way a failed PDF print is:
 * the print pipeline's progress state goes to the `error` phase with a text. Runs the real print
 * helpers (utils/printCore.js) behind the real pipeline; only the page source is a stand-in.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('../DocumentToolbar/usePdfPrebuildAllPages.js', () => {
  const prebuild = { status: { state: 'off', completed: 0, total: 0, error: '', paused: false }, getCachedBlob: () => null, cancel: () => {} };
  return { default: () => prebuild };
});
vi.mock('../../logging/userLogger.js', () => ({ default: { submitPrint: vi.fn() } }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en' },
  }),
}));

const { default: usePrintPipeline } = await import('../DocumentToolbar/usePrintPipeline.js');

const TOTAL_PAGES = 9;
const PAGES = Array.from({ length: TOTAL_PAGES }, (_value, index) => ({ documentId: `doc-${index + 1}` }));
const PAGE_URL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
const noop = () => {};

let mounted = null;

/**
 * @param {Array<(string|null)>} urls The page URLs the renderer hands out; null for a page that failed.
 * @returns {Promise<{ pipeline: any }>}
 */
async function mountPipeline(urls) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  const state = { pipeline: /** @type {any} */ (null) };
  const documentRenderRef = {
    current: { getAllPrintableDataUrls: async () => urls.slice(), releasePrintableDataUrls: vi.fn() },
  };
  const compareRef = { current: null };
  const viewerContainerRef = { current: container };

  function Harness() {
    state.pipeline = usePrintPipeline({
      pageNumber: 1,
      totalPages: TOTAL_PAGES,
      sessionTotalPages: TOTAL_PAGES,
      allPages: PAGES,
      documentRenderRef,
      compareRef,
      viewerContainerRef,
      openPrintDialog: noop,
      closePrintDialog: noop,
    });
    return null;
  }

  await act(() => root.render(createElement(Harness)));
  return state;
}

import userLog from '../../logging/userLogger.js';

beforeEach(() => {
  userLog.submitPrint.mockClear();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
});
afterEach(async () => {
  if (mounted) {
    await act(() => mounted.root.unmount());
    mounted.container.remove();
    mounted = null;
  }
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('direct print that cannot be carried out', () => {
  it.each([
    ['a page sequence with a page that is not available', [PAGE_URL, PAGE_URL], { mode: 'advanced', sequence: [1, 9] }],
    ['all pages when no page is available', [], { mode: 'all', allScope: 'session' }],
  ])('reports an error for %s', async (_label, urls, scope) => {
    const state = await mountPipeline(urls);
    await act(() => state.pipeline.handlePrintSubmit({
      ...scope, reason: '', forWhom: '', printBackend: 'html', printAction: 'print',
    }));
    // The submit delay (30 ms) and the helper's promises.
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(state.pipeline.pdfProgress.phase).toBe('error');
    expect(state.pipeline.pdfProgress.open).toBe(true);
    expect(state.pipeline.pdfProgress.error).toBeTruthy();
  });

  /** Submit pages 1 and 3 and let the print document be built; its images load only on request. */
  async function printPagesOneAndThree(urls) {
    const state = await mountPipeline(urls);
    await act(() => state.pipeline.handlePrintSubmit({
      mode: 'advanced', sequence: [3, 1], reason: '', forWhom: '', printBackend: 'html', printAction: 'print',
    }));
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    const frame = document.querySelector('iframe');
    const print = vi.fn();
    frame.contentDocument.defaultView.print = print;
    return { state, print, images: Array.from(frame.contentDocument.querySelectorAll('.page-content img')) };
  }

  it('reports an error when the page images never load', async () => {
    const { state, print } = await printPagesOneAndThree([PAGE_URL, PAGE_URL, PAGE_URL]);
    expect(state.pipeline.pdfProgress.open).toBe(false);
    await act(async () => { await vi.advanceTimersByTimeAsync(120000); });
    expect(print).not.toHaveBeenCalled();
    expect(userLog.submitPrint).not.toHaveBeenCalled();
    expect(state.pipeline.pdfProgress.phase).toBe('error');
    expect(state.pipeline.pdfProgress.open).toBe(true);
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('names the pages that got a stand-in sheet, also one whose image fails later', async () => {
    const { state, print, images } = await printPagesOneAndThree([PAGE_URL, PAGE_URL, null]);
    expect(state.pipeline.unavailablePrintPages).toEqual([3]);
    expect(images).toHaveLength(1);
    await act(async () => {
      images[0].dispatchEvent(new Event('error'));
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(state.pipeline.unavailablePrintPages).toEqual([1, 3]);
    expect(print).toHaveBeenCalledTimes(1);
    expect(userLog.submitPrint).toHaveBeenCalledTimes(1);
    expect(state.pipeline.pdfProgress.open).toBe(false);
    await act(() => state.pipeline.dismissUnavailablePrintPages());
    expect(state.pipeline.unavailablePrintPages).toEqual([]);
  });
});
