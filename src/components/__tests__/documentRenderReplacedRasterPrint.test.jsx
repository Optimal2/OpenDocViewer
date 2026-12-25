// @vitest-environment jsdom
// File: src/components/__tests__/documentRenderReplacedRasterPrint.test.jsx
/**
 * DocumentRender while the shown page gets a raster of another resolution: the old image stays on
 * screen until the new one has loaded. When the old address is already released, the printable
 * surface is a copy of the decoded image, because the address cannot be read again.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, createRef } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('react-i18next', () => {
  const t = (key, options) => options?.defaultValue || key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});

import DocumentRender from '../DocumentRender.jsx';
import ViewerContext from '../../contexts/viewerContext.js';
import { createTrackedObjectUrl, revokeAllTrackedObjectUrls, revokeTrackedObjectUrl } from '../../utils/objectUrlRegistry.js';

const IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;
const noop = () => {};

let container;
let root;
let handle;
let page;
let context;
let drawImage;

/** Show the page with this raster address; the image itself has not loaded yet. */
const showRaster = (fullSizeUrl) => {
  page = { sourceKey: 'a', pageIndex: 0, status: 1, fullSizeStatus: 1, fullSizeUrl, realWidth: 100, realHeight: 140 };
  return act(async () => {
    root.render(createElement(ViewerContext.Provider, { value: context }, createElement(DocumentRender, {
      ref: handle, pageNumber: 1, allPages: [page], zoom: 1, setZoom: noop, zoomMode: 'ACTUAL_SIZE', imageProperties: IMAGE, isCanvasEnabled: false,
    })));
  });
};
const visibleImage = () => container.querySelector('img[data-page-number]');

/** jsdom loads no images: an image counts as decoded once it is given its state and size. */
const setDecoded = (image) => {
  Object.defineProperty(image, 'complete', { configurable: true, value: true });
  Object.defineProperty(image, 'naturalWidth', { configurable: true, value: 100 });
  Object.defineProperty(image, 'naturalHeight', { configurable: true, value: 140 });
};
const finishLoading = async () => {
  await act(async () => {
    const waiting = container.querySelector('img[aria-hidden="true"]');
    setDecoded(waiting);
    waiting.dispatchEvent(new Event('load'));
  });
  setDecoded(visibleImage());
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let count = 0;
  URL.createObjectURL = () => `blob:https://viewer.example/raster-${count += 1}`;
  URL.revokeObjectURL = noop;
  drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({
    drawImage, fillRect: noop, save: noop, restore: noop, setTransform: noop, translate: noop, scale: noop, rotate: noop,
  }));
  context = {
    ensurePageAsset: async () => page.fullSizeUrl,
    touchPageAsset: noop,
    pinPageAsset: noop,
    unpinPageAsset: noop,
    documentLoadingConfig: { render: { loadingOverlayDelayMs: 60000, lookAheadPageCount: 0, lookBehindPageCount: 0 } },
  };
  handle = createRef();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  revokeAllTrackedObjectUrls();
  URL.createObjectURL = originalCreateObjectURL;
  URL.revokeObjectURL = originalRevokeObjectURL;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('gives a copy of the shown image when its address is released before the new raster has loaded', async () => {
  const first = createTrackedObjectUrl(new Blob(['first']));
  await showRaster(first);
  await finishLoading();
  const shown = visibleImage();
  expect(handle.current.getPrintableSurface()).toBe(shown);

  const second = createTrackedObjectUrl(new Blob(['second']));
  revokeTrackedObjectUrl(first);
  await showRaster(second);
  expect(visibleImage()).toBe(shown);

  const surface = handle.current.getPrintableSurface();
  expect(surface.tagName).toBe('CANVAS');
  expect([surface.width, surface.height]).toEqual([100, 140]);
  expect(drawImage).toHaveBeenCalledTimes(1);
  expect(drawImage.mock.calls[0][0]).toBe(shown);

  await finishLoading();
  expect(visibleImage().getAttribute('src')).toBe(second);
  expect(handle.current.getPrintableSurface()).toBe(visibleImage());
});

it('gives the shown image itself while its address is still kept', async () => {
  const first = createTrackedObjectUrl(new Blob(['first']));
  await showRaster(first);
  await finishLoading();
  const shown = visibleImage();

  await showRaster(createTrackedObjectUrl(new Blob(['second'])));

  expect(visibleImage()).toBe(shown);
  expect(handle.current.getPrintableSurface()).toBe(shown);
  expect(drawImage).not.toHaveBeenCalled();
});
