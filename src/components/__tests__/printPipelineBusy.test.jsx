// @vitest-environment jsdom
// File: src/components/__tests__/printPipelineBusy.test.jsx
/**
 * The print pipeline while a PDF is being made, waits to be opened or is on its way to the browser:
 * nothing new is started on top of it, and Cancel does what it says.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, useState } from 'react';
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
  printPdfBlob: vi.fn(),
}));
const submitPrint = vi.hoisted(() => vi.fn());

vi.mock('../../utils/printUtils.js', () => printUtils);
vi.mock('../../logging/userLogger.js', () => ({ default: { submitPrint } }));
vi.mock('../DocumentToolbar/usePdfPrebuildAllPages.js', () => {
  const prebuild = { status: { state: 'off', completed: 0, total: 0, error: '', paused: false }, getCachedBlob: () => null, cancel: () => {} };
  return { default: () => prebuild };
});
vi.mock('react-i18next', () => {
  const t = (key, options) => (options && options.defaultValue) || key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});

const { default: usePrintPipeline } = await import('../DocumentToolbar/usePrintPipeline.js');

const PAGES = Array.from({ length: 9 }, (_value, index) => ({ documentId: `doc-${index + 1}` }));
const REF = { current: null };
const COMMON = { reason: '', forWhom: '', printBackend: 'pdf', printAction: 'print' };
const ALL_PAGES = { ...COMMON, mode: 'all', allScope: 'session' };
const SOME_PAGES = { ...COMMON, mode: 'advanced', sequence: [1, 2] };
const OTHER_PAGES = { ...COMMON, mode: 'advanced', sequence: [5] };
const makePdf = () => new Blob(['%PDF'], { type: 'application/pdf' });

let root;
let pipeline;
let dialogOpen;
/** Opens the dialog the way the print shortcut does: without asking the pipeline. */
let openDialog;

function Harness() {
  const [open, setOpen] = useState(false);
  dialogOpen = open;
  openDialog = () => setOpen(true);
  pipeline = usePrintPipeline({
    pageNumber: 1,
    totalPages: PAGES.length,
    sessionTotalPages: PAGES.length,
    allPages: PAGES,
    documentRenderRef: REF,
    compareRef: REF,
    viewerContainerRef: REF,
    isPrintDialogOpen: open,
    openPrintDialog: openDialog,
    closePrintDialog: () => setOpen(false),
  });
  return null;
}

const advance = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

/** Submit, and pass the submit delay (30 ms) and the PDF start delay (50 ms). */
async function submit(detail) {
  await act(async () => pipeline.handlePrintSubmit(detail));
  await advance(100);
}

/** Start a PDF of some pages and continue working while it is made. */
async function startPdfInBackground() {
  const job = { signal: null, finish: () => {} };
  printUtils.handlePdfOutput.mockImplementationOnce((_ref, _pages, options) => {
    job.signal = options.signal;
    return new Promise((resolve) => { job.finish = resolve; });
  });
  await submit(SOME_PAGES);
  await act(async () => pipeline.minimizePdfProgress());
  expect(pipeline.isPdfOutputLocked).toBe(true);
  return job;
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.clearAllMocks();
  printUtils.handlePdfOutput.mockImplementation(async () => makePdf());
  printUtils.printPdfBlob.mockImplementation(async () => {});
  root = createRoot(document.createElement('div'));
  await act(async () => root.render(createElement(Harness)));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a new print while a PDF is made in the background', () => {
  it.each([
    ['a PDF that has to be made', OTHER_PAGES],
    ['a PDF that is kept from before', ALL_PAGES],
  ])('leaves the running PDF alone when the print is %s', async (_label, detail) => {
    // Makes the PDF of all pages, which is then kept.
    await submit(ALL_PAGES);
    await advance(5000);
    const job = await startPdfInBackground();
    submitPrint.mockClear();
    printUtils.printPdfBlob.mockClear();

    await submit(detail);
    expect(submitPrint).not.toHaveBeenCalled();
    expect(printUtils.printPdfBlob).not.toHaveBeenCalled();
    expect(job.signal.aborted).toBe(false);

    await act(async () => job.finish(makePdf()));
    await advance(5000);
    expect(pipeline.pdfProgress).toMatchObject({ phase: 'ready', minimized: true });
  });

  it('keeps a finished PDF that waits to be opened', async () => {
    const job = await startPdfInBackground();
    const pdf = makePdf();
    await act(async () => job.finish(pdf));
    submitPrint.mockClear();

    await submit(OTHER_PAGES);
    expect(submitPrint).not.toHaveBeenCalled();
    expect(pipeline.pdfProgress.phase).toBe('ready');

    await act(async () => pipeline.finishPendingPdfOutput());
    expect(printUtils.printPdfBlob).toHaveBeenCalledTimes(1);
    expect(printUtils.printPdfBlob.mock.calls[0][0]).toBe(pdf);
  });

  it('does not show the dialog that the print shortcut opens until the PDF is done', async () => {
    const job = await startPdfInBackground();
    await act(async () => openDialog());
    expect(dialogOpen).toBe(false);
    expect(pipeline.dialogProps.isOpen).toBe(false);

    await act(async () => job.finish(makePdf()));
    await act(async () => pipeline.finishPendingPdfOutput());
    await act(async () => openDialog());
    expect(pipeline.dialogProps.isOpen).toBe(true);
  });
});

describe('Cancel when the PDF is finished', () => {
  let confirm;
  beforeEach(() => {
    confirm = vi.fn(() => true);
    vi.stubGlobal('confirm', confirm);
  });

  it('stops a print preview that has not opened yet', async () => {
    printUtils.printPdfBlob.mockImplementation((_blob, options) => new Promise((_resolve, reject) => {
      options?.signal?.addEventListener('abort', () => reject(new DOMException('Cancelled', 'AbortError')));
    }));
    await submit(SOME_PAGES);
    expect(pipeline.pdfProgress.phase).toBe('opening-preview');

    await act(async () => pipeline.requestCancelPdfProgress());
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(pipeline.pdfProgress).toMatchObject({ phase: 'cancelled', error: '' });
    await advance(1000);
    expect(pipeline.pdfProgress.open).toBe(false);
  });

  it.each([
    ['the file has been handed to the browser', 'download', 'downloading'],
    ['the preview has opened', 'print', 'opening-preview'],
  ])('only closes the notice when %s', async (_label, printAction, phase) => {
    await submit({ ...SOME_PAGES, printAction });
    expect(pipeline.pdfProgress).toMatchObject({ open: true, phase });

    await act(async () => pipeline.requestCancelPdfProgress());
    expect(confirm).not.toHaveBeenCalled();
    expect(pipeline.pdfProgress.open).toBe(false);
  });
});

it('tells the user what to do when the PDF library cannot be fetched', async () => {
  printUtils.handlePdfOutput.mockImplementation(async () => {
    throw Object.assign(new Error('The PDF library could not be fetched.'), { code: 'pdf-library-load-failed' });
  });
  await submit(SOME_PAGES);
  expect(pipeline.pdfProgress.phase).toBe('error');
  expect(pipeline.pdfProgress.error).toMatch(/reload the viewer/);
});
