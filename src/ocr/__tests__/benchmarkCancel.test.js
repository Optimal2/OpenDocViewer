// File: src/ocr/__tests__/benchmarkCancel.test.js
// @vitest-environment jsdom
/**
 * The OCR benchmark cancelled in the middle of a scenario: a page that was still being prepared
 * when the engines were terminated is not recognised afterwards (that would start a new worker),
 * and the main-thread sampler is stopped. Engines, images and the sampler are fakes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runOcrBenchmark } from '../benchmark.js';

const pages = Array.from({ length: 6 }, (_, index) => ({ sourceKey: 'doc', pageIndex: index, fileExtension: 'png', status: 1, fullSizeStatus: 1 }));
const NO_LAG = { samples: 0, hiddenSamples: 0, lagMeanMs: 0, lagMaxMs: 0, stalls: 0, longTasks: 0, longTaskMs: 0 };

/** One scenario only: the given worker count, the configured languages, the full image. */
const configFor = (workerCount) => ({
  ocr: {
    enabled: true,
    languages: ['swe', 'eng'],
    benchmark: { enabled: true, pageLimit: 6, workerCounts: [workerCount], languageVariants: ['configured'], imageScales: [1], delayBetweenRunsMs: 0 },
  },
});

function makeEngine() {
  return {
    ensureStarted: vi.fn(async () => {}),
    recognize: vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { text: 'Hej', confidence: 90, words: [{ text: 'Hej' }] };
    }),
    terminate: vi.fn(async () => {}),
  };
}

/** Start a run that is cancelled as soon as its first page is done; `settled` holds the error. */
function startCancelledRun({ workerCount, engine, prepareImage, stop }) {
  const controller = new AbortController();
  const settled = vi.fn();
  runOcrBenchmark({
    config: configFor(workerCount),
    allPages: pages,
    ensurePageAsset: async (index) => `/pages/${index}.png`,
    signal: controller.signal,
    onProgress: (event) => { if (event.completedPages === 1) controller.abort(); },
    inject: {
      createEngine: () => ({ engine }),
      prepareImage,
      fetchBlob: async (url) => new Blob([url], { type: 'image/png' }),
      cores: 4,
      deviceMemoryGiB: 8,
      lagSampler: () => ({ stop }),
      save: vi.fn(),
    },
  }).then(() => settled(null), settled);
  return settled;
}

describe('runOcrBenchmark cancelled in the middle of a scenario', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('does not recognise a page that was still being prepared when the engines were terminated', async () => {
    const engine = makeEngine();
    // The first page stays in its preparation until the test lets it go; the other lane goes on.
    let releaseHeld;
    const held = new Promise((resolve) => { releaseHeld = resolve; });
    const prepareImage = vi.fn(async (blob) => {
      if (prepareImage.mock.calls.length === 1) await held;
      return { blob, width: 1000, height: 1400 };
    });
    const settled = startCancelledRun({ workerCount: 2, engine, prepareImage, stop: vi.fn(() => NO_LAG) });

    await vi.advanceTimersByTimeAsync(100);
    expect(settled).toHaveBeenCalledTimes(1);
    expect(settled.mock.calls[0][0]?.name).toBe('AbortError');
    expect(engine.terminate).toHaveBeenCalledTimes(1);
    expect(prepareImage).toHaveBeenCalledTimes(2);
    expect(engine.recognize).toHaveBeenCalledTimes(1);

    releaseHeld();
    await vi.advanceTimersByTimeAsync(100);
    expect(engine.recognize).toHaveBeenCalledTimes(1);
  });

  it('stops the main-thread sampler when the run is cancelled with pages left', async () => {
    const engine = makeEngine();
    const stop = vi.fn(() => NO_LAG);
    const prepareImage = vi.fn(async (blob) => ({ blob, width: 1000, height: 1400 }));
    const settled = startCancelledRun({ workerCount: 1, engine, prepareImage, stop });

    await vi.advanceTimersByTimeAsync(100);
    expect(settled).toHaveBeenCalledTimes(1);
    expect(settled.mock.calls[0][0]?.name).toBe('AbortError');
    expect(engine.recognize).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
