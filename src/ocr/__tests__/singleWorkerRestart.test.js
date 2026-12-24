// File: src/ocr/__tests__/singleWorkerRestart.test.js
// @vitest-environment jsdom
/**
 * A client with one recognition worker whose worker cannot start again after the idle shutdown:
 * that page fails, and the next page gets a fresh worker.
 *
 * The real queue (queue.js) on the engine the viewer builds (createConfiguredOcrEngine); only
 * tesseract.js's worker is a fake.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OCR_PAGE_DECISION } from '../classify.js';
import { OCR_STARTUP_FAILURE } from '../engine.js';
import { OCR_PAGE_STATUS, createOcrQueue } from '../queue.js';
import { createOcrResultCache } from '../resultCache.js';
import { createConfiguredOcrEngine } from '../setup.js';
import { makeOcrPageKey } from '../../utils/ocrPageKey.js';

const MANIFEST = Object.freeze({
  root: 'ocr/',
  workerPath: 'ocr/tesseract-7.0.0-core-7.0.0/worker.min.js',
  corePath: 'ocr/tesseract-7.0.0-core-7.0.0/tesseract-core-simd-lstm.wasm.js',
  langPath: 'ocr/tessdata-4.0.0_best_int-0123456789ab/',
  languages: ['swe', 'eng'],
});

const PLAN = Array.from({ length: 3 }, (_, index) => ({
  key: makeOcrPageKey('doc', index),
  sourceKey: 'doc',
  pageIndex: index,
  viewerIndex: index,
  page: { sourceKey: 'doc', pageIndex: index, fileExtension: 'png', status: 1, fullSizeStatus: 1 },
}));

/** @type {(Object|null)} */
let queue = null;

/** The viewer's engine for one worker, with a queue; `run(plan)` resolves when the queue is idle. */
function open(createWorker) {
  const log = { error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() };
  const { engine, workerCount } = createConfiguredOcrEngine({ ocr: { enabled: true, workerCount: 1 } }, {
    createWorker,
    log,
    manifest: MANIFEST,
    moduleUrl: 'https://host.example/app/assets/ocr-Ab12Cd34.js',
    documentBaseUrl: 'https://host.example/app/index.html',
    dev: false,
  });
  let reportIdle = () => {};
  queue = createOcrQueue({
    engine,
    concurrency: workerCount,
    cache: createOcrResultCache({ limit: 10 }),
    probeTextLayer: async () => ({ usable: false }),
    getPageImage: async (entry) => ({ blob: `page-${entry.pageIndex + 1}`, width: 100, height: 100 }),
    classify: () => ({ decision: OCR_PAGE_DECISION.RECOGNIZE }),
    log,
    onIdle: () => reportIdle(),
  });
  return {
    run: (plan) => new Promise((resolve) => {
      reportIdle = resolve;
      queue.setWindow(plan);
    }),
    statuses: () => PLAN.map((entry) => queue.getSnapshot().pages[entry.key]?.status),
  };
}

const startFailure = () => new Error('Network error while fetching the language model');

afterEach(() => {
  queue?.dispose();
  queue = null;
});

describe('one recognition worker', () => {
  it('fails only the page whose worker cannot start again after the idle shutdown', async () => {
    const createWorker = vi.fn(async () => {
      if (createWorker.mock.calls.length === 2) throw startFailure();
      return {
        recognize: vi.fn(async (image) => ({ data: { text: String(image), confidence: 90, blocks: [] } })),
        terminate: vi.fn(async () => {}),
      };
    });
    const { run, statuses } = open(createWorker);

    await run(PLAN.slice(0, 1));
    expect(statuses()[0]).toBe(OCR_PAGE_STATUS.DONE);
    expect(await queue.releaseEngineIfIdle()).toBe(true);
    await run(PLAN);

    expect(statuses()).toEqual([OCR_PAGE_STATUS.DONE, OCR_PAGE_STATUS.FAILED, OCR_PAGE_STATUS.DONE]);
    expect(queue.getSnapshot().engineFailure).toBeNull();
    expect(createWorker).toHaveBeenCalledTimes(3);
  });

  it('still stops after one attempt when the very first start fails', async () => {
    const createWorker = vi.fn(async () => { throw startFailure(); });
    const { run } = open(createWorker);

    await run(PLAN);

    expect(queue.getSnapshot().engineFailure).toBe(OCR_STARTUP_FAILURE.ASSETS);
    expect(createWorker).toHaveBeenCalledTimes(1);
  });
});
