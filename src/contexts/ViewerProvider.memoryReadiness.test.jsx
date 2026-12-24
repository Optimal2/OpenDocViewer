// @vitest-environment jsdom
// File: src/contexts/ViewerProvider.memoryReadiness.test.jsx
/**
 * Memory mode with more pages than the full-page cache holds: every page is rendered once, the
 * document then counts as ready although some images have been evicted, and rendering stops.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import { ViewerProvider } from './ViewerProvider.jsx';
import ViewerContext from './viewerContext.js';
import { getDocumentLoadingConfig } from '../utils/documentLoadingConfig.js';

const PAGE_COUNT = 4;
const CACHE_LIMIT = 2;
// Renders beyond this never complete, so a render loop ends here instead of running on.
const RENDER_BUDGET = PAGE_COUNT * 4;

const harness = vi.hoisted(() => ({ renderPageAsset: null }));
vi.mock('../utils/sourceTempStore.js', () => ({ createSourceTempStore: () => ({
  ready: async () => {}, dispose: async () => {}, getStats: () => ({}),
}) }));
vi.mock('../utils/pageAssetStore.js', () => ({ createPageAssetStore: () => ({
  ready: async () => {}, dispose: async () => {}, getStats: () => ({}), getAsset: async () => null, putAsset: async () => {},
}) }));
vi.mock('../utils/pageAssetRenderer.js', () => ({ createPageAssetRenderer: () => ({
  updateConfig() {}, dispose: async () => {}, renderPageAsset: (...args) => harness.renderPageAsset(...args),
}) }));
vi.mock('../utils/pdfSignatureInspector.js', () => ({ getDocumentSignatures: vi.fn(), disposePdfSignatureWorker: vi.fn() }));

let root;
let container;
let originalCreate;
let originalRevoke;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let sequence = 0;
  originalCreate = URL.createObjectURL;
  originalRevoke = URL.revokeObjectURL;
  URL.createObjectURL = () => `blob:memory-readiness-${sequence += 1}`;
  URL.revokeObjectURL = () => {};
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
  vi.unstubAllGlobals();
});

it('becomes ready after one render per page and does not render evicted pages again', async () => {
  let renders = 0;
  harness.renderPageAsset = () => {
    renders += 1;
    if (renders > RENDER_BUDGET) return new Promise(() => {});
    // A real render takes time, so the page list changes and queues more pages while it is under way.
    return new Promise((resolve) => {
      setTimeout(() => resolve({ blob: new Blob(['raster'], { type: 'image/png' }), width: 100, height: 140, mimeType: 'image/png' }), 5);
    });
  };
  const config = getDocumentLoadingConfig({ documentLoading: { mode: 'memory', render: { fullPageCacheLimit: CACHE_LIMIT } } });
  expect(config.render.fullPageCacheLimit).toBe(CACHE_LIMIT);

  let api;
  function Consumer() { api = useContext(ViewerContext); return null; }
  await act(async () => { root.render(createElement(ViewerProvider, null, createElement(Consumer))); });
  await act(async () => { await api.initializeDocumentSession({ config }); });
  await act(async () => {
    const pages = Array.from({ length: PAGE_COUNT }, (_, index) => {
      api.registerSourceDescriptor({ sourceKey: `scan-${index}`, fileExtension: 'png', fileIndex: index });
      return { sourceKey: `scan-${index}`, fileExtension: 'png', pageIndex: 0, status: 0, fullSizeStatus: 0, fullSizeUrl: '' };
    });
    api.insertPagesAtIndex(pages, 0);
  });

  // The render queue advances on zero-delay timers: let it run until it is done or out of budget.
  for (let turn = 0; turn < 500 && !api.pageLoadState.allPagesReady && renders <= RENDER_BUDGET; turn += 1) {
    await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 0); }); });
  }

  expect(api.pageLoadState).toMatchObject({ discoveredPages: PAGE_COUNT, pendingPages: 0, allPagesReady: true });
  // Tasks queued while the pages were rendering are handled after readiness: count those turns too.
  for (let turn = 0; turn < RENDER_BUDGET; turn += 1) {
    await act(async () => { await new Promise((resolve) => { setTimeout(resolve, 0); }); });
  }
  expect(renders).toBe(PAGE_COUNT);
});
