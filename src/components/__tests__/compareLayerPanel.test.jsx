// @vitest-environment jsdom
// File: src/components/__tests__/compareLayerPanel.test.jsx
/**
 * One layer of the overlay view's side panel (CompareLayerPanel): the header that selects the
 * layer, the layer's reset, the two tabs with their keys and their mark, and the rows. Basic has
 * no sliders: a value is a field with its unit inside the frame, then the row's step buttons
 * and last the row's own reset. Color keeps the slider and the field and ends with a reset too.
 * The width of the panel the cards stand in is hooks/usePaneWidth.js with the panel's own
 * limits. Below the position stands "Move with the mouse", the layer's switch for dragging
 * (hooks/useLayerMouseMove.js).
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement, useReducer } from 'react';
import { createRoot } from 'react-dom/client';
import CompareLayerPanel, { LAYER_ZOOM_BUTTON_STEP } from '../DocumentViewer/CompareLayerPanel.jsx';
import { usePaneWidth } from '../DocumentViewer/hooks/usePaneWidth.js';
import { useLayerMouseMove } from '../DocumentViewer/hooks/useLayerMouseMove.js';
import { COMPARE_LAYER_ROTATION_RANGE, COMPARE_SIDE_PANEL_WIDTH } from '../../utils/compareOverlay.js';
import {
  COMPARE_TRANSFORM_LIMITS,
  INITIAL_COMPARE_TRANSFORM_STATE,
  compareTransformReducer,
} from '../../utils/compareTransform.js';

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

/**
 * A card whose actions change its transform, through the viewer's reducer: what the panel shows
 * after a change is what the user sees.
 * @returns {Promise<{ row:function(string):HTMLElement, rotation:function():number, transform:function():Object, cleanup:function():Promise<void> }>}
 */
