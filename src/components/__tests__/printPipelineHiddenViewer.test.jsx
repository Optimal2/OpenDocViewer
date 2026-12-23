// @vitest-environment jsdom
// File: src/components/__tests__/printPipelineHiddenViewer.test.jsx
/**
 * The viewer is hidden, not unmounted, while the window is narrow (DocumentConsumerWrapper.jsx).
 * A PDF job stops when that happens, so its progress state must go too: a state left open keeps
 * printing locked when the viewer is shown again.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Activity, act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('../DocumentToolbar/usePdfPrebuildAllPages.js', () => {
  const prebuild = { status: { state: 'off', completed: 0, total: 0, error: '', paused: false }, getCachedBlob: () => null, cancel: () => {} };
  return { default: () => prebuild };
});
vi.mock('../../logging/userLogger.js', () => ({ default: { submitPrint: vi.fn() } }));
vi.mock('react-i18next', () => {
  const t = (key, options) => (options && options.defaultValue) || key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});

const { default: usePrintPipeline } = await import('../DocumentToolbar/usePrintPipeline.js');

const PAGES = [{ documentId: 'doc-1' }];
const REF = { current: null };
const noop = () => {};
let root;
let pipeline;

function Viewer() {
  pipeline = usePrintPipeline({
    pageNumber: 1,
    totalPages: 1,
    sessionTotalPages: 1,
    allPages: PAGES,
    documentRenderRef: REF,
    compareRef: REF,
    viewerContainerRef: REF,
    openPrintDialog: noop,
    closePrintDialog: noop,
  });
  return createElement('output', { 'data-open': String(pipeline.pdfProgress.open) });
}
const show = (mode) => act(async () => root.render(createElement(Activity, { mode }, createElement(Viewer))));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  root = createRoot(document.createElement('div'));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('does not keep printing locked after the viewer was hidden during a PDF job', async () => {
  await show('visible');
  await act(async () => {
    pipeline.handlePrintSubmit({ mode: 'all', allScope: 'session', reason: '', forWhom: '', printBackend: 'pdf', printAction: 'print' });
    await vi.advanceTimersByTimeAsync(30);
  });
  expect(pipeline.pdfProgress.open).toBe(true);

  await show('hidden');
  await show('visible');
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });

  expect(pipeline.pdfProgress.open).toBe(false);
});
