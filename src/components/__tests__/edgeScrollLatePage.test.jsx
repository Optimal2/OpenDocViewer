// @vitest-environment jsdom
// File: src/components/__tests__/edgeScrollLatePage.test.jsx
/**
 * A page turn backwards at the scroll edge shows the end of the previous page, also when that page
 * loads long after the turn. A page chosen in another way right after the turn is left at its top.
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

const PANE_HEIGHT = 500;
const TALL = 900;
const SHORT = 300;
const PAGES = [TALL, SHORT, TALL].map((realHeight, index) => ({
  sourceKey: `page-${index + 1}`, status: 0, fullSizeStatus: 0, fullSizeUrl: '', realWidth: 100, realHeight,
}));
const IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };
const EDGE_SCROLL = { enabled: true, thresholdPx: 720, quietMs: 140, decayMs: 650 };
const noop = () => {};

let container;
let root;
let answers;
let choosePage;

/** The viewer's page state: the edge scroll turns the pane's page, `choosePage` is any other route. */
function Host({ context, start, refs }) {
  const [pages, setPages] = useState(start);
  const turn = (step) => (pane) => setPages((current) => ({ ...current, [pane]: current[pane] + step }));
  choosePage = (pane, page) => act(async () => { setPages((current) => ({ ...current, [pane]: page })); });
  return createElement(ViewerContext.Provider, { value: context }, createElement(DocumentViewerRender, {
    pageNumber: pages.primary,
    comparePageNumber: pages.compare,
    isComparing: pages.compare !== null,
    primaryVisiblePageNumber: pages.primary,
    compareVisiblePageNumber: pages.compare,
    totalVisiblePages: PAGES.length,
    allPages: PAGES,
    zoom: 1,
    zoomMode: 'ACTUAL_SIZE',
    setZoom: noop,
    primaryImageProperties: IMAGE,
    compareImageProperties: IMAGE,
    documentRenderRef: refs.primary,
    compareRef: refs.compare,
    edgeScrollPageTurnConfig: EDGE_SCROLL,
    onEdgeScrollPreviousPage: turn(-1),
    onEdgeScrollNextPage: turn(1),
  }));
}

const viewportOf = (pane) => container.querySelector(
  `${pane === 'compare' ? '.is-compare-pane' : '.is-single-pane, .is-primary-pane'}`
).querySelector('.document-render-viewport');
const advance = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

/** Hand over the page's image and finish loading it; jsdom loads no images itself. */
async function deliverPage(pane, pageNumber) {
  await act(async () => { answers.get(pageNumber - 1)(`blob:https://viewer.example/page-${pageNumber}`); });
  await act(async () => { viewportOf(pane).querySelector('img[aria-hidden="true"]').dispatchEvent(new Event('load')); });
}

/** jsdom has no layout: the pane has a fixed height and scrolls over the page stage. */
function giveLayout(viewport) {
  let position = 0;
  const contentHeight = () => Math.max(
    PANE_HEIGHT, parseFloat(viewport.querySelector('.document-render-container').style.height) || 0
  );
  const clamp = (value) => Math.max(0, Math.min(value, contentHeight() - PANE_HEIGHT));
  Object.defineProperties(viewport, {
    clientHeight: { configurable: true, get: () => PANE_HEIGHT },
    scrollHeight: { configurable: true, get: contentHeight },
    scrollTop: { configurable: true, get: () => clamp(position), set: (value) => { position = clamp(value); } },
  });
}

/** Show page 2, which fits in the pane, and wheel up until the pane turns to page 1. */
async function turnBackFromShortPage(pane) {
  const start = pane === 'compare' ? { primary: 3, compare: 2 } : { primary: 2, compare: null };
  const context = {
    ensurePageAsset: (index) => new Promise((resolve) => { answers.set(index, resolve); }),
    touchPageAsset: noop,
    pinPageAsset: noop,
    unpinPageAsset: noop,
    documentLoadingConfig: { render: { loadingOverlayDelayMs: 60000, lookAheadPageCount: 0, lookBehindPageCount: 0 } },
  };
  const refs = { primary: { current: null }, compare: { current: null } };
  await act(async () => { root.render(createElement(Host, { context, start, refs })); });
  const viewport = viewportOf(pane);
  giveLayout(viewport);
  await deliverPage(pane, 2);
  expect(viewport.scrollHeight).toBe(PANE_HEIGHT);

  for (let i = 0; i < 3; i += 1) {
    await act(async () => {
      viewport.dispatchEvent(new WheelEvent('wheel', { deltaY: -400, bubbles: true, cancelable: true }));
    });
  }
  expect(answers.has(0)).toBe(true);
  return viewport;
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  answers = new Map();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each(['primary', 'compare'])('shows the end of a previous page that loads late in the %s pane', async (pane) => {
  const viewport = await turnBackFromShortPage(pane);
  await advance(1000);
  await deliverPage(pane, 1);
  expect(viewport.scrollHeight).toBe(TALL);
  expect(viewport.scrollTop).toBe(TALL - PANE_HEIGHT);

  // From then on the position is the user's.
  await advance(100);
  viewport.scrollTop = 100;
  await advance(1000);
  expect(viewport.scrollTop).toBe(100);
});

it('leaves a page chosen in another way right after the turn at its top', async () => {
  const viewport = await turnBackFromShortPage('primary');
  await choosePage('primary', 3);
  await deliverPage('primary', 3);
  expect(viewport.scrollHeight).toBe(TALL);
  await advance(1000);
  expect(viewport.scrollTop).toBe(0);
});
