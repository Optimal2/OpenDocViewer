// @vitest-environment jsdom
// File: src/components/__tests__/documentLoaderSeveralDocuments.test.jsx
/**
 * DocumentLoader and a session with several documents: every document keeps its own page total, and
 * a file that the host sends as inline bytes without a URL is one of the files.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import DocumentLoader from '../DocumentLoader/DocumentLoader.js';
import { fetchAndArrayBuffer, getTotalPages } from '../DocumentLoader/documentLoaderUtils.js';
import { makeExplicitSource } from '../DocumentLoader/sources/explicitListSource.js';
import ViewerContext from '../../contexts/viewerContext.js';
import { normalizeToPortableBundle } from '../../integrations/normalizePortableBundle.js';

vi.mock('../DocumentLoader/documentLoaderUtils.js', () => ({
  getTotalPages: vi.fn(), generateDocumentList: () => [], generateDemoList: () => [],
  fetchAndArrayBuffer: vi.fn(),
}));
vi.mock('../DocumentLoader/LoadPressureDialog.jsx', () => ({ default: () => null }));
vi.mock('../../logging/systemLogger.js', () => ({ default: { debug() {}, info() {}, warn() {}, error() {} } }));

const encoder = new TextEncoder();
const pdfBytes = (text) => Uint8Array.from(encoder.encode(`%PDF-1.7\n${text}`));
const fileUrl = (name) => `https://example.test/files/${name}.pdf`;
/** The sizes differ, so a test can tell the files apart. */
const FILES = { a: pdfBytes('a'), b: pdfBytes('b, longer'), c: pdfBytes('c, the longest file') };

let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
  vi.mocked(getTotalPages).mockReset().mockResolvedValue(1);
  vi.mocked(fetchAndArrayBuffer).mockReset().mockImplementation(async (url, options) => {
    options.onResponse({ headers: new Headers({ 'Content-Type': 'application/pdf' }) });
    const name = Object.keys(FILES).find((key) => fileUrl(key) === url);
    return FILES[name].slice().buffer;
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

/** Open one document per file, run the loader to its end and return the pages and the stored sizes. */
async function open(files) {
  const bundle = normalizeToPortableBundle({
    session: { id: 'session' },
    documents: files.map((file) => ({ documentId: `document-${file.id}`, files: [file] })),
  });
  const sourceList = makeExplicitSource(bundle).items;
  const pages = [];
  const storedSizes = {};
  const setLoadingRunActive = vi.fn();
  const api = Object.fromEntries(['ensurePageAsset', 'setError', 'setWorkerCount', 'setPlannedPageCount',
    'addMessage', 'scheduleSourceWarmup', 'recordLoaderPhaseTiming', 'registerSourceDescriptor']
    .map((key) => [key, vi.fn()]));
  Object.assign(api, {
    setLoadingRunActive,
    initializeDocumentSession: async () => {},
    storeSourceBlob: async ({ fileIndex, blob }) => { storedSizes[fileIndex] = blob.size; return {}; },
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
  });
  return { pages, storedSizes };
}

it('shows a file that has inline bytes and no URL in its place between the other files', async () => {
  const { pages, storedSizes } = await open([
    { id: 'a', url: fileUrl('a'), ext: 'pdf' },
    { id: 'b', ext: 'pdf', inlineBase64: btoa(String.fromCharCode(...FILES.b)), inlineMimeType: 'application/pdf' },
    { id: 'c', url: fileUrl('c'), ext: 'pdf' },
  ]);

  expect(pages.map((page) => [page.documentId, page.status]))
    .toEqual([['document-a', 1], ['document-b', 1], ['document-c', 1]]);
  expect(storedSizes).toEqual({ 0: FILES.a.length, 1: FILES.b.length, 2: FILES.c.length });
  expect(vi.mocked(fetchAndArrayBuffer).mock.calls.map(([url]) => url)).toEqual([fileUrl('a'), fileUrl('c')]);
});

it('keeps the page total of a document when a later document is complete', async () => {
  const pageCounts = new Map([[FILES.a.length, 1], [FILES.b.length, 3], [FILES.c.length, 2]]);
  vi.mocked(getTotalPages).mockImplementation(async (buffer) => pageCounts.get(buffer.byteLength));

  const { pages } = await open(['a', 'b', 'c'].map((id) => ({ id, url: fileUrl(id), ext: 'pdf' })));

  expect(pages.map((page) => [page.documentNumber, page.documentPageNumber, page.documentPageCount]))
    .toEqual([[1, 1, 1], [2, 1, 3], [2, 2, 3], [2, 3, 3], [3, 1, 2], [3, 2, 2]]);
});
