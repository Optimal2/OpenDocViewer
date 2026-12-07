// @vitest-environment jsdom
// File: src/components/__tests__/compareZoomOverlay.test.jsx
/**
 * The pane's zone (CompareZoomOverlay): the ring it opens from (the pane marker ring it is given,
 * or one of its own), the rotation and move controls with the actions they dispatch, the drag of
 * the move control, and the rule that the global viewer shortcuts leave the move control alone.
 * How the zone unfolds and where it sits is measured in a real browser
 * (tests/ui/pane-zone.spec.mjs, tests/ui/compare-zoom-overlay.spec.mjs).
 */

import { describe, it, expect, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import CompareZoomOverlay from '../DocumentViewer/CompareZoomOverlay.jsx';
import { shouldIgnoreViewerShortcut } from '../DocumentViewer/hooks/useViewerEffects.js';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en' },
  }),
}));

const IDENTITY = { scale: 1, dx: 0, dy: 0, rotation: 0 };

async function renderZone(props = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const onAction = vi.fn();
  const allProps = {
    value: 1, onInc: vi.fn(), onDec: vi.fn(), transform: IDENTITY, onAction, ...props,
  };
  await act(() => root.render(createElement(CompareZoomOverlay, allProps)));
  const cleanup = async () => {
    await act(() => root.unmount());
    container.remove();
  };
  const control = (name) => /** @type {HTMLElement} */ (container.querySelector(`[data-odv-zone-control="${name}"]`));
  return { container, onAction, control, cleanup };
}

/** @param {Element} element @param {string} type @param {Object} init */
async function pointer(element, type, init) {
  await act(() => {
    element.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...init }));
  });
}

