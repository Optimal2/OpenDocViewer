// @vitest-environment jsdom
// File: src/components/__tests__/printPipelineHeldEscape.test.jsx
/**
 * Escape while a PDF is made asks whether to cancel, once per press: the repeats of a held key do
 * not ask again after the question has been answered.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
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
  // The PDF is never finished.
  handlePdfOutput: vi.fn(() => new Promise(() => {})),
  handlePdfCurrent: vi.fn(),
  handlePdfCurrentComparison: vi.fn(),
  handlePdfCompareOverlay: vi.fn(),
  handlePdfCompareCurtain: vi.fn(),
  downloadPdfBlob: vi.fn(),
  printPdfBlob: vi.fn(),
}));

vi.mock('../../utils/printUtils.js', () => printUtils);
vi.mock('../../logging/userLogger.js', () => ({ default: { submitPrint: vi.fn() } }));
vi.mock('../DocumentToolbar/usePdfPrebuildAllPages.js', () => {
  const prebuild = { status: { state: 'off', completed: 0, total: 0, error: '', paused: false }, getCachedBlob: () => null, cancel: () => {} };
  return { default: () => prebuild };
});
vi.mock('react-i18next', () => {
  const t = (key, options) => (options && options.defaultValue) || key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});

const { default: usePrintPipeline } = await import('../DocumentToolbar/usePrintPipeline.js');

const PAGES = [{ documentId: 'doc-1' }, { documentId: 'doc-2' }, { documentId: 'doc-3' }];
const REF = { current: null };
const NOOP = () => {};

let root;
let pipeline;
let confirm;

function Harness() {
  pipeline = usePrintPipeline({
    pageNumber: 1,
    totalPages: PAGES.length,
    sessionTotalPages: PAGES.length,
    allPages: PAGES,
    documentRenderRef: REF,
    compareRef: REF,
    viewerContainerRef: REF,
    isPrintDialogOpen: false,
    openPrintDialog: NOOP,
    closePrintDialog: NOOP,
  });
  return null;
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // The user answers that the PDF is to be made.
  confirm = vi.fn(() => false);
  vi.stubGlobal('confirm', confirm);
  vi.useFakeTimers();
  root = createRoot(document.createElement('div'));
  await act(async () => root.render(createElement(Harness)));
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function pressEscape(repeat) {
  const event = new KeyboardEvent('keydown', { key: 'Escape', repeat, bubbles: true, cancelable: true });
  await act(async () => { window.dispatchEvent(event); });
  return event;
}

it('asks once for a held Escape and again for a new press', async () => {
  await act(async () => pipeline.handlePrintSubmit({
    reason: '', forWhom: '', printBackend: 'pdf', printAction: 'print', mode: 'advanced', sequence: [1, 2],
  }));
  // Past the submit delay (30 ms) and the PDF start delay (50 ms).
  await act(async () => { await vi.advanceTimersByTimeAsync(100); });
  expect(pipeline.pdfProgress.open).toBe(true);

  await pressEscape(false);
  expect(confirm).toHaveBeenCalledTimes(1);
  const repeat = await pressEscape(true);
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(repeat.defaultPrevented).toBe(true);
  await pressEscape(false);
  expect(confirm).toHaveBeenCalledTimes(2);
});
