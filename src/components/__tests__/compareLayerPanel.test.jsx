// @vitest-environment jsdom
// File: src/components/__tests__/compareLayerPanel.test.jsx
/**
 * One layer of the overlay view's side panel (CompareLayerPanel): the header that selects the
 * layer, the layer's reset, the two tabs with their keys and their mark, and the rows, where a
 * slider sets a value roughly and the field beside it exactly. The width of the panel the cards
 * stand in is hooks/usePaneWidth.js with the panel's own limits.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import CompareLayerPanel from '../DocumentViewer/CompareLayerPanel.jsx';
import { usePaneWidth } from '../DocumentViewer/hooks/usePaneWidth.js';
import { COMPARE_LAYER_SLIDERS, COMPARE_SIDE_PANEL_WIDTH } from '../../utils/compareOverlay.js';
import { COMPARE_TRANSFORM_LIMITS } from '../../utils/compareTransform.js';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en' },
  }),
}));

const IDENTITY = { scale: 1, dx: 0, dy: 0, rotation: 0 };
const IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };

function imageHandlers() {
  return {
    onBrightnessChange: vi.fn(),
    onContrastChange: vi.fn(),
    onGrayscaleChange: vi.fn(),
    onInvertChange: vi.fn(),
    onResetImage: vi.fn(),
    onResetPane: vi.fn(),
  };
}

/** @param {Object} props */
async function renderCard(props = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const onAction = vi.fn();
  const onSelect = vi.fn();
  const handlers = imageHandlers();
  await act(() => root.render(createElement(CompareLayerPanel, {
    target: 'compare',
    number: 2,
    pageNumber: 7,
    selected: false,
    top: false,
    onSelect,
    transform: IDENTITY,
    imageProperties: IMAGE,
    imageHandlers: handlers,
    onAction,
    ...props,
  })));
  return {
    container,
    onAction,
    onSelect,
    handlers,
    row: (name) => /** @type {HTMLElement} */ (container.querySelector(`[data-odv-layer-row="${name}"]`)),
    tab: (index) => /** @type {HTMLElement} */ (container.querySelectorAll('[role="tab"]')[index]),
    cleanup: async () => {
      await act(() => root.unmount());
      container.remove();
    },
  };
}

async function press(element, key, init = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  await act(() => { element.dispatchEvent(event); });
  return event;
}

