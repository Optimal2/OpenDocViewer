// @vitest-environment jsdom
// File: src/components/__tests__/thumbnailPaneEdge.test.jsx
/**
 * The thumbnail pane's edge (ThumbnailPaneEdge) with the state behind it
 * (hooks/useThumbnailPaneWidth.js): a focusable separator with the width as its value, the keys,
 * the double-click, the button that shows a hidden pane, and the rule that the global viewer
 * shortcuts leave the edge alone. The drag itself is measured in a real browser
 * (tests/ui/thumbnail-pane-edge.spec.mjs).
 */

import { describe, it, expect, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import ThumbnailPaneEdge from '../DocumentViewer/ThumbnailPaneEdge.jsx';
import { useThumbnailPaneWidth } from '../DocumentViewer/hooks/useThumbnailPaneWidth.js';
import { shouldIgnoreViewerShortcut } from '../DocumentViewer/hooks/useViewerEffects.js';
import { THUMBNAIL_PANE_WIDTH } from '../../utils/thumbnailPaneWidth.js';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en' },
  }),
}));

/** The edge wired to the real width state, as DocumentViewer wires it. */
function Harness() {
  const state = useThumbnailPaneWidth();
  return createElement(ThumbnailPaneEdge, {
    width: state.thumbnailWidth,
    maxWidth: state.thumbnailWidthMax,
    onDragStart: state.thumbnailPaneEdge.onDragStart,
    onDrag: state.thumbnailPaneEdge.onDrag,
    onDragEnd: state.thumbnailPaneEdge.onDragEnd,
    onKey: state.thumbnailPaneEdge.onKey,
    onResetWidth: state.thumbnailPaneEdge.onResetWidth,
    onShow: state.thumbnailPaneEdge.onShow,
  });
}

async function renderEdge() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(() => root.render(createElement(Harness)));
  const cleanup = async () => {
    await act(() => root.unmount());
    container.remove();
  };
  const handle = () => /** @type {HTMLElement} */ (container.querySelector('.thumbnail-pane-edge-handle'));
  const width = () => Number(handle().getAttribute('aria-valuenow'));
  return { container, handle, width, cleanup };
}

async function press(element, key, init = {}) {
  let event;
  await act(() => {
    event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    element.dispatchEvent(event);
  });
  return event;
}

const { min, max, step, longStep } = THUMBNAIL_PANE_WIDTH;

describe('ThumbnailPaneEdge', () => {
  it('is a focusable vertical separator whose value is the pane width', async () => {
    const { handle, width, container, cleanup } = await renderEdge();
    expect(handle().getAttribute('role')).toBe('separator');
    expect(handle().getAttribute('aria-orientation')).toBe('vertical');
    expect(handle().tabIndex).toBe(0);
    expect(handle().getAttribute('aria-valuemin')).toBe('0');
    expect(handle().getAttribute('aria-valuemax')).toBe(String(max));
    expect(width()).toBe(THUMBNAIL_PANE_WIDTH.default);
    // The drag indicator is there whatever the width; the show button only while hidden.
    expect(handle().querySelector('.material-icons').textContent).toBe('drag_indicator');
    expect(container.querySelector('.thumbnail-pane-edge-show')).toBeNull();
    await cleanup();
  });

  it('steps the width with the arrow keys and goes to the limits with Home and End', async () => {
    const { handle, width, cleanup } = await renderEdge();
    const start = width();
    const handled = await press(handle(), 'ArrowRight');
    expect(handled.defaultPrevented).toBe(true);
    expect(width()).toBe(start + step);
    await press(handle(), 'ArrowRight', { shiftKey: true });
    expect(width()).toBe(start + step + longStep);
    await press(handle(), 'ArrowLeft');
    expect(width()).toBe(start + longStep);
    await press(handle(), 'End');
    expect(width()).toBe(max);
    await press(handle(), 'Home');
    expect(width()).toBe(min);
    // A key that is not the edge's is left to the page, as is a key with Ctrl.
    expect((await press(handle(), 'Tab')).defaultPrevented).toBe(false);
    expect((await press(handle(), 'ArrowRight', { ctrlKey: true })).defaultPrevented).toBe(false);
    expect(width()).toBe(min);
    await cleanup();
  });

  it('hides the pane with Enter and shows it again at the width it had', async () => {
    const { handle, width, container, cleanup } = await renderEdge();
    await press(handle(), 'ArrowRight', { shiftKey: true });
    const shown = width();
    await press(handle(), 'Enter');
    expect(width()).toBe(0);
    expect(container.querySelector('.thumbnail-pane-edge').classList.contains('is-collapsed')).toBe(true);
    await press(handle(), ' ');
    expect(width()).toBe(shown);
    await cleanup();
  });

  it('ArrowLeft at the narrowest width hides the pane, and the show button brings it back', async () => {
    const { handle, width, container, cleanup } = await renderEdge();
    await press(handle(), 'Home');
    await press(handle(), 'ArrowLeft');
    expect(width()).toBe(0);
    const show = container.querySelector('.thumbnail-pane-edge-show');
    expect(show.getAttribute('aria-label')).toBe('Show thumbnails');
    await act(() => show.click());
    expect(width()).toBe(min);
    expect(container.querySelector('.thumbnail-pane-edge-show')).toBeNull();
    await cleanup();
  });

  it('a double-click gives the default width', async () => {
    const { handle, width, cleanup } = await renderEdge();
    await press(handle(), 'End');
    expect(width()).toBe(max);
    await act(() => handle().dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
    expect(width()).toBe(THUMBNAIL_PANE_WIDTH.default);
    await cleanup();
  });

  it('is left alone by the global viewer shortcuts', async () => {
    const { handle, cleanup } = await renderEdge();
    expect(handle().getAttribute('data-odv-shortcuts')).toBe('off');
    expect(shouldIgnoreViewerShortcut({ target: handle(), key: 'ArrowLeft' })).toBe(true);
    await cleanup();
  });
});
