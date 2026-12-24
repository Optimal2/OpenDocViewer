// File: src/components/__tests__/documentLoaderResources.test.js
// @vitest-environment node
/**
 * What the loader helpers let go of when they fail: the pdf.js loading task (and its worker) of a
 * PDF that cannot be opened, and the transfer of a file that is refused.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pdfjs = vi.hoisted(() => ({ getDocument: null }));

vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('pdfjs-dist/legacy/build/pdf', () => ({
  GlobalWorkerOptions: {},
  getDocument: (options) => pdfjs.getDocument(options),
}));
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({ default: '' }));
vi.mock('utif2', () => ({ decode: () => [] }));

import { fetchAndArrayBuffer, getTotalPages } from '../DocumentLoader/documentLoaderUtils.js';

const URL_OF_SOURCE = 'https://host.example/files/a.pdf';

describe('getTotalPages', () => {
  it('destroys the loading task of a PDF that cannot be opened', async () => {
    const destroy = vi.fn(async () => {});
    pdfjs.getDocument = () => ({ promise: Promise.reject(new Error('Invalid PDF structure')), destroy });

    await expect(getTotalPages(new ArrayBuffer(8), 'pdf')).rejects.toThrow('Invalid PDF structure');

    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it('counts the pages of a PDF and destroys its loading task', async () => {
    const destroy = vi.fn(async () => {});
    pdfjs.getDocument = () => ({ promise: Promise.resolve({ numPages: 3 }), destroy });

    await expect(getTotalPages(new ArrayBuffer(8), 'pdf')).resolves.toBe(3);

    expect(destroy).toHaveBeenCalledTimes(1);
  });
});

describe('fetchAndArrayBuffer', () => {
  /** The signal the request was made with. */
  let signal;

  const answerWith = (makeResponse) => vi.stubGlobal('fetch', vi.fn(async (_url, init) => {
    signal = init.signal;
    return makeResponse();
  }));
  /** A body that never ends. */
  const endlessBody = () => new ReadableStream({ start() {} });

  beforeEach(() => { signal = null; });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('ends the transfer of a file whose announced size is above the limit', async () => {
    answerWith(() => new Response(endlessBody(), { headers: { 'content-length': '100' } }));

    await expect(fetchAndArrayBuffer(URL_OF_SOURCE, { maxBytes: 6 }))
      .rejects.toMatchObject({ code: 'document-fetch-too-large', sizeBytes: 100 });

    expect(signal.aborted).toBe(true);
  });

  it('ends the transfer of an HTTP error page', async () => {
    answerWith(() => new Response(endlessBody(), { status: 503 }));

    await expect(fetchAndArrayBuffer(URL_OF_SOURCE)).rejects.toMatchObject({ status: 503, isHttpError: true });

    expect(signal.aborted).toBe(true);
  });

  it('leaves the signal of a complete transfer and the caller\'s own signal alone', async () => {
    const caller = new AbortController();
    answerWith(() => new Response(Uint8Array.from([1, 2, 3])));
    await fetchAndArrayBuffer(URL_OF_SOURCE, { signal: caller.signal });
    expect(signal.aborted).toBe(false);

    answerWith(() => new Response(endlessBody(), { status: 503 }));
    await expect(fetchAndArrayBuffer(URL_OF_SOURCE, { signal: caller.signal })).rejects.toMatchObject({ status: 503 });
    expect(caller.signal.aborted).toBe(false);
  });
});