async function renderLiveCard() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  let current = INITIAL_COMPARE_TRANSFORM_STATE;
  function Live() {
    const [state, dispatch] = useReducer(compareTransformReducer, INITIAL_COMPARE_TRANSFORM_STATE);
    current = state;
    return createElement(CompareLayerPanel, {
      target: 'compare',
      number: 2,
      pageNumber: 7,
      selected: false,
      onSelect: () => {},
      transform: state.compare,
      onAction: dispatch,
    });
  }
  await act(() => root.render(createElement(Live)));
  return {
    row: (name) => /** @type {HTMLElement} */ (container.querySelector(`[data-odv-layer-row="${name}"]`)),
    rotation: () => current.compare.rotation,
    transform: () => current.compare,
    cleanup: async () => {
      await act(() => root.unmount());
      container.remove();
    },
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

/** Set an input's value as a user does: React reads the value from the native input event. */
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

  it('names the layer and its page; the header selects the layer and says whether it is selected', async () => {
    const plain = await renderCard();
    const select = plain.container.querySelector('.compare-layer-select');
    expect(plain.container.querySelector('.compare-layer-card').getAttribute('aria-label')).toBe('Layer 2');
    expect(select.querySelector('.compare-layer-tag').textContent).toBe('2');
    expect(select.querySelector('.compare-layer-name').textContent).toBe('Layer 2');
    expect(select.querySelector('.compare-layer-page').textContent).toBe('page 7');
    expect(select.getAttribute('aria-pressed')).toBe('false');
    expect(select.getAttribute('aria-label')).toBe('Layer 2, page 7: select it to move it with the pointer and the arrow keys');
    expect(plain.container.querySelector('.compare-layer-card').className).toBe('compare-layer-card is-compare');
    await act(() => select.click());
    expect(plain.onSelect).toHaveBeenCalledWith('compare');
    await plain.cleanup();

    const first = await renderCard({ target: 'primary', number: 1, selected: true });
    expect(first.container.querySelector('.compare-layer-card').className).toBe('compare-layer-card is-primary is-selected');
    expect(first.container.querySelector('.compare-layer-select').getAttribute('aria-pressed')).toBe('true');
    // The order of the layers is fixed, so a card has nothing to say about it.
    expect(first.container.querySelector('.compare-layer-top')).toBeNull();
    expect(first.container.querySelector('.compare-layer-select').textContent).toBe('1Layer 1page 7');
    expect(first.container.querySelector('.compare-layer-name').textContent).toBe('Layer 1');
    await first.cleanup();
  });

  it('Basic: zoom and rotation each have a field, two step buttons and a reset, and the position its two fields and a reset', async () => {
    const { row, onAction, cleanup } = await renderCard({ transform: { scale: 1.015, dx: 12, dy: -3.5, rotation: 359.5 } });
    // No sliders on Basic: a value is its field.
    expect(row('zoom').parentElement.querySelectorAll('input[type="range"]')).toHaveLength(0);
    const zoomField = /** @type {HTMLInputElement} */ (row('zoom').querySelector('input'));
    expect(zoomField.value).toBe('101.5');
    expect(zoomField.getAttribute('aria-label')).toBe('Page zoom in percent');
    // The rotation is shown signed, so that an untouched page is 0.
    const rotationField = /** @type {HTMLInputElement} */ (row('rotation').querySelector('input'));
    expect(rotationField.value).toBe('-0.5');

    // A field of Basic is inset: the unit stands in its frame, after the value.
    const field = (input) => /** @type {HTMLElement} */ (input.closest('.compare-transform-field'));
    expect(field(zoomField).className).toBe('compare-transform-field is-zoom is-inset');
    expect(field(rotationField).className).toBe('compare-transform-field is-rotation is-inset');
    expect([...field(zoomField).children].map((child) => child.className || child.tagName)).toEqual(['INPUT', 'compare-transform-unit']);
    expect([field(zoomField).textContent, field(rotationField).textContent]).toEqual(['%', '°']);

    const [dx, dy] = /** @type {HTMLInputElement[]} */ ([...row('position').querySelectorAll('input')]);
    expect([dx.value, dy.value]).toEqual(['12.0', '-3.5']);
    expect(dx.getAttribute('aria-label')).toBe('Horizontal offset in pixels');
    expect(dy.getAttribute('aria-label')).toBe('Vertical offset in pixels');
    // Each axis is a field of its own, and the letter stands in the field's frame, before the
    // value: decoration, since the field is named by its label. Nothing stands between the two.
    const offset = row('position').querySelector('.compare-layer-offset');
    expect([...offset.children].map((child) => child.className)).toEqual(['compare-layer-axis', 'compare-layer-axis']);
    expect([...offset.querySelectorAll('.compare-layer-axis')].map((axis) => axis.textContent)).toEqual(['Xpx', 'Ypx']);
    expect(offset.querySelector('[data-odv-layer-axis="x"]').contains(dx)).toBe(true);
    expect(offset.querySelector('[data-odv-layer-axis="y"]').contains(dy)).toBe(true);
    expect(field(dx).className).toBe('compare-transform-field is-offset is-inset');
    expect([...field(dx).children].map((child) => child.className || child.tagName))
      .toEqual(['compare-transform-prefix', 'INPUT', 'compare-transform-unit']);
    expect([...field(dx).querySelectorAll('span')].map((node) => node.getAttribute('aria-hidden'))).toEqual(['true', 'true']);

    await commit(zoomField, '87,5');
    await commit(rotationField, '12,5');
    await commit(dx, '-40');
    // The quarter turns are the rotation row's own two buttons: there is no row of their own.
    expect(row('quarter')).toBeNull();
    // A row's buttons stand together at its end: the two steps, then the row's own reset.
    const rowButtons = (name) => [...row(name).querySelectorAll('button')].map((button) => button.getAttribute('aria-label'));
    expect(rowButtons('zoom')).toEqual(['Zoom out', 'Zoom in', 'Reset zoom']);
    expect(rowButtons('rotation')).toEqual(['Rotate left 90°', 'Rotate right 90°', 'Reset rotation']);
    expect(rowButtons('position')).toEqual(['Reset position']);
    expect([...row('zoom').children].map((child) => child.className.split(' ')[0])).toEqual([
      'material-icons', 'image-adjust-name', 'compare-transform-field', 'compare-layer-steps', 'odv-btn',
    ]);
    // Each row keeps its leading icon, and the zoom buttons are a plain minus and plus.
    expect(row('zoom').firstElementChild.textContent).toBe('zoom_in');
    expect(row('rotation').firstElementChild.textContent).toBe('rotate_right');
    expect([...row('zoom').querySelectorAll('button')].map((button) => button.textContent)).toEqual(['remove', 'add', 'restart_alt']);
    await act(() => row('rotation').querySelector('[aria-label="Rotate left 90°"]').click());
    await act(() => row('rotation').querySelector('[aria-label="Rotate right 90°"]').click());
    await act(() => row('zoom').querySelector('[aria-label="Zoom in"]').click());
    await act(() => row('zoom').querySelector('[aria-label="Zoom out"]').click());
    expect(onAction.mock.calls.map((call) => call[0])).toEqual([
      { type: 'set', target: 'compare', transform: { scale: 0.875 } },
      { type: 'set', target: 'compare', transform: { rotation: 12.5 } },
      { type: 'set', target: 'compare', transform: { dx: -40 } },
      { type: 'rotate', target: 'compare', delta: -90 },
      { type: 'rotate', target: 'compare', delta: 90 },
      // One press of a zoom button is one percent of the page's size.
      { type: 'nudge', target: 'compare', field: 'scale', delta: LAYER_ZOOM_BUTTON_STEP / 100 },
      { type: 'nudge', target: 'compare', field: 'scale', delta: -LAYER_ZOOM_BUTTON_STEP / 100 },
    ]);
    expect(LAYER_ZOOM_BUTTON_STEP).toBe(1);
    await cleanup();
  });

  it('a row\'s reset clears that row\'s value alone, and is disabled while the value is the neutral one', async () => {
    const reset = (card, name) => /** @type {HTMLButtonElement} */ (card.row(name).querySelector(`[data-odv-reset="${name}"]`));
    const neutral = await renderCard();
    expect(['zoom', 'rotation', 'position'].map((name) => reset(neutral, name).disabled)).toEqual([true, true, true]);
    expect(reset(neutral, 'zoom').className).toBe('odv-btn icon compare-layer-row-reset');
    await neutral.cleanup();

    // One value off its neutral lights that row's reset and no other.
    const zoomed = await renderCard({ transform: { ...IDENTITY, scale: 1.2 } });
    expect(['zoom', 'rotation', 'position'].map((name) => reset(zoomed, name).disabled)).toEqual([false, true, true]);
    await zoomed.cleanup();
    const moved = await renderCard({ transform: { ...IDENTITY, dy: -4 } });
    expect(['zoom', 'rotation', 'position'].map((name) => reset(moved, name).disabled)).toEqual([true, true, false]);
    await moved.cleanup();
    // The page's own zoom in the ordinary viewer is not this row's value.
    const zoomedElsewhere = await renderCard({ transform: { ...IDENTITY, paneScale: 1.4 } });
    expect(reset(zoomedElsewhere, 'zoom').disabled).toBe(true);
    await zoomedElsewhere.cleanup();

    const all = await renderCard({ transform: { scale: 1.3, dx: 12, dy: -3.5, rotation: 94.6 } });
    await act(() => reset(all, 'zoom').click());
    await act(() => reset(all, 'rotation').click());
    await act(() => reset(all, 'position').click());
    expect(all.onAction.mock.calls.map((call) => call[0])).toEqual([
      { type: 'set', target: 'compare', transform: { scale: 1 } },
      { type: 'set', target: 'compare', transform: { rotation: 0 } },
      { type: 'set', target: 'compare', transform: { dx: 0, dy: 0 } },
    ]);
    // The layer's own reset is still the whole layer's, through the viewer.
    expect(all.handlers.onResetPane).not.toHaveBeenCalled();
    await all.cleanup();

    // Through the reducer: the row's value goes back and the others stay.
    const live = await renderLiveCard();
    await commit(live.row('zoom').querySelector('input'), '130');
    await commit(live.row('rotation').querySelector('input'), '4,6');
    await commit(live.row('position').querySelectorAll('input')[0], '25');
    await act(() => live.row('rotation').querySelector('[data-odv-reset="rotation"]').click());
    expect(live.transform()).toEqual({ scale: 1.3, dx: 25, dy: 0, rotation: 0 });
    expect(live.row('rotation').querySelector('[data-odv-reset="rotation"]').disabled).toBe(true);
    await act(() => live.row('zoom').querySelector('[data-odv-reset="zoom"]').click());
    expect(live.transform()).toEqual({ scale: 1, dx: 25, dy: 0, rotation: 0 });
    await act(() => live.row('position').querySelector('[data-odv-reset="position"]').click());
    expect(live.transform()).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0 });
    await live.cleanup();
  });

  it('a zoom button at the end of the range says that it does nothing, and does nothing', async () => {
    const least = await renderCard({ transform: { ...IDENTITY, scale: COMPARE_TRANSFORM_LIMITS.minScale } });
    const out = least.row('zoom').querySelector('[aria-label="Zoom out"]');
    expect(out.getAttribute('aria-disabled')).toBe('true');
    expect(out.disabled).toBe(false);
    expect(least.row('zoom').querySelector('[aria-label="Zoom in"]').hasAttribute('aria-disabled')).toBe(false);
    await act(() => out.click());
    expect(least.onAction).not.toHaveBeenCalled();
    await least.cleanup();

    const most = await renderCard({ transform: { ...IDENTITY, scale: COMPARE_TRANSFORM_LIMITS.maxScale } });
    const zoomIn = most.row('zoom').querySelector('[aria-label="Zoom in"]');
    expect(zoomIn.getAttribute('aria-disabled')).toBe('true');
    await act(() => zoomIn.click());
    expect(most.onAction).not.toHaveBeenCalled();
    await most.cleanup();
  });

  it('the rotation rests at the end it is taken to: -180 does not come out as 180', async () => {
    const { row, rotation, cleanup } = await renderLiveCard();
    const field = () => /** @type {HTMLInputElement} */ (row('rotation').querySelector('input'));
    expect(COMPARE_LAYER_ROTATION_RANGE).toEqual({ min: -180, max: 180 });

    await commit(field(), '-179,9');
    expect([rotation(), field().value]).toEqual([180.1, '-179.9']);
    // A step down reaches the left end. The stored rotation is the half turn, 180, and the
    // panel shows it as -180, where it was reached from.
    await press(field(), 'ArrowDown');
    expect([rotation(), field().value]).toEqual([180, '-180.0']);
    expect(field().getAttribute('aria-valuetext')).toBe('-180.0 °');
    // The arrow keys stop at the end, and do not come out at the other one.
    await press(field(), 'ArrowDown');
    expect([rotation(), field().value]).toEqual([180, '-180.0']);
    await press(field(), 'ArrowUp');
    expect([rotation(), field().value]).toEqual([180.1, '-179.9']);
    // The right end is the same turn, shown where it was reached from.
    await commit(field(), '179,9');
    await press(field(), 'ArrowUp');
    expect([rotation(), field().value]).toEqual([180, '180.0']);
    await press(field(), 'ArrowUp');
    expect([rotation(), field().value]).toEqual([180, '180.0']);
    await press(field(), 'ArrowDown');
    expect([rotation(), field().value]).toEqual([179.9, '179.9']);

    // Typed, the half turn keeps the sign it was typed with; a value past a turn is brought
    // into the turn, as before.
    await commit(field(), '-180');
    expect(field().value).toBe('-180.0');
    await commit(field(), '180');
    expect(field().value).toBe('180.0');
    // So does a value that is a half turn only once it is rounded and brought into a turn.
    await commit(field(), '-180,04');
    expect([rotation(), field().value]).toEqual([180, '-180.0']);
    await commit(field(), '180,04');
    expect([rotation(), field().value]).toEqual([180, '180.0']);
    await commit(field(), '-540');
    expect([rotation(), field().value]).toEqual([180, '-180.0']);
    await commit(field(), '540');
    expect([rotation(), field().value]).toEqual([180, '180.0']);
    await commit(field(), '270');
    expect([rotation(), field().value]).toEqual([270, '-90.0']);

    // Quarter turns go round, which is what they are for, and the half turn they reach is
    // shown on the side they came from.
    await act(() => row('rotation').querySelector('[aria-label="Rotate left 90°"]').click());
    expect([rotation(), field().value]).toEqual([180, '-180.0']);
    await act(() => row('rotation').querySelector('[aria-label="Rotate left 90°"]').click());
    expect([rotation(), field().value]).toEqual([90, '90.0']);
    await act(() => row('rotation').querySelector('[aria-label="Rotate right 90°"]').click());
    expect([rotation(), field().value]).toEqual([180, '180.0']);
    await cleanup();
  });

  it('an arrow key after a typed rotation steps from the turn that was typed', async () => {
    const { row, rotation, cleanup } = await renderLiveCard();
    const field = () => /** @type {HTMLInputElement} */ (row('rotation').querySelector('input'));
    await slide(field(), '270');
    await press(field(), 'ArrowUp');
    expect([rotation(), field().value]).toEqual([270.1, '-89.9']);
    await slide(field(), '-180');
    await press(field(), 'ArrowDown');
    expect([rotation(), field().value]).toEqual([180, '-180.0']);
    await slide(field(), '179.9');
    await press(field(), 'ArrowUp');
    expect([rotation(), field().value]).toEqual([180, '180.0']);
    await cleanup();
  });

  it('the zoom field takes the whole range of the transform', async () => {
    const { row, cleanup } = await renderCard({ transform: { ...IDENTITY, scale: 3.2 } });
    const field = row('zoom').querySelector('input');
    expect(field.value).toBe('320.0');
    expect([field.getAttribute('aria-valuemin'), field.getAttribute('aria-valuemax')]).toEqual([
      String(COMPARE_TRANSFORM_LIMITS.minScale * 100),
      String(COMPARE_TRANSFORM_LIMITS.maxScale * 100),
    ]);
    await cleanup();
  });

  it('Color: brightness, contrast and grayscale with slider, field and reset, and invert, through the viewer\'s handlers', async () => {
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
    // The fields of Color stand beside their slider, as before: not inset.
    expect(row('brightness').querySelector('.compare-transform-field').className).toBe('compare-transform-field is-image image-adjust-value');
    await slide(row('contrast').querySelector('input[type="range"]'), 70);
    await commit(row('grayscale').querySelector('input:not([type="range"])'), '55');
    expect(handlers.onContrastChange).toHaveBeenCalledWith({ target: { value: 70 } }, 'compare');
    expect(handlers.onGrayscaleChange).toHaveBeenCalledWith({ target: { value: 55 } }, 'compare');

    // A row ends with its own reset: disabled at the neutral value, and it writes that value.
    const reset = (name) => /** @type {HTMLButtonElement} */ (row(name).querySelector(`[data-odv-reset="${name}"]`));
    expect(['brightness', 'contrast', 'grayscale'].map((name) => reset(name).getAttribute('aria-label')))
      .toEqual(['Reset brightness', 'Reset contrast', 'Reset grayscale']);
    expect(['brightness', 'contrast', 'grayscale'].map((name) => reset(name).disabled)).toEqual([false, true, false]);
    expect(row('brightness').lastElementChild).toBe(reset('brightness'));
    await act(() => reset('brightness').click());
    await act(() => reset('grayscale').click());
    expect(handlers.onBrightnessChange).toHaveBeenLastCalledWith({ target: { value: 100 } }, 'compare');
    expect(handlers.onGrayscaleChange).toHaveBeenLastCalledWith({ target: { value: 0 } }, 'compare');
    expect(handlers.onResetPane).not.toHaveBeenCalled();
    // A checkbox is its own reset.
    expect(row('invert').querySelector('button')).toBeNull();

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
    // The mark's place is there on every tab, empty while there is nothing to mark, so that a
    // tab does not change width when its mark comes and goes.
    const neutral = await renderCard();
    expect(neutral.container.querySelectorAll('.compare-layer-tab-mark')).toHaveLength(2);
    expect(neutral.container.querySelectorAll('.compare-layer-tab-mark:not(.is-empty)')).toHaveLength(0);
    expect(neutral.container.querySelector('.compare-layer-tabs .sr-only')).toBeNull();
    // Each tab also holds the room for its heavier text.
    expect([...neutral.container.querySelectorAll('.compare-layer-tab-name')].map((node) => node.getAttribute('data-label')))
      .toEqual(['Basic', 'Color']);
    await neutral.cleanup();

    const moved = await renderCard({ transform: { ...IDENTITY, dy: 2 } });
    expect(moved.tab(0).classList.contains('is-adjusted')).toBe(true);
    expect(moved.tab(0).querySelector('.sr-only').textContent).toBe('adjusted');
    expect(moved.tab(0).querySelector('.compare-layer-tab-mark').classList.contains('is-empty')).toBe(false);
    expect(moved.tab(1).classList.contains('is-adjusted')).toBe(false);
    expect(moved.tab(1).querySelector('.compare-layer-tab-mark').classList.contains('is-empty')).toBe(true);
    await moved.cleanup();

    const coloured = await renderCard({ imageProperties: { ...IMAGE, invert: true } });
    expect(coloured.tab(0).classList.contains('is-adjusted')).toBe(false);
    expect(coloured.tab(1).classList.contains('is-adjusted')).toBe(true);
    await coloured.cleanup();

    // The page's own zoom in the ordinary viewer is no adjustment of this layer.
    const zoomedElsewhere = await renderCard({ transform: { ...IDENTITY, paneScale: 1.4 } });
    expect(zoomedElsewhere.container.querySelectorAll('.compare-layer-tab-mark:not(.is-empty)')).toHaveLength(0);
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

  it('"Move with the mouse" stands below the position: a labelled checkbox that reports the layer and the choice', async () => {
    const onMouseMoveChange = vi.fn();
    const { container, row, onAction, cleanup } = await renderCard({ onMouseMoveChange });
    const rows = [...container.querySelectorAll('[data-odv-layer-row]')].map((node) => node.getAttribute('data-odv-layer-row'));
    expect(rows).toEqual(['zoom', 'rotation', 'position', 'mouse-move']);
    const box = row('mouse-move').querySelector('input[type="checkbox"]');
    // On unless the caller says otherwise.
    expect(box.checked).toBe(true);
    // Named by its visible label alone (what is seen is what is said), and described by the
    // explanation the row shows as its tooltip.
    expect(box.hasAttribute('aria-label')).toBe(false);
    const label = row('mouse-move').querySelector('label');
    expect(label.textContent).toBe('Move with the mouse');
    expect(label.htmlFor).toBe(box.id);
    expect(row('mouse-move').title).toMatch(/^On: dragging on the pages moves this layer/);
    expect(box.title).toBe(row('mouse-move').title);
    await act(() => box.click());
    expect(onMouseMoveChange).toHaveBeenCalledWith('compare', false);
    // It is no adjustment of the page: nothing is written to the transform.
    expect(onAction).not.toHaveBeenCalled();
    await cleanup();

    const off = await renderCard({ onMouseMoveChange, mouseMove: false, target: 'primary', number: 1 });
    const offBox = off.row('mouse-move').querySelector('input[type="checkbox"]');
    expect(offBox.checked).toBe(false);
    await act(() => offBox.click());
    expect(onMouseMoveChange).toHaveBeenLastCalledWith('primary', true);
    // Off is not an adjustment either: the tab carries no mark and the reset stays disabled.
    expect(off.container.querySelector('[aria-label="Reset Layer 1: zoom, rotation, position and color"]').disabled).toBe(true);
    await off.cleanup();
  });

  it('has no "Move with the mouse" row without a handler for it, and none on the Color tab', async () => {
    const plain = await renderCard();
    expect(plain.row('mouse-move')).toBeNull();
    await plain.cleanup();

    const card = await renderCard({ onMouseMoveChange: vi.fn() });
    await act(() => card.tab(1).click());
    expect(card.row('mouse-move')).toBeNull();
    await card.cleanup();
  });

  it('without image handlers there is the Basic tab alone, and the reset clears the layout', async () => {
    const { container, onAction, cleanup } = await renderCard({ imageHandlers: undefined, transform: { ...IDENTITY, dx: 5 } });
    expect(container.querySelectorAll('[role="tab"]')).toHaveLength(1);
    await act(() => container.querySelector('[aria-label="Reset Layer 2: zoom, rotation, position and color"]').click());
    expect(onAction).toHaveBeenCalledWith({ type: 'reset', target: 'compare' });
    await cleanup();
  });
});

