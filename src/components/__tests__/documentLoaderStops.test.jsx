// @vitest-environment jsdom
// File: src/components/__tests__/documentLoaderStops.test.jsx
/**
 * DocumentLoader and time: a load that is stopped while a file waits for its retry or is being
 * checked asks for nothing more and stores nothing more, and a source pack that goes silent is
 * given up in favour of the files' own URLs.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import DocumentLoader from '../DocumentLoader/DocumentLoader.js';
import { fetchAndArrayBuffer } from '../DocumentLoader/documentLoaderUtils.js';
import { makeExplicitSource } from '../DocumentLoader/sources/explicitListSource.js';
import ViewerContext from '../../contexts/viewerContext.js';
import logger from '../../logging/systemLogger.js';

vi.mock('../DocumentLoader/documentLoaderUtils.js', () => ({
  getTotalPages: async () => 1, generateDocumentList: () => [], generateDemoList: () => [],
  fetchAndArrayBuffer: vi.fn(),
}));
vi.mock('../DocumentLoader/LoadPressureDialog.jsx', () => ({ default: () => null }));
vi.mock('../../logging/systemLogger.js', () => ({ default: { debug() {}, info() {}, warn: vi.fn(), error() {} } }));

const encoder = new TextEncoder();
const PDF = Uint8Array.from(encoder.encode('%PDF-1.7\nsynthetic fixture'));
const PACK_URL = 'https://example.test/gateway/source-pack/session-pack';
/** Longer than anything vi.waitFor advances the fake clock by. */
const RETRY_DELAY_MS = 60000;
/** The loader's limit for a silent source pack, with the default request timeout below it. */
const STALL_LIMIT_MS = 60000;
const fileUrl = (name) => `https://example.test/files/${name}.pdf`;

let root;
let mounted;
let pages;
let api;

const answer = (options) => {
  options.onResponse({ headers: new Headers({ 'Content-Type': 'application/pdf' }) });
  return PDF.slice().buffer;
};
const requestedUrls = () => vi.mocked(fetchAndArrayBuffer).mock.calls.map(([url]) => url);

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.mocked(logger.warn).mockClear();
  vi.mocked(fetchAndArrayBuffer).mockReset().mockImplementation(async (_url, options) => answer(options));
  root = createRoot(document.createElement('div'));
  mounted = true;
  pages = [];
  api = Object.fromEntries(['ensurePageAsset', 'setError', 'setWorkerCount', 'setPlannedPageCount', 'setLoadingRunActive',
    'addMessage', 'scheduleSourceWarmup', 'recordLoaderPhaseTiming', 'registerSourceDescriptor']
    .map((key) => [key, vi.fn()]));
  Object.assign(api, {
    initializeDocumentSession: async () => {},
    storeSourceBlob: vi.fn(async () => ({})),
    insertPagesAtIndex: (inserted, index) => pages.splice(index, 0, ...inserted),
    patchPageAtIndex: (index, patch) => {
      pages[index] = { ...pages[index], ...(typeof patch === 'function' ? patch(pages[index]) : patch) };
    },
  });
});

async function unmount() {
  if (!mounted) return;
  mounted = false;
  await act(async () => root.unmount());
}

afterEach(async () => {
  await unmount();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const render = (sourceList) => act(async () => {
  root.render(createElement(ViewerContext.Provider, { value: api }, createElement(DocumentLoader, { sourceList })));
});
const advance = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

it('does not send the retry when the load was stopped during the wait before it', async () => {
  vi.stubGlobal('__ODV_GET_CONFIG__', () => ({
    documentLoading: { fetch: { prefetchRetryCount: 1, prefetchRetryBaseDelayMs: RETRY_DELAY_MS } },
  }));
  vi.mocked(fetchAndArrayBuffer).mockRejectedValueOnce(new TypeError('Failed to fetch'));
  await render([{ url: fileUrl('a'), ext: 'pdf' }]);
  // Written right before the wait starts.
  await vi.waitFor(() => expect(logger.warn).toHaveBeenCalledWith(
    'Prefetch attempt failed; retrying conservatively',
    expect.objectContaining({ retryDelayMs: RETRY_DELAY_MS }),
  ));

  await unmount();
  await advance(RETRY_DELAY_MS);
  expect(requestedUrls()).toEqual([fileUrl('a')]);
  expect(api.storeSourceBlob).not.toHaveBeenCalled();
});

it('does not store a file that arrives after the load was stopped', async () => {
  let arrive = () => {};
  vi.mocked(fetchAndArrayBuffer).mockImplementationOnce((_url, options) => new Promise((resolve) => {
    arrive = () => resolve(answer(options));
  }));
  await render([{ url: fileUrl('a'), ext: 'pdf' }]);
  await vi.waitFor(() => expect(requestedUrls()).toEqual([fileUrl('a')]));

  await unmount();
  arrive();
  // The step before the store, which follows at once.
  await vi.waitFor(() => expect(api.recordLoaderPhaseTiming).toHaveBeenCalledWith('type', expect.any(Number)));
  expect(api.storeSourceBlob).not.toHaveBeenCalled();
});

/** A pack that delivers the first file and then neither sends more nor ends. */
function silentPack() {
  const header = encoder.encode(JSON.stringify({ fileIndex: 0, ext: 'pdf', contentType: 'application/pdf', payloadBytes: PDF.length }));
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, header.length, true);
  return { ok: true, status: 200, body: new ReadableStream({ start(controller) {
    [encoder.encode('ODVSP1\n'), length, header, PDF].forEach((part) => controller.enqueue(part));
  } }) };
}

it.each([
  ['stops sending after the first file', async () => silentPack(), 1, ['b']],
  ['never answers', () => new Promise(() => {}), 0, ['a', 'b']],
])('loads the missing files from their own URLs when the source pack %s', async (_name, packAnswer, stored, missing) => {
  const packFetch = vi.fn(packAnswer);
  vi.stubGlobal('fetch', packFetch);
  await render(makeExplicitSource({
    integration: { sourcePackUrl: PACK_URL, sourcePackFormat: 'odvsp1' },
    documents: [{ documentId: 'document', files: ['a', 'b'].map((name) => ({ id: name, url: fileUrl(name), ext: 'pdf' })) }],
  }).items);
  await vi.waitFor(() => {
    expect(packFetch).toHaveBeenCalledTimes(1);
    expect(api.storeSourceBlob).toHaveBeenCalledTimes(stored);
  });
  expect(requestedUrls()).toEqual([]);

  await advance(STALL_LIMIT_MS);
  await vi.waitFor(() => {
    expect(api.setLoadingRunActive).toHaveBeenCalledWith(true);
    expect(api.setLoadingRunActive.mock.lastCall).toEqual([false]);
  });
  expect(pages.map((page) => page.status)).toEqual([1, 1]);
  expect(requestedUrls().sort()).toEqual(missing.map(fileUrl));
});
