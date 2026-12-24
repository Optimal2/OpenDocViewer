// @vitest-environment jsdom
// File: src/components/__tests__/documentLoaderHostSources.test.jsx
/**
 * What DocumentLoader makes of the host's description of the files: a folder with a file count, a
 * file that is missing at the start, and a page count given for another file type. The loader
 * helpers are the real ones; only the network and pdf.js are replaced.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('pdfjs-dist/legacy/build/pdf', () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({ promise: Promise.resolve({ numPages: 3 }), destroy: async () => {} }),
}));
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({ default: '' }));
vi.mock('../DocumentLoader/LoadPressureDialog.jsx', () => ({ default: () => null }));
vi.mock('../../logging/systemLogger.js', () => ({ default: { debug() {}, info() {}, warn() {}, error() {} } }));

import DocumentLoader from '../DocumentLoader/DocumentLoader.js';
import { makeExplicitSource } from '../DocumentLoader/sources/explicitListSource.js';
import ViewerContext from '../../contexts/viewerContext.js';

/** Every synthetic PDF has three pages, see the pdf.js mock. */
const PDF = Uint8Array.from(new TextEncoder().encode('%PDF-1.7\nsynthetic fixture'));
const PNG = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0);
const fileUrl = (name) => `https://example.test/files/${name}`;

const file = (bytes, contentType) => ({
  ok: true, status: 200, headers: new Headers({ 'Content-Type': contentType }), arrayBuffer: async () => bytes.slice().buffer,
});
const refusal = (status) => ({ ok: false, status, headers: new Headers() });

let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

/** Run the loader to its end and return the pages it inserted and the URLs it asked for. */
async function load(props, answer) {
  const fetchStub = vi.fn(async (url) => answer(url));
  vi.stubGlobal('fetch', fetchStub);
  const pages = [];
  const setLoadingRunActive = vi.fn();
  const api = Object.fromEntries(['ensurePageAsset', 'setError', 'setWorkerCount', 'setPlannedPageCount',
    'addMessage', 'scheduleSourceWarmup', 'recordLoaderPhaseTiming', 'registerSourceDescriptor']
    .map((key) => [key, vi.fn()]));
  Object.assign(api, {
    setLoadingRunActive,
    initializeDocumentSession: async () => {},
    storeSourceBlob: async () => ({}),
    insertPagesAtIndex: (inserted, index) => pages.splice(index, 0, ...inserted),
    patchPageAtIndex: (index, patch) => {
      pages[index] = { ...pages[index], ...(typeof patch === 'function' ? patch(pages[index]) : patch) };
    },
  });
  await act(async () => {
    root.render(createElement(ViewerContext.Provider, { value: api }, createElement(DocumentLoader, props)));
  });
  await vi.waitFor(() => {
    expect(setLoadingRunActive).toHaveBeenCalledWith(true);
    expect(setLoadingRunActive.mock.lastCall).toEqual([false]);
  });
  return {
    pages,
    requestedUrls: fetchStub.mock.calls.map(([url]) => url),
    errors: api.setError.mock.calls.flat().filter(Boolean),
  };
}

it('loads every file of a folder up to and including the given count', async () => {
  const { pages, requestedUrls } = await load(
    { folder: 'files', extension: 'png', endNumber: 3 },
    () => file(PNG, 'image/png')
  );
  expect(requestedUrls).toEqual(['files/001.png', 'files/002.png', 'files/003.png']);
  expect(pages.map((page) => page.status)).toEqual([1, 1, 1]);
});

it.each([401, 403, 404, 410])('shows the files after a first file that answers %i', async (status) => {
  vi.stubGlobal('__ODV_GET_CONFIG__', () => ({
    documentLoading: { fetch: { abortOnSourceUnavailableCount: 8 } },
  }));
  const sourceList = ['a.png', 'b.png', 'c.png'].map((name) => ({ url: fileUrl(name), ext: 'png' }));
  const { pages, errors } = await load(
    { sourceList },
    (url) => (url === fileUrl('a.png') ? refusal(status) : file(PNG, 'image/png'))
  );
  expect(pages.map((page) => page.status)).toEqual([-1, 1, 1]);
  expect(errors).toEqual([]);
});

it('does not use a page count that was given for another file type', async () => {
  const { items } = makeExplicitSource({
    documents: [{
      documentId: 'document',
      files: [
        { id: 'a', url: fileUrl('a'), ext: 'jpg', pageCountHint: 1 },
        { id: 'b', url: fileUrl('b'), ext: 'pdf', pageCountHint: 5 },
      ],
    }],
  });
  // The files turn out to be a PDF with three pages and an image.
  const { pages } = await load(
    { sourceList: items },
    (url) => (url === fileUrl('a') ? file(PDF, 'application/pdf') : file(PNG, 'image/png'))
  );
  expect(pages.map((page) => [page.fileIndex, page.pageIndex])).toEqual([[0, 0], [0, 1], [0, 2], [1, 0]]);
});
