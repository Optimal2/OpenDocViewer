// File: src/contexts/ViewerProvider.closedSession.test.js
/**
 * A page whose document is closed while its render waits: the renderer rejects the render, and that
 * is not logged as a failed page. A render that fails in an open document still is.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const harness = vi.hoisted(() => ({ states: [], renderer: null, logError: null }));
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
vi.mock('../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: (...args) => harness.logError(...args) },
}));
vi.mock('../utils/pageAssetRenderer.js', () => ({ createPageAssetRenderer: () => harness.renderer }));
vi.mock('../utils/sourceTempStore.js', () => ({ createSourceTempStore: () => ({ ready: async () => {}, cleanup: async () => {}, getStats: () => ({}) }) }));
vi.mock('../utils/pageAssetStore.js', () => ({ createPageAssetStore: () => ({
  ready: async () => {}, cleanup: async () => {}, getStats: () => ({}), getAsset: async () => null, putAsset: async () => {},
}) }));

import { ViewerProvider } from './ViewerProvider.jsx';
import { getDocumentLoadingConfig } from '../utils/documentLoadingConfig.js';

/** An open document with one image page. */
async function setup() {
  const api = ViewerProvider({ children: null }).props.value;
  await api.initializeDocumentSession({ config: getDocumentLoadingConfig({}) });
  api.registerSourceDescriptor({ sourceKey: 'image', fileExtension: 'png', fileIndex: 0 });
  api.insertPageAtIndex({ sourceKey: 'image', pageIndex: 0, fileExtension: 'png', status: 0 }, 0);
  return api;
}

beforeEach(() => {
  harness.states = [];
  harness.logError = vi.fn();
});

describe('a render that is rejected', () => {
  it('logs no error for a page whose document was closed while it waited', async () => {
    let rejectRender;
    let reportStart;
    const started = new Promise((resolve) => { reportStart = resolve; });
    harness.renderer = {
      updateConfig: () => {},
      renderPageAsset: () => new Promise((_resolve, reject) => {
        rejectRender = reject;
        reportStart();
      }),
      dispose: async () => { rejectRender(new Error('Renderer disposed')); },
    };
    const api = await setup();
    const waiting = api.ensurePageAsset(0, 'full');
    await started;

    await api.disposeDocumentSession();

    expect(await waiting).toBeNull();
    expect(harness.logError).not.toHaveBeenCalled();
  });

  it('logs an error for a page that fails while its document is open', async () => {
    harness.renderer = {
      updateConfig: () => {},
      renderPageAsset: async () => { throw new Error('Broken image'); },
      dispose: async () => {},
    };
    const api = await setup();

    expect(await api.ensurePageAsset(0, 'full')).toBeNull();
    expect(harness.logError).toHaveBeenCalledWith('Failed to ensure page asset', {
      pageIndex: 0, variant: 'full', error: 'Broken image',
    });
    await api.disposeDocumentSession();
  });
});
