// @vitest-environment jsdom
// File: src/components/__tests__/documentRenderRasterAway.test.jsx
/**
 * A page in the free zoom keeps its size on screen when its raster is replaced by one of another
 * resolution while the page is not shown in the ordinary viewer's pane.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('react-i18next', () => {
  const t = (key, options) => options?.defaultValue || key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});

import DocumentRender from '../DocumentRender.jsx';
import ViewerContext from '../../contexts/viewerContext.js';

const IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };
const PAGE_TRANSFORM = { scale: 1, dx: 0, dy: 0, rotation: 0 };
const noop = () => {};

let container;
let root;
let pages;
let requests;
let context;
let shown;

const makePage = (sourceKey, width) => ({
  sourceKey,
  pageIndex: 0,
  status: 1,
  fullSizeStatus: 1,
  fullSizeUrl: `blob:https://viewer.example/${sourceKey}-${width}`,
  realWidth: width,
  realHeight: width,
});

/** One page, in the ordinary pane or as a layer of the overlay view; both share the zoom. */
function Viewer({ pageNumber, allPages, zoomMode, layer }) {
  const [zoom, setZoom] = useState(1);
  return createElement(DocumentRender, {
    key: layer ? 'layer' : 'pane',
    pageNumber, allPages, zoom, setZoom, zoomMode, imageProperties: IMAGE, isCanvasEnabled: false,
    ...(layer ? {} : { pageTransform: PAGE_TRANSFORM }),
  });
}

const render = (changes = {}) => {
  shown = { ...shown, ...changes };
  return act(async () => {
    root.render(createElement(ViewerContext.Provider, { value: context }, createElement(Viewer, { ...shown, allPages: pages })));
  });
};
const stageWidth = () => container.querySelector('.document-render-container').style.width;

/** jsdom loads no images: answer the request, give the waiting image its size and send its load event. */
const finishLoading = async () => {
  await act(async () => { requests.splice(0).forEach((answer) => answer()); });
  await act(async () => {
    const image = container.querySelector('img[aria-hidden="true"]');
    const { realWidth } = pages[shown.pageNumber - 1];
    Object.defineProperty(image, 'naturalWidth', { value: realWidth });
    Object.defineProperty(image, 'naturalHeight', { value: realWidth });
    image.dispatchEvent(new Event('load'));
  });
};
const show = async (changes) => {
  await render(changes);
  await finishLoading();
};

/** Page 1 gets a raster of twice the width, as after a resolution boost. */
const replaceFirstPageRaster = () => {
  pages = [makePage('a', 200), pages[1]];
  return render();
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  pages = [makePage('a', 100), makePage('b', 100)];
  shown = { pageNumber: 1, zoomMode: 'CUSTOM', layer: false };
  requests = [];
  context = {
    ensurePageAsset: (index) => new Promise((resolve) => { requests.push(() => resolve(pages[index].fullSizeUrl)); }),
    touchPageAsset: noop,
    pinPageAsset: noop,
    unpinPageAsset: noop,
    documentLoadingConfig: { render: { loadingOverlayDelayMs: 60000, lookAheadPageCount: 0, lookBehindPageCount: 0 } },
  };
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  vi.unstubAllGlobals();
});

it('keeps the size of a page whose raster was replaced while another page was shown', async () => {
  await show();
  expect(stageWidth()).toBe('100px');
  await show({ pageNumber: 2 });
  await replaceFirstPageRaster();
  await show({ pageNumber: 1 });

  expect(stageWidth()).toBe('100px');
});

it('keeps the size also when the free zoom began while the page was already shown', async () => {
  await show({ zoomMode: 'ACTUAL_SIZE' });
  await render({ zoomMode: 'CUSTOM' });
  expect(stageWidth()).toBe('100px');
  await show({ pageNumber: 2 });
  await replaceFirstPageRaster();
  await show({ pageNumber: 1 });

  expect(stageWidth()).toBe('100px');
});

it('keeps the size when the free zoom begins between the new raster and its image load', async () => {
  await show({ zoomMode: 'ACTUAL_SIZE' });
  await replaceFirstPageRaster();
  await render({ zoomMode: 'CUSTOM' });
  await finishLoading();

  expect(stageWidth()).toBe('100px');
});

it('does not correct a raster twice when it was replaced in the overlay view', async () => {
  await show();
  await show({ layer: true });
  await replaceFirstPageRaster();
  await finishLoading();
  // The overlay view scales the shared zoom down.
  expect(stageWidth()).toBe('100px');
  await show({ layer: false });

  expect(stageWidth()).toBe('100px');
});
