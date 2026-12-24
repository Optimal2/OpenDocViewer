// @vitest-environment node
// File: src/components/__tests__/documentLoaderWorkerScript.test.js
/**
 * pdf.js remembers a failed fetch of its worker script until the page is reloaded. The page count
 * therefore fetches the script first and does not call pdf.js when that fails.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const WORKER_URL = 'https://host.example/app/assets/pdf.worker.js';

const pdfjs = vi.hoisted(() => ({ getDocument: null }));

vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('pdfjs-dist/legacy/build/pdf', () => ({
  GlobalWorkerOptions: {},
  getDocument: (options) => pdfjs.getDocument(options),
}));
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({
  default: 'https://host.example/app/assets/pdf.worker.js',
}));
vi.mock('utif2', () => ({ decode: () => [] }));

const script = () => new Response('export {};', { headers: { 'content-type': 'text/javascript' } });
const signInPage = () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } });

let fetchMock;
let getTotalPages;

beforeEach(async () => {
  // The module remembers a script it has fetched, so every test needs its own copy.
  vi.resetModules();
  ({ getTotalPages } = await import('../DocumentLoader/documentLoaderUtils.js'));
  vi.useFakeTimers();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  pdfjs.getDocument = vi.fn(() => ({ promise: Promise.resolve({ numPages: 3 }), destroy: async () => {} }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Count the pages of a PDF, with the waits between the attempts skipped. */
async function countPages() {
  const outcome = getTotalPages(new ArrayBuffer(8), 'pdf').then((pages) => pages, () => 'failed');
  await vi.runAllTimersAsync();
  return outcome;
}

it('keeps pdf.js away from a worker script that cannot be fetched and tries again for the next PDF', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
  expect(await countPages()).toBe('failed');
  expect(pdfjs.getDocument).not.toHaveBeenCalled();

  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => script());
  expect(await countPages()).toBe(3);
  expect(fetchMock.mock.calls).toEqual([[WORKER_URL]]);
});

it('counts the pages after a short interruption', async () => {
  fetchMock
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockResolvedValueOnce(new Response('', { status: 503 }))
    .mockImplementation(async () => script());

  expect(await countPages()).toBe(3);
  expect(fetchMock).toHaveBeenCalledTimes(3);
});

it('does not take another page for the worker script', async () => {
  fetchMock.mockImplementation(async () => signInPage());

  expect(await countPages()).toBe('failed');
  expect(pdfjs.getDocument).not.toHaveBeenCalled();
});

it('fetches the worker script once for several PDFs', async () => {
  fetchMock.mockImplementation(async () => script());

  expect(await Promise.all([countPages(), countPages()])).toEqual([3, 3]);
  expect(await countPages()).toBe(3);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
