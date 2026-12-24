// @vitest-environment jsdom
// File: src/components/__tests__/documentRenderPrintSignal.test.jsx
/** DocumentRender's print handle passes the caller's signal on to the page collection. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, createRef } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('react-i18next', () => {
  const t = (key, options) => options?.defaultValue || key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});

import DocumentRender from '../DocumentRender.jsx';
import ViewerContext from '../../contexts/viewerContext.js';

const PAGES = [{ sourceKey: 'a', status: 0, fullSizeStatus: 0, fullSizeUrl: '', realWidth: 100, realHeight: 140 }];
const IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };
const noop = () => {};

let root;
let handle;
let getPrintablePageUrls;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  getPrintablePageUrls = vi.fn(async () => []);
  handle = createRef();
  root = createRoot(document.createElement('div'));
  const context = {
    ensurePageAsset: () => new Promise(() => {}),
    touchPageAsset: noop,
    pinPageAsset: noop,
    unpinPageAsset: noop,
    getPrintablePageUrls,
    documentLoadingConfig: { render: { loadingOverlayDelayMs: 60000, lookAheadPageCount: 0, lookBehindPageCount: 0 } },
  };
  await act(async () => {
    root.render(createElement(ViewerContext.Provider, { value: context }, createElement(DocumentRender, {
      ref: handle, pageNumber: 1, allPages: PAGES, zoom: 1, setZoom: noop, zoomMode: 'ACTUAL_SIZE', imageProperties: IMAGE, isCanvasEnabled: false,
    })));
  });
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  vi.unstubAllGlobals();
});

it('gives the page collection the signal that stops it', async () => {
  const { signal } = new AbortController();
  await handle.current.getAllPrintableDataUrls([0], { signal });
  expect(getPrintablePageUrls.mock.calls[0][0]).toEqual([0]);
  expect(getPrintablePageUrls.mock.calls[0][1]?.signal).toBe(signal);
});

it('gives the page collection the signal through the older method name as well', async () => {
  const { signal } = new AbortController();
  await handle.current.exportAllPagesAsDataUrls([0], { signal, includePageEdits: false });
  expect(getPrintablePageUrls.mock.calls[0][0]).toEqual([0]);
  expect(getPrintablePageUrls.mock.calls[0][1]?.signal).toBe(signal);
});
