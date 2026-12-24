// @vitest-environment node
// printPdfBlob: a frame that loads slowly is not printed while it is empty, and a print that has not
// been invoked yet can be cancelled.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../pdfWorkerDispatcher.js', () => ({
  createPdfWithWorkerDispatcher: () => null,
  resolveAutoPdfWorkerBatchSize: () => 1,
}));

import { printPdfBlob } from '../printPdf.js';

const BLOB_URL = 'blob:generated-pdf';

/** Stand-in page whose iframe starts on its empty first document, as a real one does. */
function stubPage() {
  let onLoad = () => {};
  const contentWindow = {
    location: { href: 'about:blank' },
    print: vi.fn(),
    focus: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const frame = {
    style: {},
    contentWindow,
    setAttribute: () => {},
    addEventListener: (name, listener) => { if (name === 'load') onLoad = listener; },
    remove: vi.fn(),
  };
  const open = vi.fn(() => null);
  vi.stubGlobal('document', { createElement: () => frame, body: { appendChild: () => {} } });
  vi.stubGlobal('window', {
    setTimeout: (callback, delayMs) => setTimeout(callback, delayMs),
    open,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal('URL', { createObjectURL: () => BLOB_URL, revokeObjectURL: () => {} });
  const load = () => {
    contentWindow.location.href = BLOB_URL;
    onLoad();
  };
  return { frame, open, load, print: contentWindow.print };
}

/** Start the print. The outcome is 'printed' or the error. */
const startPrint = (options) => printPdfBlob(new Blob(['%PDF'], { type: 'application/pdf' }), options)
  .then(() => 'printed', (error) => error);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('waits for a PDF that loads slowly and prints it once', async () => {
  const { open, load, print } = stubPage();
  const outcome = startPrint();
  vi.advanceTimersByTime(4000);
  expect(print).not.toHaveBeenCalled();

  load();
  vi.advanceTimersByTime(30000);
  expect(print).toHaveBeenCalledTimes(1);
  expect(open).not.toHaveBeenCalled();
  expect(await outcome).toBe('printed');
});

it('uses the fallback window when the PDF never loads', async () => {
  const { open, print } = stubPage();
  const outcome = startPrint();
  vi.advanceTimersByTime(30000);
  expect(open).toHaveBeenCalledTimes(1);
  expect(print).not.toHaveBeenCalled();
  expect(await outcome).toBeInstanceOf(Error);
});

it('does not print when it is cancelled between the load event and the print', async () => {
  const { frame, open, load, print } = stubPage();
  const controller = new AbortController();
  const outcome = startPrint({ signal: controller.signal });
  load();
  vi.advanceTimersByTime(100);
  controller.abort();
  vi.advanceTimersByTime(30000);
  expect(print).not.toHaveBeenCalled();
  expect(open).not.toHaveBeenCalled();
  expect(frame.remove).toHaveBeenCalledTimes(1);
  expect((await outcome).name).toBe('AbortError');
});
