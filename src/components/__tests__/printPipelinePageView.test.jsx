// @vitest-environment jsdom
// File: src/components/__tests__/printPipelinePageView.test.jsx
/**
 * The all-pages PDF prebuild has to know when the ordinary page view is replaced by another view:
 * DocumentViewer says so, and the print pipeline hands it on.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

const prebuildArgs = vi.hoisted(() => ({ last: null }));

vi.mock('../DocumentToolbar/usePdfPrebuildAllPages.js', () => {
  const prebuild = { status: { state: 'off', completed: 0, total: 0, error: '', paused: false }, getCachedBlob: () => null, cancel: () => {} };
  return { default: (args) => { prebuildArgs.last = args; return prebuild; } };
});
vi.mock('../../logging/userLogger.js', () => ({ default: { submitPrint: vi.fn() } }));
vi.mock('react-i18next', () => {
  const t = (key, options) => (options && options.defaultValue) || key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});

import viewerSource from '../DocumentViewer/DocumentViewer.jsx?raw';

const { default: usePrintPipeline } = await import('../DocumentToolbar/usePrintPipeline.js');

const PAGES = [{ documentId: 'doc-1' }];
const REF = { current: null };
const noop = () => {};
let root;

function Viewer(props) {
  usePrintPipeline({
    pageNumber: 1,
    totalPages: 1,
    sessionTotalPages: 1,
    allPages: PAGES,
    documentRenderRef: REF,
    compareRef: REF,
    viewerContainerRef: REF,
    openPrintDialog: noop,
    closePrintDialog: noop,
    ...props,
  });
  return null;
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  prebuildArgs.last = null;
  root = createRoot(document.createElement('div'));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

it('tells the PDF prebuild whether the page view is shown', async () => {
  await act(async () => root.render(createElement(Viewer, { pageViewShown: false })));
  expect(prebuildArgs.last.pageViewShown).toBe(false);
  await act(async () => root.render(createElement(Viewer, { pageViewShown: true })));
  expect(prebuildArgs.last.pageViewShown).toBe(true);
});

it('DocumentViewer reports the page view as replaced in every state that does not render it', () => {
  const call = viewerSource.slice(viewerSource.indexOf('usePrintPipeline({'));
  const value = call.slice(0, call.indexOf('});')).match(/^\s*pageViewShown: (.*),$/m)?.[1] ?? '';
  expect(value.split(' && ').sort()).toEqual(['!compareViewOpen', '!printSelectionWorkspaceOpen', '!showEmptySelectionState']);
});
