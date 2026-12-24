// File: src/contexts/ViewerProvider.warmupSessionChange.test.js
/**
 * A PDF warm-up batch that is still being rendered when another document is opened: its pages belong
 * to the closed session and are not shown in the new one.
 */
import { beforeEach, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => ({ states: [], renderer: null }));
// Same deterministic harness as ViewerProvider.test.js: provider callbacks run with direct
// state/ref updates and without effects.
vi.mock('react', async (original) => ({
  ...await original(),
  useState: (initial) => {
    const slot = harness.states.length;
    harness.states.push(typeof initial === 'function' ? initial() : initial);
    return [harness.states[slot], (next) => { harness.states[slot] = typeof next === 'function' ? next(harness.states[slot]) : next; }];
  },
  useRef: (current) => ({ current }), useCallback: (fn) => fn, useMemo: (fn) => fn(), useEffect: () => {},
}));
vi.mock('../logging/systemLogger.js', () => ({ default: { debug() {}, info() {}, warn() {}, error() {} } }));
vi.mock('../utils/pageAssetRenderer.js', () => ({ createPageAssetRenderer: () => harness.renderer }));
vi.mock('../utils/sourceTempStore.js', () => ({ createSourceTempStore: () => ({ ready: async () => {}, cleanup: async () => {}, getStats: () => ({}) }) }));
vi.mock('../utils/pageAssetStore.js', () => ({ createPageAssetStore: () => ({
  ready: async () => {}, cleanup: async () => {}, getStats: () => ({}), getAsset: async () => null, putAsset: async () => {},
}) }));

import { ViewerProvider } from './ViewerProvider.jsx';
import { getDocumentLoadingConfig } from '../utils/documentLoadingConfig.js';

const config = getDocumentLoadingConfig({ documentLoading: { render: {
  strategy: 'eager-nearby', pdfWorkerWarmupBatchMode: 'partitioned', thumbnailSourceStrategy: 'prefer-full-images',
} } });

beforeEach(() => { harness.states = []; });

/** Open a session with one PDF of two pages. */
async function openPdf(api, sourceKey) {
  await api.initializeDocumentSession({ config });
  api.registerSourceDescriptor({ sourceKey, fileExtension: 'pdf', fileIndex: 0, pageCount: 2 });
  api.insertPagesAtIndex([0, 1].map((pageIndex) => ({ sourceKey, pageIndex, fileExtension: 'pdf', status: 1 })), 0);
}

it('does not show a warm-up page of the closed document in the new one', async () => {
  let batch = null;
  harness.renderer = {
    updateConfig: () => {},
    dispose: async () => {},
    canRenderPdfBatchInWorker: () => true,
    renderPdfPageAssetBatch: (descriptors, options) => new Promise((resolve) => {
      batch = { descriptors, options, finish: resolve };
    }),
  };
  const api = ViewerProvider({ children: null }).props.value;
  await openPdf(api, 'closed');
  api.scheduleSourceWarmup(0, 2);
  await vi.waitFor(() => expect(batch).not.toBeNull());
  expect(batch.descriptors.map(({ sourceKey, pageIndex }) => [sourceKey, pageIndex])).toEqual([['closed', 0], ['closed', 1]]);

  harness.renderer = { updateConfig: () => {}, dispose: async () => {} };
  await openPdf(api, 'opened');
  for (const itemId of [0, 1]) {
    batch.options.onItemResult({ itemId, ok: true, blob: new Blob(['page of the closed document']), width: 11, height: 11 });
  }
  batch.finish();

  // The pages are the provider's first state.
  expect(harness.states[0].map((page) => [page.sourceKey, page.fullSizeUrl || '', page.realWidth]))
    .toEqual([['opened', '', undefined], ['opened', '', undefined]]);
  await api.disposeDocumentSession();
});
