/** @vitest-environment node */
// What PageAssetRenderer does with the image renders a worker pool hands back when it stops: they
// move to the pool that took its place, or run a few at a time on the main thread.
import { beforeEach, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({ pools: [], pdfPool: null }));

vi.mock('pdfjs-dist/legacy/build/pdf', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }));
vi.mock('../pageAssetWorkerPool.js', () => ({
  createPageAssetWorkerPool: vi.fn(() => {
    const queued = [];
    const pool = {
      queued,
      canRender: () => true,
      getWorkerCount: () => 1,
      renderAsset: () => new Promise((resolve, reject) => { queued.push({ resolve, reject }); }),
      /** Like the real pool: every queued render is rejected in the same task. */
      handBackAll() {
        for (const { reject } of queued.splice(0)) {
          reject(Object.assign(new Error('The worker pool has stopped'), { fallbackMainThread: true }));
        }
      },
      dispose: async () => { pool.handBackAll(); },
    };
    fake.pools.push(pool);
    return pool;
  }),
}));
vi.mock('../pdfPageWorkerPool.js', () => ({ createPdfPageWorkerPool: () => fake.pdfPool }));

import { PageAssetRenderer } from '../pageAssetRenderer.js';

/** One event-loop turn: all promise callbacks that are ready run before it ends. */
const nextTurn = () => new Promise((resolve) => { setTimeout(resolve, 0); });

beforeEach(() => {
  fake.pools.length = 0;
  fake.pdfPool = null;
});

function makeRenderer(config = {}) {
  return new PageAssetRenderer({
    tempStore: { getBlob: async () => new Blob(['source']) },
    config: { backend: 'hybrid-by-format', workerCount: 2, maxConcurrentMainThreadRenders: 2, ...config },
  });
}

/** Request full images of `count` files. The result settles when every render has. */
function queueRenders(renderer, count) {
  return Promise.allSettled(Array.from({ length: count }, (_value, index) => renderer.renderPageAsset(
    { sourceKey: `image-${index}`, fileExtension: 'png', pageIndex: 0 },
    { variant: 'full' }
  )));
}

it('renders the pages of a failed pool on the main thread within the render limit', async () => {
  const renderer = makeRenderer();
  let running = 0;
  let mostAtOnce = 0;
  renderer.renderImagePage = vi.fn(async () => {
    running += 1;
    mostAtOnce = Math.max(mostAtOnce, running);
    await nextTurn();
    running -= 1;
    return { mimeType: 'image/png' };
  });
  const settled = queueRenders(renderer, 6);
  await vi.waitFor(() => expect(fake.pools[0].queued).toHaveLength(6));

  fake.pools[0].handBackAll();
  const results = await settled;

  expect(results.map(({ status }) => status)).toEqual(Array(6).fill('fulfilled'));
  expect(renderer.renderImagePage).toHaveBeenCalledTimes(6);
  expect(mostAtOnce).toBe(2);
});

it('sends the queued renders of a replaced pool to the new pool', async () => {
  const renderer = makeRenderer();
  renderer.renderImagePage = vi.fn(async () => ({ mimeType: 'main-thread' }));
  const settled = queueRenders(renderer, 3);
  await vi.waitFor(() => expect(fake.pools[0].queued).toHaveLength(3));

  renderer.updateConfig({ workerCount: 1 });
  expect(fake.pools).toHaveLength(2);
  await vi.waitFor(() => {
    expect(fake.pools[1].queued.length + renderer.renderImagePage.mock.calls.length).toBe(3);
  });
  for (const { resolve } of fake.pools[1].queued) resolve({ mimeType: 'new-pool' });

  const results = await settled;
  expect(results.map(({ value }) => value?.mimeType)).toEqual(['new-pool', 'new-pool', 'new-pool']);
  expect(renderer.renderImagePage).not.toHaveBeenCalled();
});

it('starts no main-thread render once it is disposed', async () => {
  const renderer = makeRenderer();
  renderer.renderImagePage = vi.fn(async () => ({ mimeType: 'main-thread' }));
  const settled = queueRenders(renderer, 3);
  await vi.waitFor(() => expect(fake.pools[0].queued).toHaveLength(3));

  await renderer.dispose();
  const results = await settled;

  expect(renderer.renderImagePage).not.toHaveBeenCalled();
  expect(results.map(({ status }) => status)).toEqual(['rejected', 'rejected', 'rejected']);
});

it('drops the main-thread renders that still wait for their turn when it is disposed', async () => {
  const renderer = makeRenderer({ maxConcurrentMainThreadRenders: 1 });
  let finishFirst = () => {};
  renderer.renderImagePage = vi.fn(async () => ({ mimeType: 'main-thread' }));
  renderer.renderImagePage.mockImplementationOnce(() => new Promise((resolve) => {
    finishFirst = () => resolve({ mimeType: 'main-thread' });
  }));
  const settled = queueRenders(renderer, 3);
  await vi.waitFor(() => expect(fake.pools[0].queued).toHaveLength(3));
  fake.pools[0].handBackAll();
  await vi.waitFor(() => expect(renderer.renderImagePage).toHaveBeenCalledTimes(1));

  await renderer.dispose();
  finishFirst();
  const results = await settled;

  expect(renderer.renderImagePage).toHaveBeenCalledTimes(1);
  expect(results.map(({ status }) => status)).toEqual(['fulfilled', 'rejected', 'rejected']);
});

it('starts no main-thread PDF render when the PDF pool is stopped by the disposal', async () => {
  const queued = [];
  fake.pdfPool = {
    canRender: () => true,
    getWorkerCount: () => 1,
    renderAsset: () => new Promise((_resolve, reject) => { queued.push(reject); }),
    dispose: async () => {
      for (const reject of queued.splice(0)) reject(new Error('The worker pool has stopped'));
    },
  };
  const renderer = makeRenderer({ pdfToImageMode: 'worker', pdfWorkerCount: 1 });
  renderer.renderPdfPage = vi.fn(async () => ({ mimeType: 'main-thread' }));
  const settled = Promise.allSettled([0, 1].map((pageIndex) => renderer.renderPageAsset(
    { sourceKey: 'document', fileExtension: 'pdf', pageIndex },
    { variant: 'full' }
  )));
  await vi.waitFor(() => expect(queued).toHaveLength(2));

  await renderer.dispose();
  const results = await settled;

  expect(renderer.renderPdfPage).not.toHaveBeenCalled();
  expect(results.map(({ status }) => status)).toEqual(['rejected', 'rejected']);
});
