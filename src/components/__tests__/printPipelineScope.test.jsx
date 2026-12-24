// @vitest-environment jsdom
// File: src/components/__tests__/printPipelineScope.test.jsx
/**
 * What the print pipeline hands to the print helpers: a print of the page selection holds only the
 * selected pages, and a kept PDF belongs to the documents it was made from.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

const printUtils = vi.hoisted(() => ({
  handlePrint: vi.fn(),
  handlePrintAll: vi.fn(),
  handlePrintRange: vi.fn(),
  handlePrintSequence: vi.fn(),
  handlePrintCurrentComparison: vi.fn(),
  handlePrintCompareOverlay: vi.fn(),
  handlePrintCompareCurtain: vi.fn(),
  handlePdfOutput: vi.fn(),
  handlePdfCurrent: vi.fn(),
  handlePdfCurrentComparison: vi.fn(),
  handlePdfCompareOverlay: vi.fn(),
  handlePdfCompareCurtain: vi.fn(),
  downloadPdfBlob: vi.fn(),
  printPdfBlob: vi.fn(async () => {}),
}));

vi.mock('../../utils/printUtils.js', () => printUtils);
vi.mock('../../logging/userLogger.js', () => ({ default: { submitPrint: () => {} } }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en' },
  }),
}));

import usePrintPipeline from '../DocumentToolbar/usePrintPipeline.js';

const PAGE_COUNT = 9;
const documentRenderRef = { current: { id: 'primary-render' } };
const compareRef = { current: null };
const viewerContainerRef = { current: null };
const pagesOf = (name) => Array.from({ length: PAGE_COUNT }, (_value, index) => ({ documentId: `${name}-${index + 1}` }));

const cleanups = [];

async function mountPipeline(overrides = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const state = { pipeline: null };
  let props = { allPages: pagesOf('first'), ...overrides };

  function Harness() {
    state.pipeline = usePrintPipeline({
      pageNumber: 1,
      totalPages: PAGE_COUNT,
      sessionTotalPages: PAGE_COUNT,
      documentRenderRef,
      compareRef,
      viewerContainerRef,
      ...props,
    });
    return null;
  }

  const render = () => act(() => root.render(createElement(Harness)));
  await render();
  cleanups.push(async () => {
    await act(() => root.unmount());
    container.remove();
  });
  return {
    submit: async (detail) => {
      await act(() => state.pipeline.handlePrintSubmit(detail));
      await act(async () => { await vi.runAllTimersAsync(); });
    },
    rerender: (next) => {
      props = { ...props, ...next };
      return render();
    },
  };
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.clearAllMocks();
});
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('usePrintPipeline: scope of a print', () => {
  it('prints only the selected pages in a direct print of the selection', async () => {
    const { submit } = await mountPipeline({
      hasActiveSelection: true,
      visibleOriginalPageNumbers: [2, 5],
      selectionIncludedCount: 2,
      totalPages: 2,
    });

    await submit({ mode: 'all', allScope: 'selection', printBackend: 'html', printAction: 'print' });

    expect(printUtils.handlePrintAll).not.toHaveBeenCalled();
    expect(printUtils.handlePrintSequence).toHaveBeenCalledTimes(1);
    const [renderRef, pages, options] = printUtils.handlePrintSequence.mock.calls[0];
    expect(renderRef).toBe(documentRenderRef);
    expect(pages).toEqual([2, 5]);
    expect(options.pageNumbers).toEqual([2, 5]);
  });

  it('makes a new PDF when other documents have been opened, with as many pages', async () => {
    const generated = [];
    printUtils.handlePdfOutput.mockImplementation(async () => {
      const blob = new Blob([`%PDF ${generated.length}`], { type: 'application/pdf' });
      generated.push(blob);
      return blob;
    });
    const detail = { mode: 'all', allScope: 'session', printBackend: 'pdf', printAction: 'print' };
    const { submit, rerender } = await mountPipeline();

    // The same documents: the kept PDF is used again.
    await submit(detail);
    await submit(detail);
    expect(generated).toHaveLength(1);
    expect(printUtils.printPdfBlob).toHaveBeenCalledTimes(2);

    await rerender({ allPages: pagesOf('second') });
    await submit(detail);

    expect(generated).toHaveLength(2);
    expect(printUtils.printPdfBlob).toHaveBeenCalledTimes(3);
    expect(printUtils.printPdfBlob.mock.calls[2][0]).toBe(generated[1]);
  });
});
