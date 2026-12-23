// @vitest-environment jsdom
// File: src/components/__tests__/printSelectionPageOrder.test.jsx
/**
 * The page selection workspace keeps the order and the set of pages the user has made:
 *
 * - adding a page puts it among the others without sorting them again;
 * - an order that mixes documents is never edited in Documents mode, neither when the workspace
 *   opens with it nor when undo brings it back;
 * - switching to Documents mode resets the order of the selected pages, not which pages they are.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import PrintSelectionWorkspace from '../PrintSelectionWorkspace.jsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en' },
  }),
}));

let mounted = null;

/**
 * @param {Array<number>} documentPageCounts Page count per document.
 * @returns {{ allPages:Array<Object>, bundle:Object }}
 */
function createSession(documentPageCounts) {
  const documents = documentPageCounts.map((_count, index) => ({ documentId: `document-${index + 1}` }));
  const allPages = documentPageCounts.flatMap((count, documentIndex) => (
    Array.from({ length: count }, (_value, pageIndex) => ({
      documentId: documents[documentIndex].documentId,
      documentNumber: documentIndex + 1,
      totalDocuments: documents.length,
      documentPageNumber: pageIndex + 1,
      documentPageCount: count,
      thumbnailStatus: 1,
    }))
  ));
  return { allPages, bundle: { documents } };
}

/**
 * @param {Array<number>} documentPageCounts
 * @param {Array<number>} initialSequence 1-based page numbers.
 */
async function openWorkspace(documentPageCounts, initialSequence) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  const latest = { toolbar: /** @type {any} */ (null) };
  const onSave = vi.fn();
  const onToolbarStateChange = (state) => { latest.toolbar = state; };
  await act(() => root.render(createElement(PrintSelectionWorkspace, {
    ...createSession(documentPageCounts),
    initialSequence,
    onToolbarStateChange,
    onSave,
    onCancel: () => {},
  })));
  return {
    get toolbar() { return latest.toolbar; },
    /** Double-click a page under "Available pages", which adds it. */
    addPage: (pageNumber) => act(() => {
      container
        .querySelector(`.print-selection-panel-left .print-selection-tile[data-selection-page="${pageNumber - 1}"]`)
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
    }),
    setMode: (mode) => act(() => { latest.toolbar.onWorkspaceModeChange(mode); }),
    undo: () => act(() => { latest.toolbar.onUndoDraftChange(); }),
    /** @returns {Promise<Array<number>>} The saved 1-based page numbers. */
    save: async () => {
      await act(() => { latest.toolbar.onSaveDraftChange(); });
      return onSave.mock.lastCall[0];
    },
  };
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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('print selection workspace: page order', () => {
  it('keeps the page order within a document when a page is added in Documents mode', async () => {
    const workspace = await openWorkspace([4, 1], [3, 1, 2, 5]);
    expect(workspace.toolbar.workspaceMode).toBe('documents');
    await workspace.addPage(4);
    const saved = await workspace.save();
    expect(saved).toHaveLength(5);
    expect(saved).toContain(4);
    expect(saved.filter((page) => page !== 4)).toEqual([3, 1, 2, 5]);
  });

  it('opens an order that mixes documents in Pages mode', async () => {
    const workspace = await openWorkspace([3, 2], [1, 4, 2]);
    expect(workspace.toolbar.documentModeAvailable).toBe(true);
    expect(workspace.toolbar.workspaceMode).toBe('pages');
  });

  it('keeps an order that mixes documents when a page is added after reopening', async () => {
    const workspace = await openWorkspace([3, 2], [1, 4, 2]);
    await workspace.addPage(3);
    const saved = await workspace.save();
    expect(saved).toHaveLength(4);
    expect(saved.filter((page) => page !== 3)).toEqual([1, 4, 2]);
  });

  it('keeps removed pages out when the switch to Documents mode resets the order', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const workspace = await openWorkspace([3, 2], [1, 4, 2]);
    await workspace.setMode('pages');
    await workspace.setMode('documents');
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(workspace.toolbar.workspaceMode).toBe('documents');
    expect(await workspace.save()).toEqual([1, 2, 4]);
  });

  it('returns to Pages mode when undo restores an order that mixes documents', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const workspace = await openWorkspace([3, 2], [1, 4, 2]);
    await workspace.setMode('pages');
    await workspace.setMode('documents');
    await workspace.undo();
    expect(workspace.toolbar.workspaceMode).toBe('pages');
  });
});
