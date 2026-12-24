// @vitest-environment jsdom
// File: src/components/__tests__/documentLoaderTiffPageCount.test.jsx
/**
 * Every page of a multi-page TIFF gets its place in the session. The loader helpers and the TIFF
 * decoder are the real ones; only the network answer and pdf.js are replaced.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import DocumentLoader from '../DocumentLoader/DocumentLoader.js';
import ViewerContext from '../../contexts/viewerContext.js';

vi.mock('pdfjs-dist/legacy/build/pdf', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({ default: '' }));
vi.mock('../DocumentLoader/LoadPressureDialog.jsx', () => ({ default: () => null }));
vi.mock('../../logging/systemLogger.js', () => ({ default: { debug() {}, info() {}, warn() {}, error() {} } }));

const HEADER_BYTES = 8;
/** Entry count (2), one entry (12) and the offset of the next directory (4). */
const DIRECTORY_BYTES = 18;

/** A little-endian TIFF with one directory per page, each with only an ImageWidth entry. */
function tiffWithPages(pageCount) {
  const buffer = new ArrayBuffer(HEADER_BYTES + pageCount * DIRECTORY_BYTES);
  const view = new DataView(buffer);
  view.setUint16(0, 0x4949, true);
  view.setUint16(2, 42, true);
  view.setUint32(4, HEADER_BYTES, true);
  for (let page = 0; page < pageCount; page += 1) {
    const start = HEADER_BYTES + page * DIRECTORY_BYTES;
    view.setUint16(start, 1, true);
    view.setUint16(start + 2, 256, true); // ImageWidth
    view.setUint16(start + 4, 3, true); // SHORT
    view.setUint32(start + 6, 1, true);
    view.setUint16(start + 10, 100 + page, true);
    view.setUint32(start + 14, page + 1 < pageCount ? start + DIRECTORY_BYTES : 0, true);
  }
  return buffer;
}

let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

it('gives every page of a multi-page TIFF its own place', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ 'Content-Type': 'image/tiff' }),
    arrayBuffer: async () => tiffWithPages(3),
  })));
  const pages = [];
  const setLoadingRunActive = vi.fn();
  const registerSourceDescriptor = vi.fn();
  const api = Object.fromEntries(['ensurePageAsset', 'setError', 'setWorkerCount', 'setPlannedPageCount',
    'addMessage', 'scheduleSourceWarmup', 'recordLoaderPhaseTiming', 'patchPageAtIndex']
    .map((key) => [key, vi.fn()]));
  Object.assign(api, {
    setLoadingRunActive,
    registerSourceDescriptor,
    initializeDocumentSession: async () => {},
    storeSourceBlob: async () => ({}),
    insertPagesAtIndex: (inserted, index) => pages.splice(index, 0, ...inserted),
  });
  const sourceList = [{ url: 'https://example.test/files/a.tif', ext: 'tif' }];

  await act(async () => {
    root.render(createElement(ViewerContext.Provider, { value: api }, createElement(DocumentLoader, { sourceList })));
  });
  await vi.waitFor(() => {
    expect(setLoadingRunActive).toHaveBeenCalledWith(true);
    expect(setLoadingRunActive.mock.lastCall).toEqual([false]);
  });

  expect(pages.map((page) => [page.fileExtension, page.status, page.pageIndex]))
    .toEqual([['tiff', 1, 0], ['tiff', 1, 1], ['tiff', 1, 2]]);
  expect(registerSourceDescriptor).toHaveBeenCalledWith(expect.objectContaining({ pageCount: 3 }));
});
