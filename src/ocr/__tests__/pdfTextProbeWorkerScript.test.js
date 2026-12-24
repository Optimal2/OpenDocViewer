// @vitest-environment node
// File: src/ocr/__tests__/pdfTextProbeWorkerScript.test.js
/**
 * pdf.js remembers a failed fetch of its worker script until the page is reloaded. The text prober
 * therefore fetches the script first and does not call pdf.js when that fails.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const pdfjs = vi.hoisted(() => ({ getDocument: null }));

vi.mock('pdfjs-dist/legacy/build/pdf', () => ({
  GlobalWorkerOptions: {},
  getDocument: (options) => pdfjs.getDocument(options),
}));
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({
  default: 'https://host.example/app/assets/pdf.worker.js',
}));

const script = () => new Response('export {};', { headers: { 'content-type': 'text/javascript' } });

let fetchMock;
let prober;

beforeEach(async () => {
  // The script module remembers a script it has fetched, so every test needs its own copy.
  vi.resetModules();
  const { createPdfTextProber } = await import('../pdfTextProbe.js');
  vi.useFakeTimers();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  const document = {
    getPage: async () => ({ getTextContent: async () => ({ items: [] }), cleanup: () => {} }),
    destroy: async () => {},
  };
  pdfjs.getDocument = vi.fn(() => ({ promise: Promise.resolve(document), destroy: async () => {} }));
  prober = createPdfTextProber({ readSourceArrayBuffer: async () => new ArrayBuffer(8) });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Probe the first page, with the waits between the attempts skipped. */
async function probePage() {
  const outcome = prober.probe('a', 0).then(({ verdict }) => verdict, () => 'failed');
  await vi.runAllTimersAsync();
  return outcome;
}

it('keeps pdf.js away from a worker script that cannot be fetched and reads the text at the next probe', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
  expect(await probePage()).toBe('failed');
  expect(pdfjs.getDocument).not.toHaveBeenCalled();

  fetchMock.mockImplementation(async () => script());
  expect(await probePage()).toBe('empty');
  expect(pdfjs.getDocument).toHaveBeenCalledTimes(1);
});
