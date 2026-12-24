// @vitest-environment jsdom
// File: src/components/__tests__/documentRenderBoostSize.test.jsx
/**
 * Two DocumentRender panes with one shared free zoom: a page that gets a raster of another
 * resolution keeps its size on screen, and so does the page in the other pane.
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

/** Both panes get the same zoom, setter and mode, as in the viewer. */
function Panes({ pageNumbers, allPages, zoomMode }) {
  const [zoom, setZoom] = useState(1);
  return pageNumbers.map((pageNumber, pane) => createElement(DocumentRender, {
    key: pane, pageNumber, allPages, zoom, setZoom, zoomMode, pageTransform: PAGE_TRANSFORM, imageProperties: IMAGE, isCanvasEnabled: false,
  }));
}

const render = (pageNumbers, zoomMode = 'CUSTOM') => {
  shown = pageNumbers;
  return act(async () => {
    root.render(createElement(ViewerContext.Provider, { value: context }, createElement(Panes, { pageNumbers, allPages: pages, zoomMode })));
  });
};
const answerRequests = () => act(async () => { requests.splice(0).forEach((answer) => answer()); });
const panes = () => [...container.querySelectorAll('.document-render-viewport')];
const stageWidths = () => panes().map((pane) => pane.querySelector('.document-render-container').style.width);

/** jsdom loads no images: give the pane's waiting image its size and send the load event. */
const finishLoading = (pane) => act(async () => {
  const image = panes()[pane].querySelector('img[aria-hidden="true"]');
  const { realWidth } = pages[shown[pane] - 1];
  Object.defineProperty(image, 'naturalWidth', { value: realWidth });
  Object.defineProperty(image, 'naturalHeight', { value: realWidth });
  image.dispatchEvent(new Event('load'));
});

const openPanes = async (pageNumbers) => {
  await render(pageNumbers);
  await answerRequests();
  await finishLoading(0);
  await finishLoading(1);
  expect(stageWidths()).toEqual(['100px', '100px']);
};

/** Page 1 gets a raster of another width, as after a resolution boost. */
const replaceFirstPageRaster = async (width) => {
  pages = [makePage('a', width), pages[1]];
  await render(shown);
  await answerRequests();
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  pages = [makePage('a', 100), makePage('b', 100)];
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

it('keeps the size of both pages when the left page gets a larger raster', async () => {
  await openPanes([1, 2]);
  await replaceFirstPageRaster(200);
  await finishLoading(0);

  expect(stageWidths()).toEqual(['100px', '100px']);
});

it('keeps the size when both panes show the page and load its larger raster one after the other', async () => {
  await openPanes([1, 1]);
  await replaceFirstPageRaster(200);
  await finishLoading(0);
  await finishLoading(1);

  expect(stageWidths()).toEqual(['100px', '100px']);
});

it('keeps the size when the page goes back to its first raster width', async () => {
  await openPanes([1, 2]);
  await replaceFirstPageRaster(200);
  await finishLoading(0);
  expect(stageWidths()).toEqual(['100px', '100px']);
  await replaceFirstPageRaster(100);
  await finishLoading(0);

  expect(stageWidths()).toEqual(['100px', '100px']);
});

it('counts the pixels of the larger raster again after actual size was chosen', async () => {
  await openPanes([1, 2]);
  await replaceFirstPageRaster(200);
  await finishLoading(0);

  await render(shown, 'ACTUAL_SIZE');
  expect(stageWidths()).toEqual(['200px', '100px']);
  await render(shown, 'CUSTOM');
  expect(stageWidths()).toEqual(['200px', '100px']);
});
