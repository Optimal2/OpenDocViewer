// @vitest-environment jsdom
// File: src/contexts/ViewerProvider.memoryStage.test.jsx
/**
 * The memory monitor changes stage while the real document loader is mounted: the load goes on
 * where it is, so every file is fetched once and the pages stay.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import { ViewerProvider } from './ViewerProvider.jsx';
import ViewerContext from './viewerContext.js';
import DocumentLoader from '../components/DocumentLoader/DocumentLoader.js';
import { fetchAndArrayBuffer } from '../components/DocumentLoader/documentLoaderUtils.js';

vi.mock('react-i18next', () => {
  const t = (key) => key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});
vi.mock('../components/DocumentLoader/documentLoaderUtils.js', () => ({
  getTotalPages: async () => 1, generateDocumentList: () => [], generateDemoList: () => [],
  fetchAndArrayBuffer: vi.fn(),
}));
vi.mock('../components/DocumentLoader/LoadPressureDialog.jsx', () => ({ default: () => null }));
vi.mock('../utils/sourceTempStore.js', () => ({ createSourceTempStore: () => ({
  ready: async () => {}, cleanup: async () => {}, getStats: () => ({}), putSource: async () => ({}), getBlob: async () => null,
}) }));
vi.mock('../utils/pageAssetStore.js', () => ({ createPageAssetStore: () => ({
  ready: async () => {}, cleanup: async () => {}, getStats: () => ({}), getAsset: async () => null, putAsset: async () => {},
}) }));
vi.mock('../utils/pageAssetRenderer.js', () => ({ createPageAssetRenderer: () => ({
  updateConfig() {},
  dispose: async () => {},
  renderPageAsset: async () => ({ blob: new Blob(['raster'], { type: 'image/png' }), width: 100, height: 140, mimeType: 'image/png' }),
}) }));
vi.mock('../utils/pdfSignatureInspector.js', () => ({ getDocumentSignatures: vi.fn(), disposePdfSignatureWorker: vi.fn() }));

const PNG = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0);
const SOURCES = ['a', 'b'].map((name) => ({ url: `https://example.test/files/${name}.png`, ext: 'png' }));

let root;
let originalCreate;
let originalRevoke;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // Two pages are past the performance window and reach the page limit of the memory mode.
  vi.stubGlobal('__ODV_GET_CONFIG__', () => ({ documentLoading: {
    mode: 'auto',
    adaptiveMemory: { performanceWindowPageCount: 1 },
    memoryPressure: { enabled: true, forceMemoryModeAbovePageCount: 2 },
  } }));
  // A file asked for again never arrives, so a load that starts over ends there instead of repeating.
  const delivered = new Set();
  vi.mocked(fetchAndArrayBuffer).mockReset().mockImplementation(async (url, options) => {
    if (delivered.has(url)) return new Promise(() => {});
    delivered.add(url);
    options.onResponse({ headers: new Headers({ 'Content-Type': 'image/png' }) });
    return PNG.slice().buffer;
  });
  let sequence = 0;
  originalCreate = URL.createObjectURL;
  originalRevoke = URL.revokeObjectURL;
  URL.createObjectURL = () => `blob:memory-stage-${sequence += 1}`;
  URL.revokeObjectURL = () => {};
  root = createRoot(document.createElement('div'));
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
  vi.unstubAllGlobals();
});

/** The render queue advances on zero-delay timers. */
const turn = () => act(async () => { await new Promise((resolve) => { setTimeout(resolve, 0); }); });

it('does not start the load over when the memory monitor changes stage', async () => {
  let api;
  let reachedHard = false;
  function Consumer() {
    api = useContext(ViewerContext);
    if (api.memoryPressureStage === 'hard') reachedHard = true;
    return null;
  }
  await act(async () => {
    root.render(createElement(ViewerProvider, null,
      createElement(DocumentLoader, { sourceList: SOURCES }, createElement(Consumer))));
  });

  for (let count = 0; count < 200 && !(reachedHard && api.pageLoadState.allPagesReady); count += 1) await turn();
  expect(reachedHard).toBe(true);
  // A load that starts over does so on the stage change: give it turns to show.
  for (let count = 0; count < 20; count += 1) await turn();

  expect(vi.mocked(fetchAndArrayBuffer).mock.calls.map(([url]) => url)).toEqual(SOURCES.map(({ url }) => url));
  expect(api.memoryPressureStage).toBe('hard');
  expect(api.pageLoadState).toMatchObject({ discoveredPages: 2, failedPages: 0, allPagesReady: true });
});
