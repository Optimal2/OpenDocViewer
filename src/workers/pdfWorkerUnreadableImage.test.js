// @vitest-environment node
// File: src/workers/pdfWorkerUnreadableImage.test.js
/**
 * A page image that the PDF worker cannot read fails the job. The caller then makes the PDF on the
 * main thread, which names the page to the user.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('jspdf', () => {
  class JsPdfMock {
    addPage() {}
    addImage() {}
    addFileToVFS() {}
    addFont() {}
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    setFillColor() {}
    rect() {}
    text() {}
    getTextWidth(text) { return String(text).length * 4; }
    output() { return new Blob(['%PDF'], { type: 'application/pdf' }); }
  }
  return { jsPDF: JsPdfMock, default: { jsPDF: JsPdfMock } };
});

const READABLE = 'blob:readable';
const MISSING = 'blob:missing';
const DAMAGED = 'blob:damaged';

const worker = { postMessage: vi.fn() };

beforeEach(async () => {
  worker.postMessage.mockClear();
  worker.FileReaderSync = class { readAsDataURL() { return 'data:image/png;base64,AA=='; } };
  vi.stubGlobal('self', worker);
  vi.stubGlobal('fetch', vi.fn(async (url) => (url === MISSING
    ? { ok: false, status: 404 }
    : { ok: true, blob: async () => new Blob([url], { type: 'image/png' }) })));
  vi.stubGlobal('createImageBitmap', vi.fn(async (blob) => {
    if (await blob.text() === DAMAGED) throw new Error('The image could not be decoded.');
    return { width: 32, height: 24, close: () => {} };
  }));
  await import('./pdfWorker.js');
});
afterEach(() => vi.unstubAllGlobals());

/** Run a job with these page images and return its final messages. */
async function runJob(urls) {
  await worker.onmessage({ data: { type: 'createPdf', job: {
    urls,
    sourceFormats: [],
    pagePlans: urls.map(() => ({})),
    pdfCfg: {},
    workerPlan: { imageLoadConcurrency: 1 },
  } } });
  return worker.postMessage.mock.calls.map(([message]) => message).filter(({ type }) => type !== 'progress');
}

it('returns the PDF when every page image can be read', async () => {
  const messages = await runJob([READABLE, READABLE]);
  expect(messages).toEqual([{ type: 'result', blob: expect.any(Blob) }]);
});

it.each([
  ['fetched', MISSING, 'Failed to fetch image for PDF worker: 404'],
  ['decoded', DAMAGED, 'The image could not be decoded.'],
])('reports an error and returns no PDF when a page image cannot be %s', async (_label, url, error) => {
  const messages = await runJob([READABLE, url]);
  expect(messages).toEqual([{ type: 'error', error }]);
});
