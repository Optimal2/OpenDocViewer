// @vitest-environment jsdom
// File: src/components/__tests__/consumerWrapperBreakpoint.test.jsx
/**
 * Crossing the narrow-window breakpoint and coming back keeps the viewer's state. The viewer is
 * replaced by a small stateful component: page, print selection and compare mode are component
 * state in the real one (useDocumentViewer.js), so they live exactly as long as it stays mounted.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ViewerContext from '../../contexts/viewerContext.js';
import DocumentConsumerWrapper from '../DocumentConsumerWrapper.jsx';

vi.mock('react-i18next', () => {
  const t = (key) => key;
  return { useTranslation: () => ({ t }) };
});
vi.mock('../../logging/systemLogger.js', () => ({ default: { debug() {}, info() {}, warn() {}, error() {} } }));
vi.mock('../DocumentLoader/DocumentLoader.js', () => ({ default: ({ children }) => children }));
vi.mock('../DocumentThumbnailList.jsx', () => ({ default: () => null }));
vi.mock('../DocumentViewer/DocumentViewer.jsx', () => ({
  default: function StatefulViewer() {
    const [page, setPage] = useState(1);
    return createElement('button', { type: 'button', 'data-viewer-page': page, onClick: () => setPage(40) });
  },
}));

let container;
let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const context = { allPages: [{ sourceKey: 'a', allPagesIndex: 0 }] };

async function render(isMobileView) {
  await act(async () => {
    root.render(createElement(ViewerContext.Provider, { value: context },
      createElement(DocumentConsumerWrapper, { isMobileView, initialized: true })));
  });
}

const viewer = () => container.querySelector('[data-viewer-page]');

/** Render, and wait until every lazy part of that layout has loaded. */
async function renderLoaded(isMobileView) {
  await render(isMobileView);
  await vi.waitFor(async () => {
    await act(async () => { await Promise.resolve(); });
    expect(container.querySelector('.loading-container')).toBeNull();
  });
}

it('keeps the viewer state when the window becomes narrow and then wide again', async () => {
  // Both layouts are loaded first: while a lazy part is still loading, React keeps the previous
  // layout mounted but hidden, and the switch below would not be tested.
  await renderLoaded(true);
  await renderLoaded(false);
  expect(viewer()).not.toBeNull();
  await act(async () => { viewer().click(); });
  expect(viewer().getAttribute('data-viewer-page')).toBe('40');

  await renderLoaded(true);
  await renderLoaded(false);
  expect(viewer().getAttribute('data-viewer-page')).toBe('40');
});
