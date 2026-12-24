// @vitest-environment jsdom
// File: src/contexts/ViewerProvider.memoryStageQueue.test.jsx
/**
 * The memory monitor changes stage between two render batches, when no page is being rendered: the
 * pages that still wait are rendered all the same, so the document becomes ready.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import { ViewerProvider } from './ViewerProvider.jsx';
import ViewerContext from './viewerContext.js';
import { getDocumentLoadingConfig } from '../utils/documentLoadingConfig.js';

const BATCH_SIZE = 24;
const PAGE_COUNT = BATCH_SIZE + 6;
const SAMPLE_INTERVAL_MS = 1234;

const harness = vi.hoisted(() => ({ sourceBytes: 0 }));
vi.mock('../utils/sourceTempStore.js', () => ({ createSourceTempStore: () => ({
  ready: async () => {}, cleanup: async () => {}, getStats: () => ({ totalBytes: harness.sourceBytes }),
}) }));
vi.mock('../utils/pageAssetStore.js', () => ({ createPageAssetStore: () => ({
  ready: async () => {}, cleanup: async () => {}, getStats: () => ({}), getAsset: async () => null, putAsset: async () => {},
}) }));
// Rendering in a worker needs no timer here, so the pause between two batches is the only one.
vi.mock('../utils/pageAssetRenderer.js', () => ({ createPageAssetRenderer: () => ({
  updateConfig() {},
  dispose: async () => {},
  canRenderInWorker: () => true,
  renderPageAsset: async () => ({ blob: new Blob(['raster'], { type: 'image/png' }), width: 100, height: 140, mimeType: 'image/png' }),
}) }));
vi.mock('../utils/pdfSignatureInspector.js', () => ({ getDocumentSignatures: vi.fn(), disposePdfSignatureWorker: vi.fn() }));

let root;
let originalCreate;
let originalRevoke;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.spyOn(globalThis, 'setInterval');
  harness.sourceBytes = 0;
  let sequence = 0;
  originalCreate = URL.createObjectURL;
  originalRevoke = URL.revokeObjectURL;
  URL.createObjectURL = () => `blob:memory-stage-queue-${sequence += 1}`;
  URL.revokeObjectURL = () => {};
  root = createRoot(document.createElement('div'));
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Finish all work that waits for no timer. */
const settle = async () => {
  for (let count = 0; count < 10; count += 1) await act(async () => {});
};

it('renders the waiting pages when the memory monitor changes stage between two batches', async () => {
  const config = getDocumentLoadingConfig({ documentLoading: {
    mode: 'auto',
    adaptiveMemory: { performanceWindowPageCount: 1 },
    render: { warmupBatchSize: BATCH_SIZE },
    memoryPressure: { enabled: true, sampleIntervalMs: SAMPLE_INTERVAL_MS, softResidentMiB: 1, hardResidentMiB: 1000 },
  } });
  expect(config.render.warmupBatchSize).toBe(BATCH_SIZE);

  let api;
  function Consumer() { api = useContext(ViewerContext); return null; }
  await act(async () => { root.render(createElement(ViewerProvider, null, createElement(Consumer))); });
  await act(async () => { await api.initializeDocumentSession({ config }); });
  await act(async () => {
    api.insertPagesAtIndex(Array.from({ length: PAGE_COUNT }, (_, index) => {
      api.registerSourceDescriptor({ sourceKey: `scan-${index}`, fileExtension: 'png', fileIndex: index });
      return { sourceKey: `scan-${index}`, fileExtension: 'png', pageIndex: 0, status: 0, fullSizeStatus: 0, fullSizeUrl: '' };
    }), 0);
  });
  await settle();
  // The first batch is done and the second waits for the timer that pauses between batches.
  expect(api.memoryPressureStage).toBe('normal');
  expect(api.pageLoadState).toMatchObject({ readyPages: BATCH_SIZE, pendingPages: PAGE_COUNT - BATCH_SIZE });

  // The monitor takes its next sample in that pause.
  harness.sourceBytes = 2 * 1024 * 1024;
  await act(async () => {
    for (const [sample, delay] of vi.mocked(globalThis.setInterval).mock.calls) {
      if (delay === SAMPLE_INTERVAL_MS) sample();
    }
  });
  expect(api.memoryPressureStage).toBe('soft');

  for (let count = 0; count < 20; count += 1) {
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    await settle();
  }
  expect(api.pageLoadState).toMatchObject({ readyPages: PAGE_COUNT, pendingPages: 0, allPagesReady: true });
});