describe('CompareZoomOverlay', () => {
  it('has a ring of its own when it is given no pane marker ring', async () => {
    const { container, cleanup } = await renderZone({ adjusted: true });
    const zone = container.querySelector('.compare-zoom-zone');
    expect(zone.classList.contains('is-standalone')).toBe(true);
    const head = /** @type {HTMLElement} */ (container.querySelector('.odv-pane-tools-head'));
    expect(head.getAttribute('aria-label')).toBe('Adjust the page: zoom, rotation, position and image');
    expect(head.getAttribute('aria-expanded')).toBe('false');
    expect(head.classList.contains('is-adjusted')).toBe(true);
    // It is the zone's first control, the one focus returns to.
    expect(zone.querySelector('button')).toBe(head);

    // A press on the focused ring opens the zone.
    await act(() => { head.focus(); head.click(); });
    expect(head.getAttribute('aria-expanded')).toBe('true');
    expect(zone.classList.contains('is-expanded')).toBe(true);
    await cleanup();
  });

  it('folds on its delay after the pointer has left, and a press elsewhere does not start the delay over', async () => {
    vi.useFakeTimers();
    try {
      const { container, cleanup } = await renderZone();
      const zone = container.querySelector('.compare-zoom-zone');
      const outside = document.createElement('button');
      document.body.appendChild(outside);
      // React makes pointerenter and pointerleave from pointerover and pointerout.
      await pointer(zone, 'pointerover', { relatedTarget: outside });
      expect(zone.classList.contains('is-expanded')).toBe(true);
      await pointer(zone, 'pointerout', { relatedTarget: outside });
      // Presses elsewhere, closer together than the delay, while the zone is folding.
      for (let press = 0; press < 3; press += 1) {
        await act(() => { vi.advanceTimersByTime(100); });
        await pointer(outside, 'pointerdown', {});
      }
      expect(zone.classList.contains('is-expanded')).toBe(false);
      outside.remove();
      await cleanup();
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens from the pane marker ring it is given, without a ring of its own', async () => {
    const marker = createElement('button', { type: 'button', className: 'odv-pane-selector', 'data-marker': 'yes' });
    const { container, cleanup } = await renderZone({ pane: 'compare', marker });
    const zone = container.querySelector('.compare-zoom-zone');
    expect(zone.classList.contains('is-compare')).toBe(true);
    expect(zone.classList.contains('is-standalone')).toBe(false);
    expect(container.querySelector('.odv-pane-tools-head')).toBeNull();
    expect(zone.querySelector('button').getAttribute('data-marker')).toBe('yes');
    await cleanup();
  });

  it('holds zoom, rotation, move and the extra control, in that order', async () => {
    const extra = createElement('button', { type: 'button', 'data-extra': 'yes' });
    const { container, cleanup } = await renderZone({ extra });
    const labels = Array.from(container.querySelectorAll('.compare-zoom-overlay button, .compare-zoom-overlay .factor'))
      .map((node) => node.getAttribute('aria-label') || (node.getAttribute('data-extra') ? 'extra' : ''));
    expect(labels).toEqual([
      'Increase pane zoom', 'Pane zoom factor ×1.0', 'Decrease pane zoom',
      'Rotate left 90°', 'Rotate right 90°',
      'Move the page: drag from here, or use the arrow keys (Shift: 10 px)',
      'extra',
    ]);
    await cleanup();
  });

  it('has only the zoom controls without a dispatcher', async () => {
    const { container, control, cleanup } = await renderZone({ onAction: undefined });
    expect(control('rotate-left')).toBeNull();
    expect(control('move')).toBeNull();
    expect(container.querySelectorAll('.compare-zoom-overlay button')).toHaveLength(2);
    await cleanup();
  });

  it('rotates the page of its own pane by a quarter turn', async () => {
    const { onAction, control, cleanup } = await renderZone({ pane: 'compare' });
    await act(() => control('rotate-left').click());
    expect(onAction).toHaveBeenLastCalledWith({ type: 'rotate', target: 'compare', delta: -90 });
    await act(() => control('rotate-right').click());
    expect(onAction).toHaveBeenLastCalledWith({ type: 'rotate', target: 'compare', delta: 90 });
    await cleanup();
  });

  it('moves the page with the arrow keys on the move control, which the viewer shortcuts leave alone', async () => {
    const { onAction, control, cleanup } = await renderZone();
    const move = control('move');
    expect(move.getAttribute('data-odv-shortcuts')).toBe('off');
    expect(shouldIgnoreViewerShortcut({ target: move, key: 'ArrowLeft' })).toBe(true);

    let event;
    await act(() => {
      event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
      move.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(onAction).toHaveBeenLastCalledWith({ type: 'nudge', target: 'primary', field: 'dx', delta: 1 });
    await act(() => move.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true, cancelable: true })));
    expect(onAction).toHaveBeenLastCalledWith({ type: 'nudge', target: 'primary', field: 'dy', delta: -10 });

    // Another key is left to the page.
    const calls = onAction.mock.calls.length;
    await act(() => {
      event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      move.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(false);
    expect(onAction.mock.calls.length).toBe(calls);
    await cleanup();
  });

  it('dragged, the move control sets the offset from where the page was, in the page\'s own pixels', async () => {
    const { container, onAction, control, cleanup } = await renderZone({ transform: { scale: 2, dx: 5, dy: -4, rotation: 0 } });
    const move = control('move');
    const zone = container.querySelector('.compare-zoom-zone');

    // A press that does not move is no drag.
    await pointer(move, 'pointerdown', { clientX: 10, clientY: 10 });
    expect(move.classList.contains('is-moving')).toBe(true);
    expect(zone.classList.contains('is-expanded')).toBe(true);
    await pointer(move, 'pointermove', { clientX: 11, clientY: 11 });
    await pointer(move, 'pointerup', { clientX: 11, clientY: 11 });
    expect(onAction).not.toHaveBeenCalled();
    expect(move.classList.contains('is-moving')).toBe(false);

    // 30 px right and 20 px down on the screen is 15 and 10 at scale 2.
    await pointer(move, 'pointerdown', { clientX: 10, clientY: 10 });
    await pointer(move, 'pointermove', { clientX: 40, clientY: 30 });
    await pointer(move, 'pointerup', { clientX: 40, clientY: 30 });
    expect(onAction).toHaveBeenLastCalledWith({ type: 'set', target: 'primary', transform: { dx: 20, dy: 6 } });

    // A capture lost without a release ends the move just the same.
    await pointer(move, 'pointerdown', { clientX: 10, clientY: 10 });
    expect(move.classList.contains('is-moving')).toBe(true);
    await pointer(move, 'lostpointercapture', { clientX: 10, clientY: 10 });
    expect(move.classList.contains('is-moving')).toBe(false);
    await cleanup();
  });
});
