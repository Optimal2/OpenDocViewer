// @vitest-environment node
// File: src/utils/__tests__/pdfjsDocumentOptionsFetch.test.js
/**
 * pdf.js asks once for the codec of a scanned page and leaves the image out when it does not get it.
 * The node environment has no `document`, like the page worker.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { withPdfJsDocumentOptions } from '../pdfjsDocumentOptions.js';

const WASM_BASE_URL = 'https://host.example/app/pdfjs/wasm/';
const CODEC_BYTES = [0, 97, 115, 109];

const codecResponse = () => ({ ok: true, status: 200, arrayBuffer: async () => new Uint8Array(CODEC_BYTES).buffer });
const errorResponse = (status) => ({ ok: false, status });

let fetchMock;

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Ask for the codec the way pdf.js does, and report how it went. */
async function requestCodec() {
  const { BinaryDataFactory } = withPdfJsDocumentOptions({});
  expect(BinaryDataFactory).toBeTypeOf('function');
  const factory = new BinaryDataFactory({ cMapUrl: null, standardFontDataUrl: null, wasmUrl: WASM_BASE_URL });
  const outcome = factory.fetch({ kind: 'wasmUrl', filename: 'jbig2.wasm' })
    .then((data) => ({ bytes: Array.from(data) }), () => ({ failed: true }));
  await vi.runAllTimersAsync();
  return outcome;
}

describe('fetching a pdf.js codec', () => {
  it('reads the codec without a document', async () => {
    fetchMock.mockResolvedValue(codecResponse());
    expect(await requestCodec()).toEqual({ bytes: CODEC_BYTES });
    expect(fetchMock.mock.calls).toEqual([[`${WASM_BASE_URL}jbig2.wasm`]]);
  });

  it('gets the codec after a lost connection and a server error', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(errorResponse(503))
      .mockResolvedValueOnce(codecResponse());
    expect(await requestCodec()).toEqual({ bytes: CODEC_BYTES });
  });

  it('gives up at once when the server does not have the file, so the script decoder is used', async () => {
    fetchMock.mockResolvedValue(errorResponse(404));
    expect(await requestCodec()).toEqual({ failed: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('gives up after three attempts', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await requestCodec()).toEqual({ failed: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
