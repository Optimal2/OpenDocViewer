/** @vitest-environment node */
// Main-thread PDF document cache of PageAssetRenderer: concurrent readers, eviction and disposal.
import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('pdfjs-dist/legacy/build/pdf', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));
vi.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url', () => ({ default: '' }));
vi.mock('../pageAssetWorkerPool.js', () => ({
  createPageAssetWorkerPool: vi.fn(() => ({ dispose: vi.fn(async () => {}), getWorkerCount: () => 1 })),
}));
vi.mock('../pdfPageWorkerPool.js', () => ({
  createPdfPageWorkerPool: vi.fn(() => ({ dispose: vi.fn(async () => {}), getWorkerCount: () => 1 })),
}));

import { getDocument } from 'pdfjs-dist/legacy/build/pdf';
import { PageAssetRenderer } from '../pageAssetRenderer.js';
import { createPageAssetWorkerPool } from '../pageAssetWorkerPool.js';
import { createPdfPageWorkerPool } from '../pdfPageWorkerPool.js';

/** Every document the fake pdf.js has opened, in order. */
const opened = [];

/** One event-loop turn: all promise callbacks that are ready run before it ends. */
const nextTurn = () => new Promise((resolve) => { setTimeout(resolve, 0); });

beforeEach(() => {
  opened.length = 0;
  createPageAssetWorkerPool.mockClear();
  createPdfPageWorkerPool.mockClear();
  getDocument.mockReset();
  getDocument.mockImplementation(() => {
    const record = { destroyed: false };
    opened.push(record);
    const destroy = async () => { record.destroyed = true; };
    const doc = {
      // Like pdf.js: a page request is a round trip, and it fails when the document goes away.
      async getPage() {
        await nextTurn();
        if (record.destroyed) throw new Error('Transport destroyed');
        return { getViewport: ({ scale }) => ({ width: 595 * scale, height: 842 * scale }) };
      },
      destroy,
    };
    return { promise: Promise.resolve(doc), destroy };
  });
});

function makeRenderer(config = {}) {
  const getArrayBuffer = vi.fn(async () => new ArrayBuffer(8));
  const renderer = new PageAssetRenderer({
    tempStore: { getArrayBuffer },
    config: { backend: 'main-only', pdfResolution: { mode: 'fixed', fixedScale: 2 }, ...config },
  });
  return { renderer, getArrayBuffer };
}

it('keeps a document usable for its readers when other documents push it out of the cache', async () => {
  const { renderer } = makeRenderer({ maxOpenPdfDocuments: 2 });
  const results = await Promise.allSettled(['a', 'b', 'c', 'd'].map((sourceKey) => (
    renderer.resolvePdfPageResolution({ sourceKey, pageIndex: 0 })
  )));
  expect(results.map((result) => result.reason?.message || result.status))
    .toEqual(['fulfilled', 'fulfilled', 'fulfilled', 'fulfilled']);
  // The two evicted documents close with their last reader, the two cached ones stay open.
  expect(opened.map((record) => record.destroyed)).toEqual([true, true, false, false]);
  await renderer.dispose();
  expect(opened.map((record) => record.destroyed)).toEqual([true, true, true, true]);
});

it('opens a source once when several of its pages are requested together', async () => {
  const { renderer, getArrayBuffer } = makeRenderer({ maxOpenPdfDocuments: 16 });
  await Promise.all([0, 1, 2, 3, 4].map((pageIndex) => (
    renderer.resolvePdfPageResolution({ sourceKey: 'a', pageIndex })
  )));
  expect(getDocument).toHaveBeenCalledTimes(1);
  expect(getArrayBuffer).toHaveBeenCalledTimes(1);
  await renderer.dispose();
});

it('closes every document it has opened when it is disposed', async () => {
  const { renderer } = makeRenderer({ maxOpenPdfDocuments: 16 });
  await Promise.all([0, 1, 2].map((pageIndex) => (
    renderer.resolvePdfPageResolution({ sourceKey: 'a', pageIndex })
  )));
  await renderer.dispose();
  expect(opened.length).toBeGreaterThan(0);
  expect(opened.filter((record) => !record.destroyed)).toHaveLength(0);
});

it('destroys the loading task of a document that cannot be opened', async () => {
  const destroy = vi.fn(async () => {});
  getDocument.mockImplementationOnce(() => ({ promise: Promise.reject(new Error('Invalid PDF structure')), destroy }));
  const { renderer } = makeRenderer({ maxOpenPdfDocuments: 2 });
  await expect(renderer.resolvePdfPageResolution({ sourceKey: 'a', pageIndex: 0 })).rejects.toThrow('Invalid PDF structure');
  expect(destroy).toHaveBeenCalledTimes(1);
  await renderer.dispose();
});

it('keeps the image worker pool when only the PDF worker settings change', () => {
  const { renderer } = makeRenderer({
    backend: 'hybrid-by-format', workerCount: 2, pdfToImageMode: 'main-thread',
  });
  expect(createPageAssetWorkerPool).toHaveBeenCalledTimes(1);
  const imagePool = renderer.workerPool;

  renderer.updateConfig({ pdfToImageMode: 'worker', pdfWorkerCount: 1 });

  expect(createPdfPageWorkerPool).toHaveBeenCalledTimes(1);
  expect(imagePool.dispose).not.toHaveBeenCalled();
  expect(renderer.workerPool).toBe(imagePool);
});
