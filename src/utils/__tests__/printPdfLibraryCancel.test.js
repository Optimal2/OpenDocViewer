// @vitest-environment node
// Cancelling a PDF while the PDF library is still being fetched: the job stops at once, and what
// the fetch does afterwards changes nothing.
import process from 'node:process';
import { expect, it, vi } from 'vitest';

// The fetch of the library stays open until a test settles it.
const library = vi.hoisted(() => {
  let fail = () => {};
  const pending = new Promise((_resolve, reject) => { fail = reject; });
  return { pending, fail: (error) => fail(error) };
});

vi.mock('jspdf', () => library.pending);
vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../printSanitize.js', () => ({ isSafeImageSrc: () => true }));
vi.mock('../printWatermark.js', () => ({ resolveWatermarkAssetSrc: () => null }));
vi.mock('../documentLoadingConfig.js', () => ({ resolveRecommendedWorkerCount: () => 1 }));
vi.mock('../pdfWorkerDispatcher.js', () => ({
  createPdfWithWorkerDispatcher: () => null,
  resolveAutoPdfWorkerBatchSize: () => 1,
}));

import { createPrintPdfBlob } from '../printPdf.js';

const nextTask = () => new Promise((resolve) => { setTimeout(resolve, 0); });

/**
 * Start a one-page PDF and cancel it when the job says that it is fetching the library.
 * @param {function(): void=} afterCancel Runs right after the cancellation.
 * @returns {Promise<*>} The rejection, the text 'made' for a finished PDF, or 'still waiting' when
 *   the job has not ended one task after the cancellation.
 */
async function cancelWhileFetchingLibrary(afterCancel = () => {}) {
  const controller = new AbortController();
  const phases = [];
  const job = createPrintPdfBlob(['data:image/png;base64,AA=='], {
    signal: controller.signal,
    onProgress: (event) => { phases.push(event.phase); },
  }).then(() => 'made', (reason) => reason);

  await vi.waitFor(() => { expect(phases).toContain('loading-library'); });
  controller.abort();
  afterCancel();
  return Promise.race([job, nextTask().then(() => 'still waiting')]);
}

it('stops a cancelled PDF while the PDF library is still being fetched', async () => {
  const outcome = await cancelWhileFetchingLibrary();
  expect(outcome?.name).toBe('AbortError');
});

it('reports a cancelled PDF as cancelled when the fetch of the library fails afterwards', async () => {
  const unhandled = [];
  const onUnhandled = (reason) => { unhandled.push(reason); };
  process.on('unhandledRejection', onUnhandled);
  try {
    const outcome = await cancelWhileFetchingLibrary(() => {
      library.fail(new Error('Failed to fetch dynamically imported module'));
    });
    await nextTask();
    expect(outcome?.name).toBe('AbortError');
    expect(outcome?.code).not.toBe('pdf-library-load-failed');
    expect(unhandled).toEqual([]);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});
