// @vitest-environment jsdom
// File: src/components/__tests__/documentRenderSharedZoom.test.jsx
/**
 * Who sets the shared zoom when a page is mounted: in the overlay and curtain views only page A
 * fits it, whichever page loads last, and a free zoom is kept when an edited page is mounted.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('react-i18next', () => {
  const t = (key, options) => options?.defaultValue || key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});

import DocumentRender from '../DocumentRender.jsx';
import CompareCurtainView from '../DocumentViewer/CompareCurtainView.jsx';
import CompareOverlayView from '../DocumentViewer/CompareOverlayView.jsx';
import ViewerContext from '../../contexts/viewerContext.js';

const VIEWPORT = 1000;
const WIDTHS = [1240, 2480];
const IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };
const IDENTITY = { scale: 1, dx: 0, dy: 0, rotation: 0 };
const TRANSFORMS = { primary: IDENTITY, compare: IDENTITY };
const OVERLAY = { opacity: 50 };
const PAGES = WIDTHS.map((width, index) => ({
  sourceKey: `page-${index}`,
  pageIndex: 0,
  status: 1,
  fullSizeStatus: 1,
  fullSizeUrl: `blob:https://viewer.example/page-${index}`,
  realWidth: width,
  realHeight: width,
}));
const noop = () => {};

let mounted;
let answers;
let context;
let drawImage;

/** jsdom loads no images: every image reports the size of its page and counts as loaded. */
function naturalSizeOf() {
  return WIDTHS[PAGES.findIndex((page) => page.fullSizeUrl === this.src)] || 0;
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mounted = [];
  drawImage = vi.fn();
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(VIEWPORT);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(VIEWPORT);
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockImplementation(naturalSizeOf);
  vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockImplementation(naturalSizeOf);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({
    clearRect: noop, save: noop, translate: noop, rotate: noop, restore: noop, drawImage,
  }));
  context = {
    ensurePageAsset: (index) => new Promise((resolve) => { answers.set(index, () => resolve(PAGES[index].fullSizeUrl)); }),
    touchPageAsset: noop,
    pinPageAsset: noop,
    unpinPageAsset: noop,
    documentLoadingConfig: { render: { loadingOverlayDelayMs: 60000, lookAheadPageCount: 0, lookBehindPageCount: 0 } },
  };
});
afterEach(async () => {
  for (const { root, container } of mounted) {
    await act(async () => { root.unmount(); });
    container.remove();
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Mount an element in a root of its own; its pages load when their requests are answered. */
const mount = async (element) => {
  answers = new Map();
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => { root.render(createElement(ViewerContext.Provider, { value: context }, element)); });
  return container;
};
const finishLoading = (pageIndex) => act(async () => { answers.get(pageIndex)(); });

/** The view with the shared zoom as state, as in the viewer. */
function ViewWithZoom({ View }) {
  const [zoom, setZoom] = useState(1);
  return createElement(View, {
    pageNumberA: 1, pageNumberB: 2, allPages: PAGES, zoom, setZoom, zoomMode: 'FIT_WIDTH',
    imagePropertiesA: IMAGE, imagePropertiesB: IMAGE, transforms: TRANSFORMS, onTransformAction: noop,
    overlay: OVERLAY, onOverlayAction: noop, onClose: noop,
  });
}

it.each([
  ['overlay', CompareOverlayView],
  ['curtain', CompareCurtainView],
])('fits the %s view to page A whichever page loads last', async (_name, View) => {
  for (const order of [[1, 0], [0, 1]]) {
    const container = await mount(createElement(ViewWithZoom, { View }));
    for (const pageIndex of order) await finishLoading(pageIndex);

    const widths = [...container.querySelectorAll('.document-render-container')].map((stage) => stage.style.width);
    expect(widths, `load order ${order}`).toEqual([`${VIEWPORT}px`, `${VIEWPORT * 2}px`]);
  }
});

it('keeps a free zoom when a turned page is mounted, and still fits it in a fit mode', async () => {
  const mountTurnedPage = async (zoomMode) => {
    const setZoom = vi.fn();
    drawImage.mockClear();
    await mount(createElement(DocumentRender, {
      pageNumber: 1, allPages: PAGES, zoom: 1.5, setZoom, zoomMode, onRender: noop, pageTransform: IDENTITY,
      imageProperties: { ...IMAGE, rotation: 90 }, isCanvasEnabled: true,
    }));
    await finishLoading(0);
    // The page is on the canvas, so there is a surface that could be fitted.
    expect(drawImage).toHaveBeenCalled();
    return setZoom;
  };

  expect(await mountTurnedPage('CUSTOM')).not.toHaveBeenCalled();
  expect(await mountTurnedPage('FIT_PAGE')).toHaveBeenCalled();
});
