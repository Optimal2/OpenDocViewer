// @vitest-environment jsdom
// File: src/components/__tests__/edgeScrollFitZoom.test.jsx
/**
 * A page that is ready while the page left is still on screen is laid out at its own fit zoom at
 * once, so a page turn backwards at the scroll edge ends at the end of the page turned to.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('react-i18next', () => {
  const t = (key, options) => options?.defaultValue || key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});
vi.mock('../KeyTips.jsx', () => ({ default: () => null }));
vi.mock('../DocumentViewer/CompareZoomOverlay.jsx', () => ({ default: () => null }));

import DocumentViewerRender from '../DocumentViewer/DocumentViewerRender.jsx';
import ViewerContext from '../../contexts/viewerContext.js';

const PANE = { width: 400, height: 500 };
// Fitted to the pane's width, page 1 is 1200 high and page 2 is 200 high.
const SIZES = [{ width: 100, height: 300 }, { width: 200, height: 100 }];
const FITTED_HEIGHT = 1200;
const PAGES = SIZES.map(({ width, height }, index) => ({
  sourceKey: `page-${index + 1}`, status: 0, fullSizeStatus: 0, fullSizeUrl: '', realWidth: width, realHeight: height,
}));
const urlOf = (index) => `blob:https://viewer.example/page-${index + 1}`;
const IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };
const EDGE_SCROLL = { enabled: true, thresholdPx: 720, quietMs: 140, decayMs: 650 };
const noop = () => {};

let container;
let root;
let answers;

/** The viewer's page and zoom state. */
function Host({ context, documentRenderRef, compareRef }) {
  const [page, setPage] = useState(2);
  const [zoom, setZoom] = useState(1);
  return createElement(ViewerContext.Provider, { value: context }, createElement(DocumentViewerRender, {
    pageNumber: page,
    comparePageNumber: null,
    isComparing: false,
    primaryVisiblePageNumber: page,
    compareVisiblePageNumber: null,
    totalVisiblePages: PAGES.length,
    allPages: PAGES,
    zoom,
    zoomMode: 'FIT_WIDTH',
    setZoom,
    primaryImageProperties: IMAGE,
    compareImageProperties: IMAGE,
    documentRenderRef,
    compareRef,
    edgeScrollPageTurnConfig: EDGE_SCROLL,
    onEdgeScrollPreviousPage: () => setPage((current) => current - 1),
    onEdgeScrollNextPage: () => setPage((current) => current + 1),
  }));
}

const viewportOf = () => container.querySelector('.document-render-viewport');
const stageHeight = () => parseFloat(container.querySelector('.document-render-container').style.height) || 0;

/** Hand over the page's image. It counts as loaded, and no load event follows. */
const deliverPage = (index) => act(async () => { answers.get(index)(urlOf(index)); });

/** jsdom has no layout: the pane has a fixed size and scrolls over the page stage. */
function giveLayout(viewport) {
  let position = 0;
  const contentHeight = () => Math.max(PANE.height, stageHeight());
  const clamp = (value) => Math.max(0, Math.min(value, contentHeight() - PANE.height));
  Object.defineProperties(viewport, {
    clientWidth: { configurable: true, get: () => PANE.width },
    clientHeight: { configurable: true, get: () => PANE.height },
    scrollHeight: { configurable: true, get: contentHeight },
    scrollTop: { configurable: true, get: () => clamp(position), set: (value) => { position = clamp(value); } },
  });
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  const sizeOf = (image) => SIZES[SIZES.findIndex((_size, index) => urlOf(index) === image.src)];
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockImplementation(function naturalWidth() { return sizeOf(this)?.width || 0; });
  vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockImplementation(function naturalHeight() { return sizeOf(this)?.height || 0; });
  answers = new Map();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('fits a page to the pane in the commit that shows it, so a turn back ends at its end', async () => {
  const context = {
    ensurePageAsset: (index) => new Promise((resolve) => { answers.set(index, resolve); }),
    touchPageAsset: noop,
    pinPageAsset: noop,
    unpinPageAsset: noop,
    // Longer than the test: the page left stays on screen until the page turned to is ready.
    documentLoadingConfig: { render: { loadingOverlayDelayMs: 60000, lookAheadPageCount: 0, lookBehindPageCount: 0 } },
  };
  const refs = { documentRenderRef: { current: null }, compareRef: { current: null } };
  await act(async () => { root.render(createElement(Host, { context, ...refs })); });
  const viewport = viewportOf();
  giveLayout(viewport);
  await deliverPage(1);
  expect(stageHeight()).toBe(200);

  for (let i = 0; i < 3; i += 1) {
    await act(async () => {
      viewport.dispatchEvent(new WheelEvent('wheel', { deltaY: -400, bubbles: true, cancelable: true }));
    });
  }
  expect(answers.has(0)).toBe(true);
  await deliverPage(0);
  expect(stageHeight()).toBe(FITTED_HEIGHT);

  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(viewport.scrollTop).toBe(FITTED_HEIGHT - PANE.height);
});
