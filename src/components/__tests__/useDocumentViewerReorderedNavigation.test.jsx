// @vitest-environment jsdom
// File: src/components/__tests__/useDocumentViewerReorderedNavigation.test.jsx
/**
 * Navigation by original page number (DocumentViewer/useDocumentViewer.js) while a saved page
 * selection has an order of its own: a page that is in the selection is opened itself, in either
 * pane, and a page that is not gives the nearest one, whatever the order.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import ViewerContext from '../../contexts/viewerContext.js';
import { useDocumentViewer } from '../DocumentViewer/useDocumentViewer.js';

let mounted = null;
/** @type {any} */
let viewer = null;

function Probe() {
  viewer = useDocumentViewer();
  return null;
}

/**
 * @param {number} pageCount
 * @param {Array<number>} sequence Saved selection, 1-based page numbers.
 */
async function mountWithSelection(pageCount, sequence) {
  const context = {
    allPages: Array.from({ length: pageCount }, (_value, index) => ({ documentId: 'A', sourceKey: `page-${index + 1}` })),
    pageLoadState: { allPagesReady: true },
    bundle: null,
  };
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  await act(() => root.render(createElement(ViewerContext.Provider, { value: context }, createElement(Probe))));
  await act(() => { viewer.savePrintSelectionWorkspace(sequence); });
  expect(viewer.visibleOriginalPageNumbers).toEqual(sequence);
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});
afterEach(async () => {
  if (mounted) {
    await act(() => mounted.root.unmount());
    mounted.container.remove();
    mounted = null;
  }
  viewer = null;
  vi.unstubAllGlobals();
});

describe('useDocumentViewer: navigation in a reordered selection', () => {
  it('opens the requested page in the primary pane', async () => {
    await mountWithSelection(3, [3, 1, 2]);
    for (const page of [2, 1, 3]) {
      await act(() => { viewer.setPageNumber(page); });
      expect(viewer.renderPageNumber).toBe(page);
    }
  });

  it('opens the requested page in the compare pane', async () => {
    await mountWithSelection(3, [3, 1, 2]);
    await act(() => { viewer.selectForCompare(2); });
    expect(viewer.renderComparePageNumber).toBe(2);
  });

  it('opens the next page in original order when the requested one is not in the selection', async () => {
    await mountWithSelection(5, [5, 1, 3]);
    await act(() => { viewer.setPageNumber(2); });
    expect(viewer.renderPageNumber).toBe(3);
  });
});
