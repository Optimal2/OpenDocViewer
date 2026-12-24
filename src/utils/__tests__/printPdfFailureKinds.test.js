// @vitest-environment node
// What a PDF that is not made says about the reason: cancelled while its pages were collected, or
// the PDF library could not be fetched.
import { expect, it, vi } from 'vitest';

vi.mock('jspdf', () => { throw new Error('Failed to fetch dynamically imported module'); });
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

import { createPrintPdfBlob, handlePdfOutput } from '../printPdf.js';

/** Cancel while the renderer collects the pages; it then stops the way `signal.reason` says. */
async function cancelDuringCollection() {
  const controller = new AbortController();
  let request = null;
  // Not a vi.fn: the parameter count tells the PDF code that pages can be requested by index.
  const getAllPrintableDataUrls = async (pageIndexes, options) => {
    request = { pageIndexes, options };
    controller.abort();
    throw controller.signal.reason;
  };
  const ref = { current: { getAllPrintableDataUrls, releasePrintableDataUrls: () => {} } };
  const error = await handlePdfOutput(ref, [1, 2], { signal: controller.signal, deferOutput: true })
    .then(() => null, (reason) => reason);
  return { controller, error, request };
}

it('gives the renderer the signal, so that it can stop between pages', async () => {
  const { controller, request } = await cancelDuringCollection();
  expect(request.pageIndexes).toEqual([0, 1]);
  expect(request.options?.signal).toBe(controller.signal);
});

it('reports a cancelled page collection as cancelled, not as failed', async () => {
  const { error } = await cancelDuringCollection();
  expect(error?.name).toBe('AbortError');
});

it('names a PDF library that could not be fetched with a code, without build advice', async () => {
  const error = await createPrintPdfBlob(['data:image/png;base64,AA==']).then(() => null, (reason) => reason);
  expect(error?.code).toBe('pdf-library-load-failed');
  expect(error.message).not.toMatch(/npm|package|build/i);
});
