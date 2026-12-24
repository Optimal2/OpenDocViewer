// @vitest-environment jsdom
// File: src/components/__tests__/toolbarBenchmarkRuns.test.jsx
/**
 * The benchmark handlers the toolbar gives the About dialog: the live OCR queue stays paused until
 * the last benchmark has ended, also when the first one was started by a toolbar that is gone, and
 * the PDF benchmark gets the signal that stops it.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

const mocks = vi.hoisted(() => ({ about: null, ocrRuns: [], runPdfGenerationBenchmark: null }));

vi.mock('../../utils/printUtils.js', () => Object.fromEntries([
  'handlePrint', 'handlePrintAll', 'handlePrintRange', 'handlePrintSequence', 'handlePrintCurrentComparison',
  'handlePrintCompareOverlay', 'handlePrintCompareCurtain', 'handlePdfOutput', 'handlePdfCurrent',
  'handlePdfCurrentComparison', 'handlePdfCompareOverlay', 'handlePdfCompareCurtain', 'downloadPdfBlob',
  'printPdfBlob',
].map((name) => [name, vi.fn()])));
vi.mock('../../logging/userLogger.js', () => ({ default: { submitPrint: vi.fn() } }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en', changeLanguage: () => Promise.resolve() },
  }),
}));
vi.mock('../DocumentToolbar/ToolbarEndActions.jsx', () => ({
  default: ({ about }) => { mocks.about = about; return null; },
}));
vi.mock('../../utils/pdfBenchmark.js', () => ({
  isPdfBenchmarkEnabled: () => true,
  runPdfGenerationBenchmark: (options) => mocks.runPdfGenerationBenchmark(options),
}));
vi.mock('../../utils/ocrLoader.js', () => {
  const startRun = () => new Promise((resolve, reject) => { mocks.ocrRuns.push({ resolve, reject }); });
  return {
    loadOcrModule: async () => ({
      runOcrBenchmark: startRun,
      loadOcrBoostBenchmark: async () => ({ runOcrBoostBenchmark: startRun }),
    }),
  };
});

const { default: ViewerContext } = await import('../../contexts/viewerContext.js');
const { default: DocumentToolbar } = await import('../DocumentToolbar/DocumentToolbar.jsx');
const { default: usePrintPipeline } = await import('../DocumentToolbar/usePrintPipeline.js');

const noop = () => {};
const REF = { current: null };
const PAGES = [{}, {}];
const NEUTRAL_IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };

let root = null;
let context;

function Toolbar() {
  const printPipeline = usePrintPipeline({
    pageNumber: 1,
    totalPages: 2,
    sessionTotalPages: 2,
    allPages: PAGES,
    documentRenderRef: REF,
    compareRef: REF,
    viewerContainerRef: REF,
    openPrintDialog: noop,
    closePrintDialog: noop,
  });
  return createElement(DocumentToolbar, {
    pageNumber: 1,
    totalPages: 2,
    prevPageDisabled: true,
    nextPageDisabled: false,
    firstPageDisabled: true,
    lastPageDisabled: false,
    setPageNumber: noop,
    zoomIn: noop,
    zoomOut: noop,
    fitToScreen: noop,
    fitToCustomWidth: noop,
    fitToWidth: noop,
    documentRenderRef: REF,
    printPipeline,
    handleCompare: noop,
    isComparing: false,
    primaryImageProperties: NEUTRAL_IMAGE,
    compareImageProperties: NEUTRAL_IMAGE,
    handleRotationChange: noop,
    handleBrightnessChange: noop,
    handleContrastChange: noop,
    resetImageProperties: noop,
    allPages: PAGES,
  });
}

async function showToolbar() {
  root = createRoot(document.createElement('div'));
  await act(async () => {
    root.render(createElement(ViewerContext.Provider, { value: context }, createElement(Toolbar)));
  });
}

async function removeToolbar() {
  await act(async () => { root?.unmount(); });
  root = null;
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mocks.ocrRuns.length = 0;
  mocks.runPdfGenerationBenchmark = vi.fn(async () => ({}));
  context = { bundle: null, setOcrBenchmarkActive: vi.fn() };
});

afterEach(async () => {
  await removeToolbar();
  vi.unstubAllGlobals();
});

it('keeps the live OCR queue paused until the last benchmark has ended', async () => {
  const setPaused = context.setOcrBenchmarkActive;
  await showToolbar();
  const first = mocks.about.onRunOcrBenchmark();
  // A compare view opens and closes: the toolbar is another one now.
  await removeToolbar();
  await showToolbar();
  const second = mocks.about.onRunOcrBoostBenchmark();
  await vi.waitFor(() => expect(mocks.ocrRuns).toHaveLength(2));
  expect(setPaused).toHaveBeenLastCalledWith(true);

  mocks.ocrRuns[0].reject(new Error('stopped'));
  await expect(first).rejects.toThrow('stopped');
  expect(setPaused).not.toHaveBeenCalledWith(false);

  mocks.ocrRuns[1].resolve({});
  await second;
  expect(setPaused).toHaveBeenLastCalledWith(false);
});

it('gives the PDF benchmark the signal that stops it', async () => {
  await showToolbar();
  const { signal } = new AbortController();
  await mocks.about.onRunPdfBenchmark({ signal });
  expect(mocks.runPdfGenerationBenchmark.mock.calls[0][0].signal).toBe(signal);
});
