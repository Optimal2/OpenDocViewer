/** @vitest-environment node */
// pdf.js remembers a failed fetch of its worker script until the page is reloaded. The main-thread
// renderer therefore fetches the script first and does not call pdf.js when that fails.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const pdfjs = vi.hoisted(() => ({ getDocument: null }));

vi.mock('pdfjs-dist/legacy/build/pdf', () => ({
  GlobalWorkerOptions: {},
  getDocument: (options) => pdfjs.getDocument(options),
}));
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({
  default: 'https://host.example/app/assets/pdf.worker.js',
}));
vi.mock('../pageAssetWorkerPool.js', () => ({ createPageAssetWorkerPool: () => null }));
vi.mock('../pdfPageWorkerPool.js', () => ({ createPdfPageWorkerPool: () => null }));

const script = () => new Response('export {};', { headers: { 'content-type': 'text/javascript' } });

let fetchMock;
let renderer;

beforeEach(async () => {
  // The script module remembers a script it has fetched, so every test needs its own copy.
  vi.resetModules();
  const { PageAssetRenderer } = await import('../pageAssetRenderer.js');
  vi.useFakeTimers();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  pdfjs.getDocument = vi.fn(() => ({ promise: Promise.resolve({ numPages: 3 }), destroy: async () => {} }));
  renderer = new PageAssetRenderer({
    tempStore: { getArrayBuffer: async () => new ArrayBuffer(8) },
    config: { backend: 'main-only' },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Open the PDF, with the waits between the attempts skipped. */
async function openPdf() {
  const outcome = renderer.getPdfDocument('a').then(() => 'opened', () => 'failed');
  await vi.runAllTimersAsync();
  return outcome;
}

it('keeps pdf.js away from a worker script that cannot be fetched and opens the PDF at the next request', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
  expect(await openPdf()).toBe('failed');
  expect(pdfjs.getDocument).not.toHaveBeenCalled();

  fetchMock.mockImplementation(async () => script());
  expect(await openPdf()).toBe('opened');
  expect(pdfjs.getDocument).toHaveBeenCalledTimes(1);
});

it('does not open a PDF when the renderer is disposed while the worker script is fetched', async () => {
  let answer = () => {};
  fetchMock.mockImplementation(() => new Promise((resolve) => { answer = () => resolve(script()); }));
  const outcome = renderer.getPdfDocument('a').then(() => 'opened', () => 'failed');
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

  await renderer.dispose();
  answer();

  expect(await outcome).toBe('failed');
  expect(pdfjs.getDocument).not.toHaveBeenCalled();
});
