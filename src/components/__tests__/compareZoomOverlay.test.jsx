// @vitest-environment jsdom
// File: src/components/__tests__/compareZoomOverlay.test.jsx
/**
 * The pane's zone (CompareZoomOverlay): the ring it opens from (the pane marker ring it is given,
 * or one of its own), the zoom shown in percent, the rotation controls with their icons and the
 * actions they dispatch, the rule that
 * it holds no move control (the ordinary viewer shows no page offset), and its last two controls:
 * the resolution control, which only a PDF page has, and the reset.
 * How the zone unfolds and where it sits is measured in a real browser
 * (tests/ui/pane-zone.spec.mjs, tests/ui/compare-zoom-overlay.spec.mjs).
 */

import { describe, it, expect, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import CompareZoomOverlay from '../DocumentViewer/CompareZoomOverlay.jsx';

const i18nState = vi.hoisted(() => ({ language: 'en' }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: i18nState.language },
  }),
}));

async function renderZone(props = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const onAction = vi.fn();
  const allProps = {
    value: 1, onInc: vi.fn(), onDec: vi.fn(), onAction, ...props,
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
    expect(head.getAttribute('aria-label')).toBe('Adjust the page: rotation and color');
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

  it('holds zoom, rotation, the extra control, resolution and reset, in that order', async () => {
    const extra = createElement('button', { type: 'button', 'data-extra': 'yes' });
    const { container, cleanup } = await renderZone({
      extra, adjusted: true, resolutionBoost: 'available', onBoostResolution: vi.fn(), onReset: vi.fn(),
    });
    const labels = Array.from(container.querySelectorAll('.compare-zoom-overlay button, .compare-zoom-overlay .factor'))
      .map((node) => node.getAttribute('aria-label') || (node.getAttribute('data-extra') ? 'extra' : ''));
    expect(labels).toEqual([
      'Zoom in', 'Pane zoom 100%', 'Zoom out',
      'Rotate left 90°', 'Rotate right 90°',
      'extra',
      'Increase PDF page resolution',
      'Reset',
    ]);
    await cleanup();
  });

  it('has no zoom when it is given no zoom handlers: one page shown has the toolbar\'s zoom alone', async () => {
    const extra = createElement('button', { type: 'button', 'data-extra': 'yes' });
    const { container, control, cleanup } = await renderZone({
      onInc: undefined, onDec: undefined, value: 1.5,
      extra, adjusted: true, resolutionBoost: 'available', onBoostResolution: vi.fn(), onReset: vi.fn(),
    });
    expect(container.querySelector('.compare-zoom-overlay .factor')).toBeNull();
    const labels = Array.from(container.querySelectorAll('.compare-zoom-overlay button'))
      .map((node) => node.getAttribute('aria-label') || (node.getAttribute('data-extra') ? 'extra' : ''));
    expect(labels).toEqual([
      'Rotate left 90°', 'Rotate right 90°',
      'extra',
      'Increase PDF page resolution',
      'Reset',
    ]);
    // The rotation is the first control then, so it does not stand apart from one above it.
    expect(control('rotate-left').classList.contains('is-group-start')).toBe(false);
    // One handler alone is not a zoom.
    const half = await renderZone({ onDec: undefined });
    expect(half.container.querySelector('.compare-zoom-overlay .factor')).toBeNull();
    expect(half.control('rotate-left').classList.contains('is-group-start')).toBe(false);
    await half.cleanup();
    await cleanup();
  });

  it('shows the zoom as a whole percent, and reads it out the way the language writes it', async () => {
    const factor = (container) => /** @type {HTMLElement} */ (container.querySelector('.compare-zoom-overlay .factor'));
    for (const [value, text] of [[1, '100%'], [1.2, '120%'], [0.1, '10%'], [8, '800%'], [1.3000000000000003, '130%']]) {
      const { container, cleanup } = await renderZone({ value });
      expect(factor(container).textContent, String(value)).toBe(text);
      // No multiplier is left on screen.
      expect(factor(container).textContent).not.toMatch(/[×x]/);
      expect(factor(container).getAttribute('aria-label')).toBe(`Pane zoom ${text}`);
      // The sign is a part of its own, so that it can be set smaller than the number.
      expect(factor(container).querySelector('.factor-unit').textContent).toBe('%');
      await cleanup();
    }

    i18nState.language = 'sv';
    try {
      const { container, cleanup } = await renderZone({ value: 1.2 });
      expect(factor(container).textContent).toBe('120%');
      // Swedish writes a (non-breaking) space before the sign.
      expect(factor(container).getAttribute('aria-label')).toMatch(/^Pane zoom 120\s%$/);
      await cleanup();
    } finally {
      i18nState.language = 'en';
    }
  });

  it('turns the page with the plain rotation icons', async () => {
    const { control, cleanup } = await renderZone();
    expect(control('rotate-left').querySelector('.material-icons').textContent).toBe('rotate_left');
    expect(control('rotate-right').querySelector('.material-icons').textContent).toBe('rotate_right');
    await cleanup();
  });

  it('has no resolution control on a page that is not a PDF page, and no reset without a handler', async () => {
    const { control, cleanup } = await renderZone({ resolutionBoost: null, onBoostResolution: vi.fn() });
    expect(control('resolution')).toBeNull();
    expect(control('reset')).toBeNull();
    await cleanup();
  });

  it('raises the resolution of a PDF page once, and says so when there is nothing more to do', async () => {
    const onBoostResolution = vi.fn();
    const first = await renderZone({ resolutionBoost: 'available', onBoostResolution });
    expect(first.control('resolution').getAttribute('aria-disabled')).toBeNull();
    expect(first.control('resolution').classList.contains('is-on')).toBe(false);
    await act(() => first.control('resolution').click());
    expect(onBoostResolution).toHaveBeenCalledTimes(1);
    await first.cleanup();

    const states = [
      ['pending', 'Increasing PDF page resolution…', true],
      ['done', 'Resolution boost already applied to this PDF page', true],
      ['maxed', 'This PDF page already renders at the maximum safe resolution', false],
    ];
    for (const [state, label, filled] of states) {
      const { control, cleanup } = await renderZone({ resolutionBoost: state, onBoostResolution });
      const button = control('resolution');
      // It stays a focusable button (no `disabled`), so keyboard focus is not dropped with it.
      expect(button.disabled, state).toBe(false);
      expect(button.getAttribute('aria-disabled'), state).toBe('true');
      expect(button.getAttribute('aria-label'), state).toBe(label);
      expect(button.classList.contains('is-on'), state).toBe(filled);
      await act(() => button.click());
      await cleanup();
    }
    expect(onBoostResolution).toHaveBeenCalledTimes(1);
  });

  it('resets an adjusted page, and has nothing to do on an untouched one', async () => {
    const onReset = vi.fn();
    const untouched = await renderZone({ adjusted: false, onReset });
    const idle = untouched.control('reset');
    expect(idle.disabled).toBe(false);
    expect(idle.getAttribute('aria-disabled')).toBe('true');
    expect(idle.getAttribute('aria-label')).toBe('Reset');
    await act(() => idle.click());
    expect(onReset).not.toHaveBeenCalled();
    await untouched.cleanup();

    const adjusted = await renderZone({ adjusted: true, onReset, marker: createElement('button', { type: 'button' }) });
    const button = adjusted.control('reset');
    expect(button.getAttribute('aria-disabled')).toBeNull();
    // The same name in both states: the dimmed button is what says there is nothing to reset.
    expect(button.getAttribute('aria-label')).toBe('Reset');
    // The last control of the column.
    const buttons = adjusted.container.querySelectorAll('.compare-zoom-overlay button');
    expect(buttons[buttons.length - 1]).toBe(button);
    await act(() => button.click());
    expect(onReset).toHaveBeenCalledTimes(1);
    await adjusted.cleanup();
  });

  it('has only the zoom controls without a dispatcher', async () => {
    const { container, control, cleanup } = await renderZone({ onAction: undefined });
    expect(control('rotate-left')).toBeNull();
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

  it('has no move control: the ordinary viewer shows no page offset', async () => {
    const { container, onAction, control, cleanup } = await renderZone();
    expect(control('move')).toBeNull();
    expect(container.querySelector('.compare-zoom-move')).toBeNull();
    // Nothing in the zone takes the arrow keys for itself.
    expect(container.querySelector('[data-odv-shortcuts="off"]')).toBeNull();
    expect(onAction).not.toHaveBeenCalled();
    await cleanup();
  });
});
