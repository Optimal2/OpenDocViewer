// @vitest-environment jsdom
// File: src/components/__tests__/useDocumentViewerSelectionSteps.test.jsx
/**
 * A saved page selection with an order of its own (DocumentViewer/useDocumentViewer.js): next,
 * previous, first, last and the page field follow the positions in the selection, and hiding a page
 * takes that page out of it.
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

describe('useDocumentViewer: a saved selection with its own order', () => {
  it('steps through the positions of the selection', async () => {
    await mountWithSelection(4, [3, 1, 4]);
    // Page 1 is shown from the start: the second position of the selection.
    expect([viewer.pageNumber, viewer.renderPageNumber]).toEqual([2, 1]);

    const steps = [
      ['next', () => viewer.goToNextPage(), 4],
      ['first', () => viewer.goToFirstPage(), 3],
      ['last', () => viewer.goToLastPage(), 4],
      ['previous', () => viewer.goToPreviousPage(), 1],
      ['page field', () => viewer.setVisiblePageNumber(1), 3],
    ];
    const opened = [];
    for (const [name, step] of steps) {
      await act(() => { step(); });
      opened.push([name, viewer.renderPageNumber]);
    }
    expect(opened).toEqual(steps.map(([name, , page]) => [name, page]));
  });

  it('hides the chosen page and keeps the others in their order', async () => {
    await mountWithSelection(4, [4, 2, 3]);
    let hidden;
    // The third original page.
    await act(() => { hidden = viewer.hidePageFromSelection(2); });
    expect(hidden).toBe(true);
    expect(viewer.visibleOriginalPageNumbers).toEqual([4, 2]);
    expect(viewer.customPrintSelectionSequence).toEqual([4, 2]);
  });
});
