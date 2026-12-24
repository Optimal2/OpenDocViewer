// @vitest-environment jsdom
// File: src/components/__tests__/documentRenderPageSwitch.test.jsx
/**
 * DocumentRender while the requested page changes: the previous page stays on screen until the new
 * one has loaded, but it is not handed out as the requested page, and an answer for a page that is
 * no longer requested is not shown.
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

const URLS = ['blob:https://viewer.example/page-1', 'blob:https://viewer.example/page-2'];
const PAGES = ['a', 'b'].map((sourceKey) => ({ sourceKey, status: 0, fullSizeStatus: 0, fullSizeUrl: '', realWidth: 100, realHeight: 140 }));
const IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };
const noop = () => {};

let container;
let root;
let handle;
let answers;
let context;

/** Request a page from the component; its image arrives when `answer` is called. */
const showPage = (pageNumber) => act(async () => {
  root.render(createElement(ViewerContext.Provider, { value: context }, createElement(DocumentRender, {
    ref: handle, pageNumber, allPages: PAGES, zoom: 1, setZoom: noop, zoomMode: 'ACTUAL_SIZE', imageProperties: IMAGE, isCanvasEnabled: false,
  })));
});
const answer = (pageNumber) => act(async () => { answers.get(pageNumber - 1)(URLS[pageNumber - 1]); });
const preloadedImage = () => container.querySelector('img[aria-hidden="true"]');
const visiblePageNumber = () => container.querySelector('img[data-page-number]')?.getAttribute('data-page-number');
/** jsdom loads no images, so the load event is sent by hand. */
const finishLoading = () => act(async () => { preloadedImage().dispatchEvent(new Event('load')); });

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  answers = new Map();
  context = {
    ensurePageAsset: (index) => new Promise((resolve) => { answers.set(index, resolve); }),
    touchPageAsset: noop,
    pinPageAsset: noop,
    unpinPageAsset: noop,
    // Longer than the test: the previous page stays visible during the switch.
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
  vi.unstubAllGlobals();
});

it('gives no printable surface while the previous page is still on screen', async () => {
  await showPage(1);
  await answer(1);
  await finishLoading();
  expect(handle.current.getPrintableSurface().getAttribute('data-page-number')).toBe('1');

  await showPage(2);
  expect(visiblePageNumber()).toBe('1');
  expect(handle.current.getPrintableSurface()).toBeNull();

  await answer(2);
  await finishLoading();
  expect(handle.current.getPrintableSurface().getAttribute('data-page-number')).toBe('2');
});

it('does not show a page whose image arrives after another page was requested', async () => {
  await showPage(1);
  await showPage(2);
  await answer(2);
  await finishLoading();
  expect(visiblePageNumber()).toBe('2');

  await answer(1);

  expect(preloadedImage()).toBeNull();
  expect(visiblePageNumber()).toBe('2');
});
