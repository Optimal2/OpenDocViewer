// @vitest-environment jsdom
// File: src/components/__tests__/toolbarActualSizeButton.test.jsx
/**
 * The toolbar's 1:1 button is active, and therefore disabled, only in the actual-size mode. In the
 * free zoom a page with a larger raster can be shown smaller than 1:1 although the zoom says 100 %.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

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
vi.mock('../DocumentToolbar/ToolbarEndActions.jsx', () => ({ default: () => null }));

const { default: ViewerContext } = await import('../../contexts/viewerContext.js');
const { default: DocumentToolbar } = await import('../DocumentToolbar/DocumentToolbar.jsx');
const { default: usePrintPipeline } = await import('../DocumentToolbar/usePrintPipeline.js');

const noop = () => {};
const REF = { current: null };
const PAGES = [{}, {}];
const CONTEXT = { bundle: null, setOcrBenchmarkActive: noop };
const NEUTRAL_IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };

let root;
let container;
let actualSize;

function Toolbar({ mode }) {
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
    zoom: 1,
    zoomState: { mode, scale: 1 },
    actualSize,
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

/** The 1:1 button of a toolbar at 100 % in the given zoom mode. */
async function showButton(mode) {
  await act(async () => {
    root.render(createElement(ViewerContext.Provider, { value: CONTEXT }, createElement(Toolbar, { mode })));
  });
  return [...container.querySelectorAll('.toolbar-ratio-button')].find((button) => button.textContent === '1:1');
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  actualSize = vi.fn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  vi.unstubAllGlobals();
});

it('can be pressed at 100 % in the free zoom', async () => {
  const button = await showButton('CUSTOM');
  expect(button.disabled).toBe(false);
  await act(async () => { button.click(); });
  expect(actualSize).toHaveBeenCalledTimes(1);
});

it('is active and disabled in the actual-size mode', async () => {
  const button = await showButton('ACTUAL_SIZE');
  expect(button.disabled).toBe(true);
  expect(button.classList.contains('is-active')).toBe(true);
});
