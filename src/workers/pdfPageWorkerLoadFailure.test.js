// File: src/workers/pdfPageWorkerLoadFailure.test.js
/** A PDF that cannot be opened in the page worker leaves nothing of pdf.js running there. */
import { afterEach, expect, it, vi } from 'vitest';

const destroy = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('pdfjs-dist/legacy/build/pdf', () => ({
  GlobalWorkerOptions: {},
  VerbosityLevel: { ERRORS: 0 },
  version: 'test',
  getDocument: () => ({ promise: Promise.reject(new Error('Invalid PDF structure')), destroy }),
}));
afterEach(() => vi.unstubAllGlobals());

it('destroys the loading task of a document that cannot be opened', async () => {
  const worker = { postMessage: vi.fn() };
  vi.stubGlobal('self', worker);
  await import('./pdfPageWorker.js');
  const payload = { sourceBlob: new Blob(['pdf']), sourceKey: 'damaged', pageIndex: 0, variant: 'full' };
  await worker.onmessage({ data: { type: 'renderPdfPageAsset', taskId: 1, payload } });
  expect(worker.postMessage.mock.calls[0][0]).toMatchObject({ taskId: 1, ok: false, error: 'Invalid PDF structure' });
  expect(destroy).toHaveBeenCalledTimes(1);
});
