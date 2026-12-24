// @vitest-environment jsdom
/**
 * Two direct prints whose page images load at the same time: the notice names the pages that got a
 * stand-in sheet in either of them. Same harness as htmlPrintFailure.test.jsx, with the real print
 * helpers behind the real pipeline.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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

const PAGES = Array.from({ length: 3 }, (_value, index) => ({ documentId: `doc-${index + 1}` }));
const PAGE_URL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
const noop = () => {};

let mounted = null;

async function mountPipeline() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  const state = { pipeline: /** @type {any} */ (null) };
  const documentRenderRef = {
    current: { getAllPrintableDataUrls: async () => PAGES.map(() => PAGE_URL), releasePrintableDataUrls: noop },
  };
  const compareRef = { current: null };
  const viewerContainerRef = { current: container };

  function Harness() {
    state.pipeline = usePrintPipeline({
      pageNumber: 1,
      totalPages: PAGES.length,
      sessionTotalPages: PAGES.length,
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

/** Start a direct print of one page and return its print document. Its image has not loaded yet. */
async function startPrint(state, pageNumber, print = vi.fn()) {
  const before = document.querySelectorAll('iframe').length;
  await act(() => state.pipeline.handlePrintSubmit({
    mode: 'advanced', sequence: [pageNumber], reason: '', forWhom: '', printBackend: 'html', printAction: 'print',
  }));
  await act(async () => { await vi.advanceTimersByTimeAsync(200); });
  const frames = document.querySelectorAll('iframe');
  expect(frames).toHaveLength(before + 1);
  const { contentDocument } = frames[before];
  contentDocument.defaultView.print = print;
  return contentDocument;
}

async function failPageImage(printDocument) {
  await act(async () => {
    printDocument.querySelector('.page-content img').dispatchEvent(new Event('error'));
    await vi.advanceTimersByTimeAsync(200);
  });
}

beforeEach(() => {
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
  document.body.innerHTML = '';
});

it('names the missing pages of both prints', async () => {
  const state = await mountPipeline();
  const first = await startPrint(state, 1);
  const second = await startPrint(state, 2);

  await failPageImage(first);
  expect(state.pipeline.unavailablePrintPages).toEqual([1]);
  await failPageImage(second);
  expect(state.pipeline.unavailablePrintPages).toEqual([1, 2]);
});

it('keeps the pages of one print when the other print fails', async () => {
  const state = await mountPipeline();
  const first = await startPrint(state, 1);
  const second = await startPrint(state, 2, () => { throw new Error('print refused'); });

  await failPageImage(first);
  await failPageImage(second);
  expect(state.pipeline.pdfProgress.phase).toBe('error');
  expect(state.pipeline.unavailablePrintPages).toEqual([1]);
});
