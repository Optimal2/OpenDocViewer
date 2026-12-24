// @vitest-environment jsdom
// File: src/components/__tests__/documentLoaderFileDelivery.test.jsx
/**
 * DocumentLoader and the files of one document: the page numbers continue from file to file, a file
 * whose first answer is a temporary gateway status is asked for again, and a source pack that ends
 * inside a file gives way to that file's own URL.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import DocumentLoader from '../DocumentLoader/DocumentLoader.js';
import { fetchAndArrayBuffer, getTotalPages } from '../DocumentLoader/documentLoaderUtils.js';
import { makeExplicitSource } from '../DocumentLoader/sources/explicitListSource.js';
import ViewerContext from '../../contexts/viewerContext.js';

vi.mock('../DocumentLoader/documentLoaderUtils.js', () => ({
  getTotalPages: vi.fn(), generateDocumentList: () => [], generateDemoList: () => [],
  fetchAndArrayBuffer: vi.fn(),
}));
vi.mock('../DocumentLoader/LoadPressureDialog.jsx', () => ({ default: () => null }));
vi.mock('../../logging/systemLogger.js', () => ({ default: { debug() {}, info() {}, warn() {}, error() {} } }));

const encoder = new TextEncoder();
const pdfBytes = (text) => Uint8Array.from(encoder.encode(`%PDF-1.7\n${text}`));
const PACK_URL = 'https://example.test/gateway/source-pack/session-pack';
const fileUrl = (name) => `https://example.test/files/${name}.pdf`;
/** The two files of the document. Their sizes differ, so a test can tell them apart. */
const FILES = { [fileUrl('a')]: pdfBytes('first synthetic file'), [fileUrl('b')]: pdfBytes('second synthetic file, longer') };

let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
  vi.mocked(getTotalPages).mockReset().mockResolvedValue(1);
  vi.mocked(fetchAndArrayBuffer).mockReset().mockImplementation(async (url, options) => {
    options.onResponse({ headers: new Headers({ 'Content-Type': 'application/pdf' }) });
    return FILES[url].slice().buffer;
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** One document with the files a and b. */
const twoFileDocument = (integration) => makeExplicitSource({
  integration,
  documents: [{ documentId: 'document', files: ['a', 'b'].map((name) => ({ id: name, url: fileUrl(name), ext: 'pdf' })) }],
}).items;

/** Run the loader to its end and return the pages it inserted and the files it stored. */
async function load(sourceList) {
  const pages = [];
  const stored = [];
  const setLoadingRunActive = vi.fn();
  const api = Object.fromEntries(['ensurePageAsset', 'setError', 'setWorkerCount', 'setPlannedPageCount',
    'addMessage', 'scheduleSourceWarmup', 'recordLoaderPhaseTiming', 'registerSourceDescriptor']
    .map((key) => [key, vi.fn()]));
  Object.assign(api, {
    setLoadingRunActive,
    initializeDocumentSession: async () => {},
    storeSourceBlob: async ({ originalUrl, blob }) => { stored.push([originalUrl, blob.size]); return {}; },
    insertPagesAtIndex: (inserted, index) => pages.splice(index, 0, ...inserted),
    patchPageAtIndex: (index, patch) => {
      pages[index] = { ...pages[index], ...(typeof patch === 'function' ? patch(pages[index]) : patch) };
    },
  });
  await act(async () => {
    root.render(createElement(ViewerContext.Provider, { value: api }, createElement(DocumentLoader, { sourceList })));
  });
  await vi.waitFor(() => {
    expect(setLoadingRunActive).toHaveBeenCalledWith(true);
    expect(setLoadingRunActive.mock.lastCall).toEqual([false]);
  }, { timeout: 30000 });
  return { pages, stored };
}

const requestedUrls = () => vi.mocked(fetchAndArrayBuffer).mock.calls.map(([url]) => url);

it('continues the page numbers and the page total after a file with several pages', async () => {
  vi.mocked(getTotalPages).mockImplementation(async (buffer) => (
    buffer.byteLength === FILES[fileUrl('a')].length ? 3 : 2
  ));
  const { pages } = await load(twoFileDocument());
  expect(pages.map((page) => page.fileIndex)).toEqual([0, 0, 0, 1, 1]);
  expect(pages.map((page) => page.documentPageNumber)).toEqual([1, 2, 3, 4, 5]);
  expect(pages.map((page) => page.documentPageCount)).toEqual([5, 5, 5, 5, 5]);
});

it.each([502, 503, 504])('asks for a file again after a temporary status %i', async (status) => {
  // The wait before the retry runs on the fake clock, which vi.waitFor moves forward.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('__ODV_GET_CONFIG__', () => ({
    documentLoading: { fetch: { prefetchRetryCount: 1, prefetchRetryBaseDelayMs: 100 } },
  }));
  vi.mocked(fetchAndArrayBuffer).mockRejectedValueOnce(
    Object.assign(new Error('synthetic gateway answer'), { status, isHttpError: true })
  );
  const { pages } = await load([{ url: fileUrl('a'), ext: 'pdf' }]);
  expect(pages.map((page) => page.status)).toEqual([1]);
  expect(requestedUrls()).toEqual([fileUrl('a'), fileUrl('a')]);
});

it('fetches a file from its own URL when the source pack ends inside that file', async () => {
  const uint32 = (value) => {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setUint32(0, value, true);
    return bytes;
  };
  const frameHead = (fileIndex, payloadBytes) => {
    const text = encoder.encode(JSON.stringify({ fileIndex, ext: 'pdf', contentType: 'application/pdf', payloadBytes }));
    return [uint32(text.length), text];
  };
  const first = FILES[fileUrl('a')];
  const second = FILES[fileUrl('b')];
  const packFetch = vi.fn(async () => ({ ok: true, status: 200, body: new ReadableStream({ start(controller) {
    [
      encoder.encode('ODVSP1\n'),
      ...frameHead(0, first.length), first,
      // The part that did arrive still starts like a PDF.
      ...frameHead(1, second.length), second.subarray(0, 16),
    ].forEach((part) => controller.enqueue(part));
    controller.close();
  } }) }));
  vi.stubGlobal('fetch', packFetch);

  const { pages, stored } = await load(twoFileDocument({ sourcePackUrl: PACK_URL, sourcePackFormat: 'odvsp1' }));
  expect(packFetch).toHaveBeenCalledTimes(1);
  expect(pages.map((page) => page.status)).toEqual([1, 1]);
  expect(stored).toEqual([[fileUrl('a'), first.length], [fileUrl('b'), second.length]]);
  expect(requestedUrls()).toEqual([fileUrl('b')]);
});
