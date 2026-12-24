/** @vitest-environment node */
// The source caches of PageAssetRenderer: a failed read, PDF opening or TIFF decoding is not kept,
// so a retry of the page can succeed, and pages requested together share one TIFF decoding.
import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('pdfjs-dist/legacy/build/pdf', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({ default: '' }));
vi.mock('utif2', () => ({ decode: vi.fn(), decodeImage: vi.fn(), toRGBA8: vi.fn() }));
vi.mock('../pageAssetWorkerPool.js', () => ({ createPageAssetWorkerPool: () => null }));
vi.mock('../pdfPageWorkerPool.js', () => ({ createPdfPageWorkerPool: () => null }));

import { getDocument } from 'pdfjs-dist/legacy/build/pdf';
import { decode } from 'utif2';
import { PageAssetRenderer } from '../pageAssetRenderer.js';

let getArrayBuffer;
let renderer;

beforeEach(() => {
  getDocument.mockReset();
  decode.mockReset();
  getArrayBuffer = vi.fn(async () => new ArrayBuffer(8));
  renderer = new PageAssetRenderer({ tempStore: { getArrayBuffer }, config: { backend: 'main-only' } });
});

/** The outcome of one call, so that a failed retry shows up as a failed comparison. */
const outcome = (promise) => promise.then(() => 'done', (error) => error.message);

it('reads the source again after a failed read', async () => {
  getArrayBuffer.mockRejectedValueOnce(new Error('read failed'));

  expect(await outcome(renderer.getSourceBuffer('a'))).toBe('read failed');
  expect(await outcome(renderer.getSourceBuffer('a'))).toBe('done');
});

it('opens a PDF again after a failed opening', async () => {
  getDocument.mockImplementationOnce(() => ({ promise: Promise.reject(new Error('open failed')) }));
  getDocument.mockImplementation(() => ({ promise: Promise.resolve({ numPages: 1 }) }));

  expect(await outcome(renderer.getPdfDocument('a'))).toBe('open failed');
  expect(await outcome(renderer.getPdfDocument('a'))).toBe('done');
});

it('decodes a TIFF again after a failed decoding', async () => {
  decode.mockImplementationOnce(() => { throw new Error('decode failed'); });
  decode.mockImplementation(() => [{ width: 1, height: 1 }]);

  expect(await outcome(renderer.getTiffDocument('a'))).toBe('decode failed');
  expect(await outcome(renderer.getTiffDocument('a'))).toBe('done');
});

it('decodes a TIFF once when several of its pages are requested together', async () => {
  decode.mockImplementation(() => [{ width: 1, height: 1 }, { width: 1, height: 1 }]);

  const documents = await Promise.all([renderer.getTiffDocument('a'), renderer.getTiffDocument('a')]);

  expect(decode).toHaveBeenCalledTimes(1);
  expect(documents[1].ifds).toBe(documents[0].ifds);
});