/** Move a range input as a user does: React reads the value from the native input event. */
async function slide(input, value) {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  await act(() => {
    setValue.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/** Type a value into a field and commit it with Enter. */
async function commit(input, text) {
  await slide(input, text);
  await press(input, 'Enter');
}

describe('CompareLayerPanel', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('names the layer and its page; the header selects the layer and says whether it is selected and on top', async () => {
    const plain = await renderCard();
    const select = plain.container.querySelector('.compare-layer-select');
    expect(plain.container.querySelector('.compare-layer-card').getAttribute('aria-label')).toBe('Layer 2');
    expect(select.querySelector('.compare-layer-tag').textContent).toBe('2');
    expect(select.querySelector('.compare-layer-name').textContent).toBe('Layer 2');
    expect(select.querySelector('.compare-layer-page').textContent).toBe('page 7');
    expect(select.getAttribute('aria-pressed')).toBe('false');
    expect(select.getAttribute('aria-label')).toBe('Layer 2, page 7: select it to move it with the pointer and the arrow keys');
    expect(select.querySelector('.compare-layer-top')).toBeNull();
    expect(plain.container.querySelector('.compare-layer-card').className).toBe('compare-layer-card is-compare');
    await act(() => select.click());
    expect(plain.onSelect).toHaveBeenCalledWith('compare');
    await plain.cleanup();

    const first = await renderCard({ target: 'primary', number: 1, selected: true, top: true });
    expect(first.container.querySelector('.compare-layer-card').className).toBe('compare-layer-card is-primary is-selected is-top');
    expect(first.container.querySelector('.compare-layer-select').getAttribute('aria-pressed')).toBe('true');
    expect(first.container.querySelector('.compare-layer-top').textContent).toBe('on top');
    expect(first.container.querySelector('.compare-layer-name').textContent).toBe('Layer 1');
    await first.cleanup();
  });

  it('Basic: zoom and rotation each have a slider and a field, and the position its two fields', async () => {
    const { row, onAction, cleanup } = await renderCard({ transform: { scale: 1.015, dx: 12, dy: -3.5, rotation: 359.5 } });
    const zoomSlider = /** @type {HTMLInputElement} */ (row('zoom').querySelector('input[type="range"]'));
    const zoomField = /** @type {HTMLInputElement} */ (row('zoom').querySelector('input:not([type="range"])'));
    expect([zoomSlider.min, zoomSlider.max, zoomSlider.step]).toEqual(['50', '200', '0.1']);
    expect(zoomSlider.value).toBe('101.5');
    expect(zoomSlider.getAttribute('aria-valuetext')).toBe('101.5 %');
    expect(zoomField.value).toBe('101.5');

    // The rotation is shown signed, so that the slider's middle is 0.
    const rotationSlider = /** @type {HTMLInputElement} */ (row('rotation').querySelector('input[type="range"]'));
    const rotationField = /** @type {HTMLInputElement} */ (row('rotation').querySelector('input:not([type="range"])'));
    expect([rotationSlider.min, rotationSlider.max]).toEqual(['-180', '180']);
    expect(rotationSlider.value).toBe('-0.5');
    expect(rotationField.value).toBe('-0.5');

    const [dx, dy] = /** @type {HTMLInputElement[]} */ ([...row('position').querySelectorAll('input')]);
    expect([dx.value, dy.value]).toEqual(['12.0', '-3.5']);
    expect(dx.getAttribute('aria-label')).toBe('Horizontal offset in pixels');
    expect(dy.getAttribute('aria-label')).toBe('Vertical offset in pixels');

    await slide(zoomSlider, 80);
    await slide(rotationSlider, 12.5);
    await commit(zoomField, '87,5');
    await commit(dx, '-40');
    await act(() => row('quarter').querySelector('[aria-label="Rotate left 90°"]').click());
    expect(onAction.mock.calls.map((call) => call[0])).toEqual([
      { type: 'set', target: 'compare', transform: { scale: 0.8 } },
      { type: 'set', target: 'compare', transform: { rotation: 12.5 } },
      { type: 'set', target: 'compare', transform: { scale: 0.875 } },
      { type: 'set', target: 'compare', transform: { dx: -40 } },
      { type: 'rotate', target: 'compare', delta: -90 },
    ]);
    await cleanup();
  });

  it('a zoom outside the slider rests at the slider\'s end while the field shows the value', async () => {
    const { row, cleanup } = await renderCard({ transform: { ...IDENTITY, scale: 3.2 } });
    expect(COMPARE_TRANSFORM_LIMITS.maxScale * 100).toBeGreaterThan(COMPARE_LAYER_SLIDERS.zoom.max);
    expect(row('zoom').querySelector('input[type="range"]').value).toBe('200');
    expect(row('zoom').querySelector('input[type="range"]').getAttribute('aria-valuetext')).toBe('320.0 %');
    expect(row('zoom').querySelector('input:not([type="range"])').value).toBe('320.0');
    await cleanup();
  });

  it('Color: brightness, contrast and grayscale with slider and field, and invert, through the viewer\'s handlers', async () => {
    const { container, row, tab, handlers, cleanup } = await renderCard({
      imageProperties: { ...IMAGE, brightness: 130, grayscale: 40 },
    });
    expect([...container.querySelectorAll('[role="tab"]')].map((node) => node.firstChild.textContent)).toEqual(['Basic', 'Color']);
    expect(container.querySelector('[role="tabpanel"]').getAttribute('data-odv-layer-tab')).toBe('basic');
    await act(() => tab(1).click());
    expect(container.querySelector('[role="tabpanel"]').getAttribute('data-odv-layer-tab')).toBe('color');
    expect(tab(1).getAttribute('aria-selected')).toBe('true');
    expect(row('zoom')).toBeNull();

    expect(row('brightness').querySelector('input[type="range"]').value).toBe('130');
    expect(row('brightness').querySelector('input:not([type="range"])').value).toBe('130');
    expect(row('grayscale').querySelector('input[type="range"]').max).toBe('100');
    await slide(row('contrast').querySelector('input[type="range"]'), 70);
    await commit(row('grayscale').querySelector('input:not([type="range"])'), '55');
    expect(handlers.onContrastChange).toHaveBeenCalledWith({ target: { value: 70 } }, 'compare');
    expect(handlers.onGrayscaleChange).toHaveBeenCalledWith({ target: { value: 55 } }, 'compare');
    await act(() => row('invert').querySelector('input[type="checkbox"]').click());
    expect(handlers.onInvertChange).toHaveBeenCalledTimes(1);
    expect(handlers.onInvertChange.mock.calls[0][1]).toBe('compare');
    await cleanup();
  });

  it('the tabs follow the arrow keys, Home and End, and one tab stop holds the row', async () => {
    const { container, tab, cleanup } = await renderCard();
    expect(container.querySelector('[role="tablist"]').getAttribute('aria-label')).toBe('Settings of Layer 2');
    expect([tab(0).tabIndex, tab(1).tabIndex]).toEqual([0, -1]);
    expect((await press(tab(0), 'ArrowRight')).defaultPrevented).toBe(true);
    expect(tab(1).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab(1));
    expect([tab(0).tabIndex, tab(1).tabIndex]).toEqual([-1, 0]);
    await press(tab(1), 'ArrowRight');
    expect(tab(0).getAttribute('aria-selected')).toBe('true');
    await press(tab(0), 'End');
    expect(tab(1).getAttribute('aria-selected')).toBe('true');
    await press(tab(1), 'Home');
    expect(tab(0).getAttribute('aria-selected')).toBe('true');
    // Any other key is not the tabs'.
    expect((await press(tab(0), 'ArrowDown')).defaultPrevented).toBe(false);
    expect(container.querySelector('[role="tabpanel"]').getAttribute('aria-labelledby')).toBe(tab(0).id);
    await cleanup();
  });

  it('marks the tab that holds an adjustment, so that the one not shown is not forgotten', async () => {
    const neutral = await renderCard();
    expect(neutral.container.querySelectorAll('.compare-layer-tab-mark')).toHaveLength(0);
    await neutral.cleanup();

    const moved = await renderCard({ transform: { ...IDENTITY, dy: 2 } });
    expect(moved.tab(0).classList.contains('is-adjusted')).toBe(true);
    expect(moved.tab(0).querySelector('.sr-only').textContent).toBe('adjusted');
    expect(moved.tab(1).classList.contains('is-adjusted')).toBe(false);
    await moved.cleanup();

    const coloured = await renderCard({ imageProperties: { ...IMAGE, invert: true } });
    expect(coloured.tab(0).classList.contains('is-adjusted')).toBe(false);
    expect(coloured.tab(1).classList.contains('is-adjusted')).toBe(true);
    await coloured.cleanup();

    // The page's own zoom in the ordinary viewer is no adjustment of this layer.
    const zoomedElsewhere = await renderCard({ transform: { ...IDENTITY, paneScale: 1.4 } });
    expect(zoomedElsewhere.container.querySelectorAll('.compare-layer-tab-mark')).toHaveLength(0);
    await zoomedElsewhere.cleanup();
  });

  it('the layer\'s reset is the whole layer\'s, and is disabled while nothing is adjusted', async () => {
    const label = 'Reset Layer 2: zoom, rotation, position and color';
    const neutral = await renderCard();
    expect(neutral.container.querySelector(`[aria-label="${label}"]`).disabled).toBe(true);
    await neutral.cleanup();

    const coloured = await renderCard({ imageProperties: { ...IMAGE, contrast: 80 } });
    await act(() => coloured.container.querySelector(`[aria-label="${label}"]`).click());
    expect(coloured.handlers.onResetPane).toHaveBeenCalledWith('compare');
    expect(coloured.onAction).not.toHaveBeenCalled();
    await coloured.cleanup();
  });

  it('without image handlers there is the Basic tab alone, and the reset clears the layout', async () => {
    const { container, onAction, cleanup } = await renderCard({ imageHandlers: undefined, transform: { ...IDENTITY, dx: 5 } });
    expect(container.querySelectorAll('[role="tab"]')).toHaveLength(1);
    await act(() => container.querySelector('[aria-label="Reset Layer 2: zoom, rotation, position and color"]').click());
    expect(onAction).toHaveBeenCalledWith({ type: 'reset', target: 'compare' });
    await cleanup();
  });
});

describe('the side panel\'s width (usePaneWidth with the panel\'s limits)', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** @returns {Promise<{ pane: function(): Object, cleanup: function(): Promise<void> }>} */
  async function renderPane() {
    const container = document.createElement('div');
    const root = createRoot(container);
    let pane = null;
    function Probe() {
      pane = usePaneWidth(COMPARE_SIDE_PANEL_WIDTH);
      return null;
    }
    await act(() => root.render(createElement(Probe)));
    return { pane: () => pane, cleanup: async () => { await act(() => root.unmount()); } };
  }

  it('opens at the default width, wide enough for a row with slider and field', async () => {
    const { pane, cleanup } = await renderPane();
    expect(pane().width).toBe(320);
    expect(COMPARE_SIDE_PANEL_WIDTH.min).toBeGreaterThanOrEqual(280);
    expect(COMPARE_SIDE_PANEL_WIDTH.collapseBelow).toBeLessThan(COMPARE_SIDE_PANEL_WIDTH.min);
    await cleanup();
  });

  it('follows the thumbnail pane\'s rules: steps, limits, hide and show at the width it had', async () => {
    const { pane, cleanup } = await renderPane();
    await act(() => { pane().edge.onKey('ArrowRight', false); });
    expect(pane().width).toBe(336);
    await act(() => { pane().edge.onKey('End', false); });
    expect(pane().width).toBe(COMPARE_SIDE_PANEL_WIDTH.max);
    await act(() => { pane().edge.onKey('Home', false); });
    expect(pane().width).toBe(COMPARE_SIDE_PANEL_WIDTH.min);
    await act(() => { pane().hide(); });
    expect(pane().width).toBe(0);
    await act(() => { pane().edge.onShow(); });
    expect(pane().width).toBe(COMPARE_SIDE_PANEL_WIDTH.min);
    await act(() => { pane().edge.onResetWidth(); });
    expect(pane().width).toBe(COMPARE_SIDE_PANEL_WIDTH.default);
    await cleanup();
  });
});
