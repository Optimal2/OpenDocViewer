// @vitest-environment jsdom
// File: src/components/__tests__/documentLoaderMissingFirstFiles.test.jsx
/**
 * DocumentLoader and a list whose first files are missing at the source: the load goes on when a
 * later file has loaded or is still on its way in the source pack, and stops when nothing loads.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import DocumentLoader from '../DocumentLoader/DocumentLoader.js';
import { fetchAndArrayBuffer } from '../DocumentLoader/documentLoaderUtils.js';
import { makeExplicitSource } from '../DocumentLoader/sources/explicitListSource.js';
import ViewerContext from '../../contexts/viewerContext.js';

vi.mock('../DocumentLoader/documentLoaderUtils.js', () => ({
  getTotalPages: async () => 1, generateDocumentList: () => [], generateDemoList: () => [],
  fetchAndArrayBuffer: vi.fn(),
}));
vi.mock('../DocumentLoader/LoadPressureDialog.jsx', () => ({ default: () => null }));
vi.mock('../../logging/systemLogger.js', () => ({ default: { debug() {}, info() {}, warn() {}, error() {} } }));

const encoder = new TextEncoder();
const PDF = Uint8Array.from(encoder.encode('%PDF-1.7\nsynthetic fixture'));
const PACK_URL = 'https://example.test/gateway/source-pack/session-pack';
const FILE_COUNT = 10;
const MISSING_COUNT = 8;
const fileUrl = (name) => `https://example.test/files/${name}.pdf`;
const notFound = () => Object.assign(new Error('synthetic missing file'), { status: 404, isHttpError: true });
const pageStatuses = (failed, loaded) => [...Array(failed).fill(-1), ...Array(loaded).fill(1)];

let root;
let pages;
let api;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.mocked(fetchAndArrayBuffer).mockReset().mockImplementation(async () => { throw notFound(); });
  root = createRoot(document.createElement('div'));
  pages = [];
  api = Object.fromEntries(['ensurePageAsset', 'setError', 'setWorkerCount', 'setPlannedPageCount', 'setLoadingRunActive',
    'addMessage', 'scheduleSourceWarmup', 'recordLoaderPhaseTiming', 'registerSourceDescriptor']
    .map((key) => [key, vi.fn()]));
  Object.assign(api, {
    initializeDocumentSession: async () => {},
    storeSourceBlob: async () => ({}),
    insertPagesAtIndex: (inserted, index) => pages.splice(index, 0, ...inserted),
    patchPageAtIndex: (index, patch) => {
      pages[index] = { ...pages[index], ...(typeof patch === 'function' ? patch(pages[index]) : patch) };
    },
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

const stubFetchConfig = (fetchConfig) => vi.stubGlobal('__ODV_GET_CONFIG__', () => ({
  documentLoading: { fetch: fetchConfig },
}));
const render = (sourceList) => act(async () => {
  root.render(createElement(ViewerContext.Provider, { value: api }, createElement(DocumentLoader, { sourceList })));
});
const waitForEnd = () => vi.waitFor(() => {
  expect(api.setLoadingRunActive).toHaveBeenCalledWith(true);
  expect(api.setLoadingRunActive.mock.lastCall).toEqual([false]);
});
const loaderErrors = () => api.setError.mock.calls.flat().filter(Boolean);

/** One frame of the pack: the file, or the note that it could not be read. */
function frame(fileIndex, ok) {
  const payload = ok ? PDF : new Uint8Array(0);
  const header = encoder.encode(JSON.stringify({
    fileIndex, ok, ext: 'pdf', contentType: 'application/pdf', payloadBytes: payload.length,
  }));
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, header.length, true);
  return ok ? [length, header, payload] : [length, header];
}

/** Load ten files through a source pack that the test writes to. */
async function loadThroughPack() {
  stubFetchConfig({ abortOnSourceUnavailableCount: MISSING_COUNT });
  let stream;
  const body = new ReadableStream({ start(controller) { stream = controller; } });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, body })));
  const send = (parts) => parts.forEach((part) => stream.enqueue(part));
  send([encoder.encode('ODVSP1\n')]);
  const { items } = makeExplicitSource({
    integration: { sourcePackUrl: PACK_URL, sourcePackFormat: 'odvsp1' },
    documents: [{
      documentId: 'document',
      files: Array.from({ length: FILE_COUNT }, (_, index) => ({ id: `file-${index}`, url: fileUrl(index), ext: 'pdf' })),
    }],
  });
  return { items, send, close: () => stream.close() };
}

const missingFrames = (count) => Array.from({ length: count }, (_, index) => frame(index, false)).flat();
const laterFrames = () => [...frame(8, true), ...frame(9, true)];

it('shows the later files of a source pack when the first eight are missing', async () => {
  const { items, send, close } = await loadThroughPack();
  send([...missingFrames(MISSING_COUNT), ...laterFrames()]);
  close();
  await render(items);
  await waitForEnd();
  expect(pages.map((page) => page.status)).toEqual(pageStatuses(MISSING_COUNT, 2));
  expect(loaderErrors()).toEqual([]);
});

it('waits for the later files of a source pack when the first eight have already failed', async () => {
  const { items, send, close } = await loadThroughPack();
  send(missingFrames(MISSING_COUNT));
  await render(items);
  await vi.waitFor(() => expect(pages).toHaveLength(MISSING_COUNT));

  send(laterFrames());
  close();
  await waitForEnd();
  expect(pages.map((page) => page.status)).toEqual(pageStatuses(MISSING_COUNT, 2));
  expect(loaderErrors()).toEqual([]);
});

it('stops with an error when the source pack and the file URLs give no file at all', async () => {
  const { items, send, close } = await loadThroughPack();
  send(missingFrames(FILE_COUNT));
  close();
  await render(items);
  await waitForEnd();
  expect(loaderErrors()).toHaveLength(1);
  expect(pages.map((page) => page.status)).toEqual(pageStatuses(MISSING_COUNT, 0));
});

it('stops with an error when the source pack is refused and the first file URLs are missing', async () => {
  const { items } = await loadThroughPack();
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })));
  await render(items);
  await waitForEnd();
  expect(loaderErrors()).toHaveLength(1);
  expect(pages.map((page) => page.status)).toEqual(pageStatuses(MISSING_COUNT, 0));
});

it('goes on without a source pack when a later file loaded before the first failures were read', async () => {
  stubFetchConfig({ strategy: 'parallel-limited', prefetchConcurrency: 2, abortOnSourceUnavailableCount: 2 });
  let failFirst = () => {};
  vi.mocked(fetchAndArrayBuffer).mockImplementation((url, options) => {
    if (url === fileUrl('a')) return new Promise((_resolve, reject) => { failFirst = () => reject(notFound()); });
    if (url === fileUrl('b')) return Promise.reject(notFound());
    options.onResponse({ headers: new Headers({ 'Content-Type': 'application/pdf' }) });
    return Promise.resolve(PDF.slice().buffer);
  });
  await render(['a', 'b', 'c', 'd'].map((name) => ({ url: fileUrl(name), ext: 'pdf' })));
  // Two at a time and the first one is held, so the fourth is asked for only when the third has loaded.
  await vi.waitFor(() => expect(vi.mocked(fetchAndArrayBuffer).mock.calls.map(([url]) => url))
    .toEqual(['a', 'b', 'c', 'd'].map(fileUrl)));

  failFirst();
  await waitForEnd();
  expect(pages.map((page) => page.status)).toEqual(pageStatuses(2, 2));
  expect(loaderErrors()).toEqual([]);
});
