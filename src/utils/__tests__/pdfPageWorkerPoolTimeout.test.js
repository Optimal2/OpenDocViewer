// @vitest-environment node
// The time limit of a page batch: it is for one page, however many pages the batch has.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const log = vi.hoisted(() => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }));
vi.mock('../../logging/systemLogger.js', () => ({ default: log }));

import { PdfPageWorkerPool } from '../pdfPageWorkerPool.js';

const LIMIT_MS = 10000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

/** Start a batch in a pool with one stand-in worker. `outcome` settles with the result or the error. */
function startBatch(itemCount) {
  const worker = { postMessage: vi.fn(), terminate: vi.fn() };
  const pool = new PdfPageWorkerPool({ workerCount: 0, taskTimeoutMs: LIMIT_MS });
  pool.workers.push({ worker, busy: false, activeTaskId: null, dead: false });
  pool.workerCount = 1;
  const items = Array.from({ length: itemCount }, (_value, itemId) => ({ itemId, payload: {} }));
  const outcome = pool.renderBatch(items).then((result) => result, (error) => error);
  const { taskId } = worker.postMessage.mock.calls[0][0];
  const deliver = (itemId) => pool.handleMessage(0, {
    data: { type: 'renderPdfPageAssetBatchItem', taskId, itemId, itemIndex: itemId, ok: true, blob: new Blob() },
  });
  const finish = () => pool.handleMessage(0, {
    data: { type: 'renderPdfPageAssetBatchResult', taskId, ok: true, itemCount, successCount: itemCount, errorCount: 0 },
  });
  return { worker, outcome, deliver, finish };
}

it('lets a batch take longer than the limit while it delivers pages', async () => {
  const { worker, outcome, deliver, finish } = startBatch(3);
  for (const itemId of [0, 1, 2]) {
    vi.advanceTimersByTime(LIMIT_MS * 0.8);
    deliver(itemId);
  }
  expect(worker.terminate).not.toHaveBeenCalled();
  finish();
  expect((await outcome).summary).toMatchObject({ successCount: 3, receivedItems: 3 });

  vi.advanceTimersByTime(LIMIT_MS * 2);
  expect(worker.terminate).not.toHaveBeenCalled();
});

it('stops a batch that has delivered a page and then gets stuck', async () => {
  const { worker, outcome, deliver } = startBatch(3);
  vi.advanceTimersByTime(LIMIT_MS * 0.8);
  deliver(0);
  vi.advanceTimersByTime(LIMIT_MS - 1);
  expect(worker.terminate).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(worker.terminate).toHaveBeenCalledTimes(1);
  expect((await outcome).code).toBe('pdf-worker-timeout');
});

it('logs a worker that is stopped by the limit', async () => {
  const { outcome } = startBatch(2);
  vi.advanceTimersByTime(LIMIT_MS);
  await outcome;
  expect(log.warn).toHaveBeenCalledTimes(1);
  expect(log.warn.mock.calls[0][1]).toEqual({ remainingWorkers: 0, taskTimeoutMs: LIMIT_MS });
});
