// @vitest-environment jsdom
// File: src/components/__tests__/imagePanelPageWiring.test.jsx
/**
 * The image panel as the viewer opens it (DocumentViewerRender.jsx): a number being typed is
 * dropped when the panel's own pane shows another page, so it never reaches the new page.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import DocumentViewerRender from '../DocumentViewer/DocumentViewerRender.jsx';
import ViewerContext from '../../contexts/viewerContext.js';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en' },
  }),
}));
vi.mock('../DocumentRender.jsx', () => ({ default: () => null }));
vi.mock('../KeyTips.jsx', () => ({ default: () => null }));
// The zone's own controls are not part of this: only the image button it holds.
vi.mock('../DocumentViewer/CompareZoomOverlay.jsx', () => ({ default: ({ extra }) => extra }));

const NEUTRAL_IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };
const PAGES = [{}, {}, {}];
const VIEWER = {};

let root;
let container;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it.each([
  ['primary', { isComparing: false, pageNumber: 1, comparePageNumber: null }, { pageNumber: 2 }],
  ['compare', { isComparing: true, pageNumber: 1, comparePageNumber: 2 }, { comparePageNumber: 3 }],
])('drops a number typed for the page the %s pane no longer shows', async (pane, shown, change) => {
  const onContrastChange = vi.fn();
  const props = {
    zoom: 1,
    setZoom: () => {},
    primaryImageProperties: NEUTRAL_IMAGE,
    compareImageProperties: NEUTRAL_IMAGE,
    documentRenderRef: { current: null },
    compareRef: { current: null },
    primaryVisiblePageNumber: 1,
    compareVisiblePageNumber: 2,
    totalVisiblePages: PAGES.length,
    allPages: PAGES,
    compareImageHandlers: {
      onBrightnessChange: vi.fn(),
      onContrastChange,
      onGrayscaleChange: vi.fn(),
      onInvertChange: vi.fn(),
      onResetImage: vi.fn(),
      onResetPane: vi.fn(),
    },
    ...shown,
  };
  const draw = (next = {}) => act(() => root.render(createElement(
    ViewerContext.Provider, { value: VIEWER }, createElement(DocumentViewerRender, { ...props, ...next }),
  )));
  const field = () => /** @type {HTMLInputElement} */ (
    container.querySelector('[data-odv-image-row="contrast"] input[type="text"]')
  );

  await draw();
  await act(() => { container.querySelector(`[data-odv-image-button="${pane}"]`).click(); });
  await act(() => { field().focus(); });
  await act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field(), '160');
    field().dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(field().value).toBe('160');

  await draw(change);
  expect(field().value).toBe('100');
  expect(onContrastChange).not.toHaveBeenCalled();
});
