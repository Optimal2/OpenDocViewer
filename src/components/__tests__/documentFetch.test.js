// File: src/components/__tests__/documentFetch.test.js
// @vitest-environment node
/**
 * Fetching the bytes of one source. The loader tests replace this function, so its own rules are
 * checked here: complete bytes in order, or an error that says what went wrong.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('pdfjs-dist/legacy/build/pdf', () => ({ GlobalWorkerOptions: {} }));
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({ default: '' }));
vi.mock('utif2', () => ({ decode: () => [] }));

import { fetchAndArrayBuffer } from '../DocumentLoader/documentLoaderUtils.js';

const URL_OF_SOURCE = 'https://host.example/files/a.pdf';

/** Answer with these chunks and without a Content-Length header. */
function answerWithChunks(...chunks) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ReadableStream({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(Uint8Array.from(chunk)));
      controller.close();
    },
  }))));
}

describe('fetchAndArrayBuffer', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('rejects an HTTP error with its status instead of returning the error page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('error page', { status: 503 })));

    await expect(fetchAndArrayBuffer(URL_OF_SOURCE)).rejects.toMatchObject({ status: 503, isHttpError: true });
  });

  it('joins the chunks of the body in order', async () => {
    answerWithChunks([1, 2, 3], [4], [5, 6]);

    const buffer = await fetchAndArrayBuffer(URL_OF_SOURCE, { maxBytes: 6 });

    expect(Array.from(new Uint8Array(buffer))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('rejects a body above the size limit when the server does not announce its size', async () => {
    answerWithChunks([1, 2, 3, 4], [5, 6, 7, 8]);

    await expect(fetchAndArrayBuffer(URL_OF_SOURCE, { maxBytes: 6 }))
      .rejects.toMatchObject({ code: 'document-fetch-too-large', maxBytes: 6 });
  });

  it('reports a timeout when the body stops arriving', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubGlobal('fetch', vi.fn(async (_url, { signal }) => new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(Uint8Array.from([1, 2, 3]));
        signal.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')));
      },
    }))));

    const outcome = expect(fetchAndArrayBuffer(URL_OF_SOURCE, { timeoutMs: 5000 }))
      .rejects.toMatchObject({ code: 'document-fetch-timeout', timeoutMs: 5000 });
    await vi.advanceTimersByTimeAsync(5000);

    await outcome;
  });
});
