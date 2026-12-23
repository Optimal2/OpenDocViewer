// @vitest-environment jsdom
// File: src/components/__tests__/documentLoaderFailures.test.jsx
/**
 * What DocumentLoader does when one step fails for one source: the page count, the type check,
 * the source pack, or a file entry that has no URL.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
const PDF = Uint8Array.from(encoder.encode('%PDF-1.7\nsynthetic fixture'));
const PACK_URL = 'https://example.test/gateway/source-pack/session-pack';
const fileUrl = (name) => `https://example.test/files/${name}.pdf`;

let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
  vi.mocked(getTotalPages).mockReset().mockResolvedValue(1);
  serve(PDF, 'application/pdf');
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

/** Let every per-file URL answer with these bytes. */
function serve(bytes, contentType) {
  vi.mocked(fetchAndArrayBuffer).mockReset().mockImplementation(async (_url, options) => {
    options.onResponse({ headers: new Headers({ 'Content-Type': contentType }) });
    return bytes.slice().buffer;
  });
}

/** Run the loader to its end and return the pages it inserted. */
async function load(sourceList) {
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
    root.render(createElement(ViewerContext.Provider, { value: api }, createElement(DocumentLoader, { sourceList })));
  });
  await vi.waitFor(() => {
    expect(setLoadingRunActive).toHaveBeenCalledWith(true);
    expect(setLoadingRunActive.mock.lastCall).toEqual([false]);
  });
  return pages;
}

const statuses = (pages) => pages.map((page) => page.status);

describe('page count', () => {
  it('counts again when the first count fails, so a multi-page file keeps all its pages', async () => {
    vi.mocked(getTotalPages).mockRejectedValueOnce(new Error('synthetic temporary failure')).mockResolvedValue(3);
    const pages = await load([{ url: fileUrl('a'), ext: 'pdf' }]);
    expect(pages.map((page) => page.pageIndex)).toEqual([0, 1, 2]);
  });

  it('shows a failed page when the file cannot be counted at all', async () => {
    vi.mocked(getTotalPages).mockRejectedValue(new Error('synthetic lasting failure'));
    expect(statuses(await load([{ url: fileUrl('a'), ext: 'pdf' }]))).toEqual([-1]);
  });
});

describe('type check', () => {
  // FF D8 FF E1 <length high> <length low> "Exif": the length bytes are arbitrary binary data.
  const exifJpeg = (high, low) => {
    const bytes = new Uint8Array(512);
    bytes.set([0xff, 0xd8, 0xff, 0xe1, high, low, ...encoder.encode('Exif')]);
    return bytes;
  };

  it.each([
    [0x1f, 0x5b],
    [0x1f, 0x7b],
    [0x5b, 0x00],
  ])('accepts a JPEG whose Exif length bytes are %i and %i', async (high, low) => {
    serve(exifJpeg(high, low), 'image/jpeg');
    expect(statuses(await load([{ url: 'https://example.test/files/photo.jpg', ext: 'jpg' }]))).toEqual([1]);
  });

  it('still rejects a text answer that is declared as a JPEG', async () => {
    serve(Uint8Array.from(encoder.encode('\r\n {"error":"synthetic"}')), 'image/jpeg');
    expect(statuses(await load([{ url: 'https://example.test/files/photo.jpg', ext: 'jpg' }]))).toEqual([-1]);
  });
});

describe('source pack', () => {
  const sources = () => makeExplicitSource({
    integration: { sourcePackUrl: PACK_URL, sourcePackFormat: 'odvsp1' },
    documents: [{ documentId: 'document', files: ['a', 'b'].map((name) => ({ id: name, url: fileUrl(name), ext: 'pdf' })) }],
  }).items;

  const uint32 = (value) => {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setUint32(0, value, true);
    return bytes;
  };
  const frame = (header, payload = new Uint8Array(0)) => {
    const text = encoder.encode(JSON.stringify({ ext: 'pdf', contentType: 'application/pdf', ...header, payloadBytes: payload.length }));
    return [uint32(text.length), text, payload];
  };
  const packStream = (...parts) => ({ ok: true, status: 200, body: new ReadableStream({ start(controller) {
    controller.enqueue(encoder.encode('ODVSP1\n'));
    parts.flat().filter((part) => part.length > 0).forEach((part) => controller.enqueue(part));
    controller.close();
  } }) });

  it.each([
    ['the pack request fails', () => ({ ok: false, status: 502 })],
    ['the pack reports one file as failed', () => packStream(
      frame({ fileIndex: 0 }, PDF),
      frame({ fileIndex: 1, ok: false, error: 'synthetic frame failure' }),
    )],
    // The last frame stops after its header length.
    ['the pack ends in the middle', () => packStream(frame({ fileIndex: 0 }, PDF), uint32(64))],
  ])('loads the files from their own URLs when %s', async (_name, answer) => {
    vi.stubGlobal('fetch', vi.fn(async () => answer()));
    const pages = await load(sources());
    expect(statuses(pages)).toEqual([1, 1]);
    expect(vi.mocked(fetchAndArrayBuffer).mock.calls.map(([url]) => url)).toContain(fileUrl('b'));
  });

  it('does not use the pack when a file entry has no URL', async () => {
    const packFetch = vi.fn();
    vi.stubGlobal('fetch', packFetch);
    const { items } = makeExplicitSource({
      integration: { sourcePackUrl: PACK_URL },
      documents: [{ documentId: 'document', files: [{ id: 'a', ext: 'pdf' }, { id: 'b', url: fileUrl('b'), ext: 'pdf' }] }],
    });
    expect(statuses(await load(items))).toEqual([-1, 1]);
    expect(packFetch).not.toHaveBeenCalled();
  });
});

describe('file without a URL', () => {
  it('keeps its position as a failed page', async () => {
    const { items } = makeExplicitSource({
      documents: [
        { documentId: 'one', files: [{ id: 'a', url: fileUrl('a'), ext: 'pdf' }] },
        { documentId: 'two', files: [{ id: 'b', ext: 'pdf' }] },
        { documentId: 'three', files: [{ id: 'c', url: fileUrl('c'), ext: 'pdf' }] },
      ],
    });
    const pages = await load(items);
    expect(pages.map((page) => [page.documentNumber, page.status])).toEqual([[1, 1], [2, -1], [3, 1]]);
  });

  it('does not leave its document without a page total when it is the last file', async () => {
    const { items } = makeExplicitSource({
      documents: [{ documentId: 'one', files: [{ id: 'a', url: fileUrl('a'), ext: 'pdf' }, { id: 'b', ext: 'pdf' }] }],
    });
    const pages = await load(items);
    expect(pages.map((page) => page.documentPageCount)).toEqual([2, 2]);
  });
});
