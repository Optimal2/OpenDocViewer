// @vitest-environment jsdom
// File: src/components/DocumentToolbar/__tests__/usePdfPrebuildPageView.test.jsx
/**
 * The overlay and curtain views replace the ordinary page view, and its render handle is empty
 * meanwhile. The prebuilt PDFs are kept, the rest waits, and it is built when the page view returns.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('../../../logging/systemLogger.js', () => ({
  default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('../../../utils/printPdf.js', () => ({
  collectPrintablePdfSources: vi.fn(),
  createPrintPdfBlob: vi.fn(),
  releasePrintablePdfSources: vi.fn(),
}));
vi.mock('../../../utils/pdfPrebuildPlan.js', () => ({
  createPdfPrebuildAllPagesVariants: () => ({
    enabled: true,
    config: { startDelayMs: 10, maxPages: 10, concurrency: 1 },
    variants: [{ key: 'v1' }],
  }),
  getPdfPrebuildAllPagesLanguageDependency: () => 'ignore',
}));
vi.mock('../../../utils/pdfPrintCacheKey.js', () => ({
  getPdfPrintCacheKey: () => 'test-cache-key',
  getPdfPrintCacheKeyOptions: () => ({}),
  isFullSessionPageSequence: () => true,
}));
vi.mock('../../../utils/runtimeConfig.js', () => ({
  getRuntimeConfig: () => ({}),
}));

import usePdfPrebuildAllPages from '../usePdfPrebuildAllPages.js';
import logger from '../../../logging/systemLogger.js';
import { collectPrintablePdfSources, createPrintPdfBlob } from '../../../utils/printPdf.js';

const ALL_PAGES = { printBackend: 'pdf', mode: 'all', allScope: 'session' };
const PDF = new Blob(['x'], { type: 'application/pdf' });
const makePrintOptions = () => ({});

let root;
let api;
let documentRenderRef;

function Probe(props) {
  api = usePdfPrebuildAllPages({
    printEnabled: true,
    isDocumentLoading: false,
    sessionTotalPages: 2,
    documentRenderRef,
    makePrintOptions,
    ...props,
  });
  return null;
}
const render = (props = {}) => act(async () => { root.render(createElement(Probe, props)); });
const runTimers = () => act(async () => { await vi.runAllTimersAsync(); });

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.clearAllMocks();
  documentRenderRef = { current: {} };
  // As the real one: without a render handle there is nothing to collect from.
  collectPrintablePdfSources.mockImplementation(async (ref) => {
    if (!ref.current) throw new Error('No render handle.');
    return ['blob:page-1', 'blob:page-2'];
  });
  createPrintPdfBlob.mockResolvedValue(PDF);
  root = createRoot(document.createElement('div'));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('keeps the prebuilt PDF through a PDF job started while another view replaces the page view', async () => {
  await render();
  await runTimers();
  expect(api.status.state).toBe('ready');

  documentRenderRef.current = null;
  await render({ pageViewShown: false });
  await render({ pageViewShown: false, paused: true });
  await render({ pageViewShown: false, paused: false });
  expect(api.getCachedBlob(ALL_PAGES, [1, 2], 2)).toBe(PDF);
  expect(api.status.state).toBe('ready');

  documentRenderRef.current = {};
  await render({ pageViewShown: true });
  await runTimers();
  expect(api.status.state).toBe('ready');
  expect(collectPrintablePdfSources).toHaveBeenCalledTimes(1);
});

it('waits while the page view is replaced', async () => {
  documentRenderRef.current = null;
  await render({ pageViewShown: false });
  await runTimers();

  expect(api.status).toMatchObject({ state: 'pending', completed: 0, total: 1, paused: true });
  expect(collectPrintablePdfSources).not.toHaveBeenCalled();
});

it('builds what is missing when the page view returns', async () => {
  documentRenderRef.current = null;
  await render({ pageViewShown: false });
  await runTimers();

  documentRenderRef.current = {};
  await render({ pageViewShown: true });
  await runTimers();
  expect(collectPrintablePdfSources).toHaveBeenCalledTimes(1);
  expect(api.status).toMatchObject({ state: 'ready', completed: 1, total: 1 });
});

it('reports no failure when the start delay ends without a page view', async () => {
  await render();
  documentRenderRef.current = null;
  await runTimers();

  expect(api.status.state).not.toBe('error');
  expect(logger.warn).not.toHaveBeenCalled();
});
