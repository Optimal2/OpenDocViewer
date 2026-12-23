/** @vitest-environment node */
// PageAssetWorkerPool: every accepted render must settle, also when the pool is disposed or all of
// its workers have failed while tasks are still queued.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ workers: [] }));
vi.mock('../../workers/imageWorker.js?worker', () => ({ default: class {
  constructor() {
    this.terminate = vi.fn();
    this.postMessage = vi.fn();
    state.workers.push(this);
  }
} }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));

import { PageAssetWorkerPool } from '../pageAssetWorkerPool.js';

beforeEach(() => {
  vi.useFakeTimers();
  state.workers.length = 0;
});
afterEach(() => vi.useRealTimers());

/** Start one TIFF page render and record how it settles. */
function startRender(pool, pageIndex) {
  const outcome = { state: 'pending', fallbackMainThread: undefined };
  pool.renderAsset({ sourceBlob: new Blob(['tiff']), fileExtension: 'tiff', pageIndex, variant: 'full' }).then(
    () => { outcome.state = 'fulfilled'; },
    (error) => {
      outcome.state = 'rejected';
      outcome.fallbackMainThread = error?.fallbackMainThread;
    }
  );
  return outcome;
}

const FALLBACK = { state: 'rejected', fallbackMainThread: true };

it('sends queued renders to the main-thread fallback when the pool is disposed', async () => {
  const pool = new PageAssetWorkerPool({ workerCount: 1 });
  const outcomes = [0, 1, 2].map((pageIndex) => startRender(pool, pageIndex));
  expect(state.workers[0].postMessage).toHaveBeenCalledTimes(1);

  await pool.dispose();
  await vi.runAllTimersAsync();

  expect(outcomes).toEqual([FALLBACK, FALLBACK, FALLBACK]);
});

it('sends queued renders to the main-thread fallback when the last worker fails', async () => {
  const pool = new PageAssetWorkerPool({ workerCount: 2 });
  const outcomes = [0, 1, 2, 3].map((pageIndex) => startRender(pool, pageIndex));

  for (const worker of state.workers) worker.onerror({ message: 'worker script unavailable' });
  await vi.runAllTimersAsync();

  expect(pool.getWorkerCount()).toBe(0);
  expect(outcomes).toEqual([FALLBACK, FALLBACK, FALLBACK, FALLBACK]);
});
