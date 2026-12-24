/** @vitest-environment node */
// A PDF batch is split between the PDF workers. When one part fails, the others go on, and only the
// pages the failed part did not deliver are reported as failed.
import { expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({ parts: [] }));

vi.mock('pdfjs-dist/legacy/build/pdf', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));
vi.mock('../pageAssetWorkerPool.js', () => ({ createPageAssetWorkerPool: () => null }));
vi.mock('../pdfPageWorkerPool.js', () => ({
  createPdfPageWorkerPool: () => ({
    canRender: () => true,
    getWorkerCount: () => 2,
    renderBatch: (items, { onItemResult }) => new Promise((resolve, reject) => {
      fake.parts.push({
        itemIds: items.map(({ itemId }) => itemId),
        deliver: (itemId) => onItemResult({ ok: true, itemId, blob: new Blob(['page']), width: 1, height: 1 }, 0),
        resolve,
        reject,
      });
    }),
    dispose: async () => {},
  }),
}));

import { PageAssetRenderer } from '../pageAssetRenderer.js';

/** One event-loop turn: all promise callbacks that are ready run before it ends. */
const nextTurn = () => new Promise((resolve) => { setTimeout(resolve, 0); });

it('reports only the missing pages of a part that fails, and waits for the other part', async () => {
  const renderer = new PageAssetRenderer({
    tempStore: { getBlob: async () => new Blob(['source']) },
    config: { backend: 'hybrid-by-format', pdfToImageMode: 'worker', pdfWorkerCount: 2 },
  });
  const reported = [];
  let result = null;
  let settled = false;
  const outcome = renderer.renderPdfPageAssetBatch(
    [0, 1, 2, 3].map((pageIndex) => ({ sourceKey: 'document', fileExtension: 'pdf', pageIndex })),
    { variant: 'full', onItemResult: ({ itemId, ok }) => reported.push([itemId, ok]) }
  ).then((value) => { result = value; }, () => {}).finally(() => { settled = true; });
  await vi.waitFor(() => expect(fake.parts).toHaveLength(2));
  const [first, second] = fake.parts;
  expect([first.itemIds, second.itemIds]).toEqual([[0, 1], [2, 3]]);

  first.deliver(0);
  first.reject(Object.assign(new Error('PDF page worker timed out'), { code: 'pdf-worker-timeout' }));
  await nextTurn();
  expect(settled).toBe(false);
  expect(reported).toEqual([[0, true], [1, false]]);

  second.deliver(2);
  second.deliver(3);
  second.resolve({ summary: { itemCount: 2, successCount: 2, errorCount: 0 } });
  await outcome;
  expect(reported).toEqual([[0, true], [1, false], [2, true], [3, true]]);
  expect(result.summary).toEqual({ itemCount: 4, successCount: 3, errorCount: 1 });
  expect(renderer.getStats().pdfWorkerFallbackReasons).toEqual({ 'pdf-worker-timeout': 1 });
});