describe('whether dragging moves a layer (useLayerMouseMove)', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('both layers start on; each is switched on its own, and an unchanged choice keeps the state', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    let state = null;
    function Probe() {
      state = useLayerMouseMove();
      return null;
    }
    await act(() => root.render(createElement(Probe)));
    expect(state.enabled).toEqual({ primary: true, compare: true });
    const first = state;
    await act(() => state.set('compare', true));
    expect(state).toBe(first);
    await act(() => state.set('compare', false));
    expect(state.enabled).toEqual({ primary: true, compare: false });
    await act(() => state.set('primary', false));
    expect(state.enabled).toEqual({ primary: false, compare: false });
    await act(() => state.set('compare', true));
    expect(state.enabled).toEqual({ primary: false, compare: true });
    // A target that is no layer changes nothing.
    const before = state;
    await act(() => state.set('other', false));
    expect(state).toBe(before);
    await act(() => root.unmount());
    container.remove();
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
    expect(pane().width).toBe(352);
    expect((COMPARE_SIDE_PANEL_WIDTH.default - COMPARE_SIDE_PANEL_WIDTH.min) % COMPARE_SIDE_PANEL_WIDTH.step).toBe(0);
    expect(COMPARE_SIDE_PANEL_WIDTH.min).toBeGreaterThanOrEqual(280);
    expect(COMPARE_SIDE_PANEL_WIDTH.collapseBelow).toBeLessThan(COMPARE_SIDE_PANEL_WIDTH.min);
    await cleanup();
  });

  it('follows the thumbnail pane\'s rules: steps, limits, hide and show at the width it had', async () => {
    const { pane, cleanup } = await renderPane();
    await act(() => { pane().edge.onKey('ArrowRight', false); });
    expect(pane().width).toBe(368);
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
