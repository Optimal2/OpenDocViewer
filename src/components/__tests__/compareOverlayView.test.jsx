// @vitest-environment jsdom
// File: src/components/__tests__/compareOverlayView.test.jsx
/**
 * Overlay view of the compare mode (CompareOverlayView): both pages stacked with their own
 * transforms, the top layer's opacity slider (bounds, keyboard), swap, the side panel with one
 * card per layer and its width, the selected layer that the arrow keys and Ctrl+wheel move, the
 * reset of both layers, copy calibration, the mode switch, leave; and every UI string present in
 * both locales.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import CompareOverlayView from '../DocumentViewer/CompareOverlayView.jsx';
import { INITIAL_COMPARE_OVERLAY_STATE, compareOverlayReducer } from '../../utils/compareOverlay.js';
import en from '../../../public/locales/en/common.json';
import sv from '../../../public/locales/sv/common.json';
import overlaySource from '../DocumentViewer/CompareOverlayView.jsx?raw';
import layerSource from '../DocumentViewer/CompareLayerPanel.jsx?raw';
import sidePanelSource from '../DocumentViewer/CompareLayerSidePanel.jsx?raw';
import toolbarSource from '../DocumentToolbar/DocumentToolbar.jsx?raw';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en' },
  }),
}));

// The real renderer needs page assets from the viewer context; the view only wires its props.
vi.mock('../DocumentRender.jsx', async () => {
  const React = await import('react');
  return {
    default: React.forwardRef(function MockRender(props, ref) {
      return React.createElement('div', {
        ref,
        className: 'mock-render',
        'data-page': String(props.pageNumber),
        'data-transform': props.surfaceTransform || '',
        'data-rotation': String(props.imageProperties?.rotation ?? ''),
      });
    }),
  };
});

const IDENTITY = { scale: 1, dx: 0, dy: 0, rotation: 0 };
const IMAGE = { rotation: 0, brightness: 100, contrast: 100 };

/**
 * Render the view with a live overlay state, so slider/swap changes re-render like in the viewer.
 * @param {Object} props
 */
async function renderView(props = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const onTransformAction = vi.fn();
  const onClose = vi.fn();
  let overlay = props.overlay || INITIAL_COMPARE_OVERLAY_STATE;
  const onOverlayAction = vi.fn();
  const base = {
    pageNumberA: 1,
    pageNumberB: 2,
    allPages: [{}, {}],
    zoom: 1,
    setZoom: () => {},
    imagePropertiesA: IMAGE,
    imagePropertiesB: IMAGE,
    transforms: { primary: IDENTITY, compare: IDENTITY },
    onTransformAction,
    onClose,
    ...props,
  };
  const draw = () => root.render(createElement(CompareOverlayView, { ...base, overlay, onOverlayAction }));
  onOverlayAction.mockImplementation((action) => {
    overlay = compareOverlayReducer(overlay, action);
    draw();
  });
  await act(() => draw());
  return {
    container,
    onTransformAction,
    onOverlayAction,
    onClose,
    getOverlay: () => overlay,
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

it('refuses a direct overlay render when fine tuning is disabled', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.__ODV_CONFIG__ = { fineTune: { enabled: false } };
  const { container, cleanup } = await renderView();
  expect(container.querySelector('.compare-overlay-view')).toBeNull();
  await cleanup();
  delete window.__ODV_CONFIG__;
  vi.unstubAllGlobals();
});

/** @param {HTMLElement} container @param {string} label */
function byLabel(container, label) {
  return /** @type {HTMLElement} */ (container.querySelector(`[aria-label="${label}"]`));
}

/** @param {HTMLElement} container @param {(1|2)} number */
function card(container, number) {
  return /** @type {HTMLElement} */ (container.querySelector(`.compare-side-panel [data-odv-layer="${number}"]`));
}

/** Move a range input as a user does: React reads the value from the native input event. */
async function slide(input, value) {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  await act(() => {
    setValue.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const RESET_LAYERS = 'Reset both layers: zoom, rotation, position and color';
const LEAVE = 'Leave the overlay view and return to the compare view';
const SWAP = 'Swap which layer is on top';

/** Image handlers as the viewer gives them (hooks/usePaneImageAdjustments.js). */
function imageHandlers(overrides = {}) {
  return {
    onBrightnessChange: vi.fn(),
    onContrastChange: vi.fn(),
    onGrayscaleChange: vi.fn(),
    onInvertChange: vi.fn(),
    onResetImage: vi.fn(),
    onResetPane: vi.fn(),
    ...overrides,
  };
}

describe('CompareOverlayView', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stacks page A below page B, each with its own transform; B at 50 % by default', async () => {
    const { container, cleanup } = await renderView({
      transforms: { primary: { scale: 1.5, dx: 0, dy: 0, rotation: 0 }, compare: { scale: 1, dx: 4, dy: 0, rotation: 90.5 } },
      imagePropertiesB: { ...IMAGE, rotation: 90 },
    });
    const layerA = container.querySelector('.compare-overlay-layer.is-primary');
    const layerB = container.querySelector('.compare-overlay-layer.is-compare');
    expect(layerA.querySelector('.mock-render').getAttribute('data-page')).toBe('1');
    expect(layerB.querySelector('.mock-render').getAttribute('data-page')).toBe('2');
    expect(layerA.querySelector('.mock-render').getAttribute('data-transform')).toBe('scale(1.5) translate(0px, 0px) rotate(0deg)');
    expect(layerB.querySelector('.mock-render').getAttribute('data-transform')).toBe('scale(1) translate(4px, 0px) rotate(0.5deg)');
    expect(layerB.querySelector('.mock-render').getAttribute('data-rotation')).toBe('90');
    expect(layerB.classList.contains('is-top')).toBe(true);
    expect(layerA.classList.contains('is-top')).toBe(false);
    expect(layerB.style.opacity).toBe('0.5');
    expect(layerA.style.opacity).toBe('1');
    expect(Number(layerB.style.zIndex)).toBeGreaterThan(Number(layerA.style.zIndex));
    await cleanup();
  });

  it('opacity slider: 0–100, default 50; Left/Right 1 %, Shift 10 %, clamped at the bounds', async () => {
    const { container, getOverlay, cleanup } = await renderView();
    const slider = /** @type {HTMLInputElement} */ (container.querySelector('input.compare-overlay-opacity'));
    expect(slider.type).toBe('range');
    expect(slider.min).toBe('0');
    expect(slider.max).toBe('100');
    expect(slider.value).toBe('50');

    expect((await press(slider, 'ArrowRight')).defaultPrevented).toBe(true);
    expect(getOverlay().opacity).toBe(51);
    await press(slider, 'ArrowLeft', { shiftKey: true });
    expect(getOverlay().opacity).toBe(41);
    await press(slider, 'End');
    expect(getOverlay().opacity).toBe(100);
    await press(slider, 'ArrowRight', { shiftKey: true });
    expect(getOverlay().opacity).toBe(100);
    expect(container.querySelector('.compare-overlay-layer.is-compare').style.opacity).toBe('1');
    await press(slider, 'Home');
    await press(slider, 'ArrowLeft');
    expect(getOverlay().opacity).toBe(0);
    expect(container.querySelector('.compare-overlay-layer.is-compare').style.opacity).toBe('0');
    expect(container.querySelector('.compare-overlay-opacity-value').textContent).toBe('0 %');
    await cleanup();
  });

  it('swap puts layer 1 on top and the slider then sets layer 1', async () => {
    const { container, getOverlay, cleanup } = await renderView();
    const marked = () => [1, 2].map((number) => !!card(container, number).querySelector('.compare-layer-top'));
    const opacityGroup = container.querySelector('.compare-overlay-opacity-group');
    expect(marked()).toEqual([false, true]);
    expect(opacityGroup.classList.contains('is-compare')).toBe(true);
    await act(() => byLabel(container, SWAP).click());
    expect(getOverlay().top).toBe('primary');
    expect(marked()).toEqual([true, false]);
    expect(opacityGroup.classList.contains('is-primary')).toBe(true);
    const layerA = container.querySelector('.compare-overlay-layer.is-primary');
    const layerB = container.querySelector('.compare-overlay-layer.is-compare');
    expect(layerA.classList.contains('is-top')).toBe(true);
    expect(layerA.style.opacity).toBe('0.5');
    expect(layerB.style.opacity).toBe('1');
    expect(Number(layerA.style.zIndex)).toBeGreaterThan(Number(layerB.style.zIndex));
    // The slider is now layer 1's: a step changes that layer and leaves layer 2 opaque.
    await press(container.querySelector('input.compare-overlay-opacity'), 'ArrowRight');
    expect(getOverlay().opacity).toBe(51);
    expect(layerA.style.opacity).toBe('0.51');
    expect(layerB.style.opacity).toBe('1');
    await cleanup();
  });

  it('the arrow keys move the selected layer: the one on top at first, then the one picked in the panel', async () => {
    const { container, onTransformAction, cleanup } = await renderView();
    const stage = container.querySelector('.compare-overlay-stage');
    const select = (number) => card(container, number).querySelector('.compare-layer-select');
    expect(select(2).getAttribute('aria-pressed')).toBe('true');
    expect(select(1).getAttribute('aria-pressed')).toBe('false');
    expect(stage.getAttribute('data-odv-selected-layer')).toBe('2');
    // No mode to switch on first: the toolbar has no toggle, and the arrows move the layer at once.
    expect(container.querySelector('.compare-overlay-nudge')).toBeNull();
    expect(container.querySelectorAll('.compare-overlay-toolbar [aria-pressed]')).toHaveLength(0);
    await press(stage, 'ArrowRight');

    await act(() => select(1).click());
    expect(select(1).getAttribute('aria-pressed')).toBe('true');
    expect(select(2).getAttribute('aria-pressed')).toBe('false');
    expect(card(container, 1).classList.contains('is-selected')).toBe(true);
    expect(stage.getAttribute('data-odv-selected-layer')).toBe('1');
    await press(stage, 'ArrowUp', { shiftKey: true });

    // Which layer lies on top is another matter: swapping leaves the selection where it is.
    await act(() => byLabel(container, SWAP).click());
    await act(() => byLabel(container, SWAP).click());
    expect(stage.getAttribute('data-odv-selected-layer')).toBe('1');
    await press(stage, 'ArrowLeft');
    expect(onTransformAction.mock.calls.map((call) => call[0])).toEqual([
      { type: 'nudge', target: 'compare', field: 'dx', delta: 1 },
      { type: 'nudge', target: 'primary', field: 'dy', delta: -10 },
      { type: 'nudge', target: 'primary', field: 'dx', delta: -1 },
    ]);

    // A control that uses the arrows itself keeps them: sliders, the tabs, the panel's edge.
    onTransformAction.mockClear();
    await press(container.querySelector('input.compare-overlay-opacity'), 'ArrowLeft');
    await press(card(container, 1).querySelector('[data-odv-layer-row="zoom"] input[type="range"]'), 'ArrowRight');
    await press(card(container, 1).querySelector('[role="tab"]'), 'ArrowDown');
    await press(container.querySelector('.thumbnail-pane-edge-handle'), 'ArrowUp');
    expect(onTransformAction).not.toHaveBeenCalled();
    await cleanup();
  });

  it('Ctrl+wheel over the stage zooms the selected layer 1 % per notch', async () => {
    const { container, onTransformAction, cleanup } = await renderView();
    const stage = container.querySelector('.compare-overlay-stage');
    const wheel = (deltaY, init = {}) => act(() => {
      stage.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true, ...init }));
    });
    await wheel(-100);
    expect(onTransformAction).not.toHaveBeenCalled();
    await wheel(-100, { ctrlKey: true });
    await act(() => card(container, 1).querySelector('.compare-layer-select').click());
    await wheel(100, { ctrlKey: true });
    expect(onTransformAction.mock.calls.map((call) => call[0])).toEqual([
      { type: 'nudge', target: 'compare', field: 'scale', delta: 0.01 },
      { type: 'nudge', target: 'primary', field: 'scale', delta: -0.01 },
    ]);
    await cleanup();
  });

  it('reset clears both layers and is disabled while neither is adjusted', async () => {
    const neutral = await renderView();
    expect(byLabel(neutral.container, RESET_LAYERS).disabled).toBe(true);
    await neutral.cleanup();

    // The page's own zoom in the ordinary viewer is not this view's to reset.
    const zoomedElsewhere = await renderView({ transforms: { primary: { ...IDENTITY, paneScale: 1.3 }, compare: IDENTITY } });
    expect(byLabel(zoomedElsewhere.container, RESET_LAYERS).disabled).toBe(true);
    await zoomedElsewhere.cleanup();

    const moved = await renderView({ transforms: { primary: IDENTITY, compare: { ...IDENTITY, dx: 4 } } });
    expect(byLabel(moved.container, RESET_LAYERS).disabled).toBe(false);
    await act(() => byLabel(moved.container, RESET_LAYERS).click());
    expect(moved.onTransformAction.mock.calls.map((call) => call[0])).toEqual([
      { type: 'reset', target: 'primary' },
      { type: 'reset', target: 'compare' },
    ]);
    await moved.cleanup();

    // With the viewer's image handlers the reset is each layer's whole reset: layout and image.
    const handlers = imageHandlers();
    const coloured = await renderView({ imagePropertiesA: { ...IMAGE, brightness: 120 }, imageHandlers: handlers });
    await act(() => byLabel(coloured.container, RESET_LAYERS).click());
    expect(handlers.onResetPane.mock.calls).toEqual([['primary'], ['compare']]);
    expect(coloured.onTransformAction).not.toHaveBeenCalled();
    await coloured.cleanup();
  });

  it('Leave and Escape close the view; Escape also from a slider and from a tab', async () => {
    const { container, onClose, cleanup } = await renderView();
    const leave = byLabel(container, LEAVE);
    // Leave is the first control of the toolbar.
    expect(container.querySelector('.compare-overlay-toolbar button')).toBe(leave);
    expect(leave.classList.contains('compare-overlay-close')).toBe(true);
    await act(() => leave.click());
    expect(onClose).toHaveBeenCalledTimes(1);
    await press(container.querySelector('.compare-overlay-stage'), 'Escape');
    expect(onClose).toHaveBeenCalledTimes(2);
    await press(card(container, 1).querySelector('[data-odv-layer-row="rotation"] input[type="range"]'), 'Escape');
    expect(onClose).toHaveBeenCalledTimes(3);
    await press(card(container, 2).querySelector('[role="tab"]'), 'Escape');
    expect(onClose).toHaveBeenCalledTimes(4);
    // A text field keeps Escape: it undoes what was typed.
    await press(card(container, 1).querySelector('[data-odv-layer-row="zoom"] input:not([type="range"])'), 'Escape');
    expect(onClose).toHaveBeenCalledTimes(4);
    await cleanup();
  });

  it('the side panel has one card per layer, each writing its own page', async () => {
    const { container, onTransformAction, cleanup } = await renderView();
    expect(container.querySelectorAll('.compare-side-panel .compare-layer-card')).toHaveLength(2);
    // The toolbar is the one row above the panel and the stage.
    expect([...container.querySelector('.compare-overlay-view').children].map((node) => node.className)).toEqual([
      'toolbar compare-overlay-toolbar',
      'compare-overlay-body',
    ]);
    expect(card(container, 1).querySelector('.compare-layer-name').textContent).toBe('Layer 1');
    expect(card(container, 1).querySelector('.compare-layer-page').textContent).toBe('page 1');
    expect(card(container, 2).querySelector('.compare-layer-name').textContent).toBe('Layer 2');
    expect(card(container, 2).querySelector('.compare-layer-page').textContent).toBe('page 2');
    expect(card(container, 1).classList.contains('is-primary')).toBe(true);
    expect(card(container, 2).classList.contains('is-compare')).toBe(true);

    await act(() => byLabel(card(container, 2), 'Rotate right 90°').click());
    await slide(card(container, 1).querySelector('[data-odv-layer-row="zoom"] input[type="range"]'), 125);
    expect(onTransformAction.mock.calls.map((call) => call[0])).toEqual([
      { type: 'rotate', target: 'compare', delta: 90 },
      { type: 'set', target: 'primary', transform: { scale: 1.25 } },
    ]);
    await cleanup();
  });

  it('the side panel keeps a width of its own: the default, hidden from its edge and shown again', async () => {
    const { container, cleanup } = await renderView();
    const panel = () => /** @type {HTMLElement} */ (container.querySelector('.compare-side-panel'));
    const handle = () => /** @type {HTMLElement} */ (container.querySelector('.thumbnail-pane-edge-handle'));
    expect(panel().style.width).toBe('320px');
    expect(handle().getAttribute('aria-label')).toBe('Layer panel width');
    expect(handle().getAttribute('aria-valuenow')).toBe('320');
    await press(handle(), 'ArrowRight');
    expect(panel().style.width).toBe('336px');
    await press(handle(), 'Enter');
    expect(panel()).toBeNull();
    expect(handle().getAttribute('aria-valuenow')).toBe('0');
    // The stage and the toolbar stay; the pages are still there to look at.
    expect(container.querySelector('.compare-overlay-stage')).not.toBeNull();
    await act(() => byLabel(container, 'Show the layer panel').click());
    expect(panel().style.width).toBe('336px');
    await cleanup();
  });

  it('the side panel takes the caller\'s width state when it is given one', async () => {
    const edge = { onDragStart: vi.fn(), onDrag: vi.fn(), onDragEnd: vi.fn(), onKey: vi.fn(() => true), onResetWidth: vi.fn(), onShow: vi.fn() };
    const shown = await renderView({ sidePanel: { width: 360, collapseHint: true, edge } });
    const panel = shown.container.querySelector('.compare-side-panel');
    expect(panel.style.width).toBe('360px');
    // A drag that will hide the panel if it goes on dims it, as the thumbnail pane.
    expect(panel.classList.contains('is-collapse-hint')).toBe(true);
    await press(shown.container.querySelector('.thumbnail-pane-edge-handle'), 'ArrowLeft', { shiftKey: true });
    expect(edge.onKey).toHaveBeenCalledWith('ArrowLeft', true);
    await shown.cleanup();

    const hidden = await renderView({ sidePanel: { width: 0, collapseHint: false, edge } });
    expect(hidden.container.querySelector('.compare-side-panel')).toBeNull();
    await act(() => byLabel(hidden.container, 'Show the layer panel').click());
    expect(edge.onShow).toHaveBeenCalledTimes(1);
    await hidden.cleanup();
  });

  it('copy calibration writes { version, A, B } JSON with each page\'s image adjustment and reports it', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { ...window.navigator, clipboard: { writeText } });
    const { container, cleanup } = await renderView({
      transforms: { primary: { scale: 1.25, dx: 3, dy: -2, rotation: 0.5 }, compare: IDENTITY },
      imagePropertiesB: { rotation: 0, brightness: 130, contrast: 70, grayscale: 40, invert: true },
    });
    await act(async () => { byLabel(container, 'Copy the calibration as JSON (for support)').click(); });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(JSON.parse(writeText.mock.calls[0][0])).toEqual({
      version: 2,
      A: { scale: 1.25, dx: 3, dy: -2, rotation: 0.5, brightness: 100, contrast: 100, grayscale: 0, invert: false },
      B: { ...IDENTITY, brightness: 130, contrast: 70, grayscale: 40, invert: true },
    });
    expect(container.querySelector('.compare-overlay-status').textContent).toBe('Calibration copied');
    await cleanup();
  });

  it('copy calibration reports a failure when the clipboard is unavailable', async () => {
    vi.stubGlobal('navigator', { ...window.navigator, clipboard: undefined });
    const { container, cleanup } = await renderView();
    await act(async () => { byLabel(container, 'Copy the calibration as JSON (for support)').click(); });
    expect(container.querySelector('.compare-overlay-status').textContent).toBe('Could not copy the calibration');
    await cleanup();
  });
});

describe('CompareOverlayView availability gating', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });

  afterEach(() => {
    delete window.__ODV_CONFIG__;
    vi.unstubAllGlobals();
  });

  it('shows the mode switch by default: this view pressed, the curtain view one click away', async () => {
    const onOpenCurtain = vi.fn();
    const { container, cleanup } = await renderView({ onOpenCurtain });
    const options = [...container.querySelectorAll('.compare-view-mode .compare-view-mode-option')];
    expect(options.map((option) => [option.textContent, option.getAttribute('aria-pressed')])).toEqual([
      ['Transparency', 'true'],
      ['Curtain', 'false'],
    ]);
    const curtain = container.querySelector('.compare-overlay-curtain');
    expect(curtain).toBe(options[1]);
    expect(curtain.getAttribute('aria-label')).toBe('Curtain: show the calibrated pages with a draggable border');
    await act(() => options[0].click());
    expect(onOpenCurtain).not.toHaveBeenCalled();
    await act(() => curtain.click());
    expect(onOpenCurtain).toHaveBeenCalledTimes(1);
    await cleanup();
  });

  it('the toolbar starts as the curtain view\'s does, and the view\'s own controls follow the mode switch', async () => {
    const NAMES = ['compare-view-leave', 'compare-overlay-reset', 'compare-overlay-print', 'separator', 'compare-view-mode',
      'compare-overlay-swap', 'compare-overlay-copy', 'compare-overlay-opacity-group'];
    const kindsOf = (root) => [...root.querySelector('.compare-overlay-toolbar').children]
      .map((child) => NAMES.find((name) => child.classList.contains(name))).filter(Boolean);
    const { container, cleanup } = await renderView({ onOpenCurtain: () => {}, onPrint: () => {} });
    // Leave, reset and the switch come first, as in the curtain view, so the switch stands in
    // the same place in both. Print, swap, copy and the slider come after it.
    expect(kindsOf(container)).toEqual([
      'compare-view-leave', 'compare-overlay-reset', 'separator', 'compare-view-mode',
      'separator', 'compare-overlay-print', 'compare-overlay-swap', 'compare-overlay-copy', 'compare-overlay-opacity-group',
    ]);
    // Print is hidden by a setting of this view's own. What stands before the switch is the
    // same without it, so the switch is where the curtain view has it whatever the two say.
    const before = (kinds) => kinds.slice(0, kinds.indexOf('compare-view-mode'));
    const withoutPrint = await renderView({ onOpenCurtain: () => {} });
    expect(kindsOf(withoutPrint.container)).not.toContain('compare-overlay-print');
    expect(before(kindsOf(withoutPrint.container))).toEqual(before(kindsOf(container)));
    expect(before(kindsOf(container))).toEqual(['compare-view-leave', 'compare-overlay-reset', 'separator']);
    await withoutPrint.cleanup();
    // Each option reserves the width of its own text written heavier.
    for (const option of container.querySelectorAll('.compare-view-mode-option')) {
      expect(option.getAttribute('data-label')).toBe(option.textContent);
    }
    await cleanup();
  });

  it('has no mode switch without a way to open the curtain view', async () => {
    const { container, cleanup } = await renderView();
    expect(container.querySelector('.compare-view-mode')).toBeNull();
    await cleanup();
  });

  it('does not render the curtain entry when compare.curtain.enabled is false', async () => {
    window.__ODV_CONFIG__ = { compare: { curtain: { enabled: false } } };
    const { container, cleanup } = await renderView({ onOpenCurtain: () => {} });
    expect(container.querySelector('.compare-overlay-curtain')).toBeNull();
    expect(container.querySelector('.compare-curtain-button')).toBeNull();
    // A switch with one option is no switch.
    expect(container.querySelector('.compare-view-mode')).toBeNull();
    await cleanup();
  });

  it('keeps the curtain entry for a non-boolean compare.curtain.enabled', async () => {
    window.__ODV_CONFIG__ = { compare: { curtain: { enabled: 'false' } } };
    const { container, cleanup } = await renderView({ onOpenCurtain: () => {} });
    expect(container.querySelector('.compare-overlay-curtain')).not.toBeNull();
    await cleanup();
  });

  it('gates the compare-toolbar entries on their own switch, never the compare button', () => {
    expect(toolbarSource).toMatch(/showCompareOverlayEntry\s*=\s*canOpenCompareOverlay\s*&&\s*isCompareOverlayEnabled\(\)/);
    expect(toolbarSource).toMatch(/showCompareCurtainEntry\s*=\s*canOpenCompareOverlay\s*&&\s*isCompareCurtainEnabled\(\)/);
    expect(toolbarSource).toMatch(/\{showCompareOverlayEntry \? \(\s*<button[\s\S]*?compare-overlay-button/);
    expect(toolbarSource).toMatch(/\{showCompareCurtainEntry \? \(\s*<CompareCurtainButton/);
    // The compare button itself stays unconditional.
    expect(toolbarSource).toMatch(/\{\/\* Compare mode \*\/\}\s*<button/);
  });
});

describe('overlay view strings', () => {
  const source = overlaySource + layerSource + sidePanelSource + toolbarSource;
  const keys = [...new Set([...source.matchAll(/t\('((?:compareOverlay|toolbar\.compareOverlay)\.[\w.]+)'/g)].map((m) => m[1]))];

  /** @param {Object} resources @param {string} key */
  const lookup = (resources, key) => key.split('.').reduce((node, part) => (node ? node[part] : undefined), resources);

  it('every compareOverlay key used in the code exists in English and Swedish', () => {
    expect(keys.length).toBeGreaterThan(25);
    expect(keys).toContain('toolbar.compareOverlay.open');
    for (const key of keys) {
      expect(typeof lookup(en, key), `en: ${key}`).toBe('string');
      expect(typeof lookup(sv, key), `sv: ${key}`).toBe('string');
      expect(lookup(sv, key), `sv differs from en: ${key}`).not.toBe('');
    }
  });

  it('no compareOverlay string is left without a use', () => {
    const used = new Set(keys.filter((key) => key.startsWith('compareOverlay.')).map((key) => key.slice('compareOverlay.'.length)));
    // The two layer names are picked by number, in one call.
    expect(layerSource).toMatch(/number === 1 \? 'compareOverlay\.layer1' : 'compareOverlay\.layer2'/);
    used.add('layer2');
    expect(Object.keys(en.compareOverlay).filter((key) => !used.has(key))).toEqual([]);
    expect(Object.keys(sv.compareOverlay).sort()).toEqual(Object.keys(en.compareOverlay).sort());
  });
});

describe('CompareOverlayView print button', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });
  afterEach(() => {
    delete window.__ODV_CONFIG__;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('is absent without a print handler', async () => {
    const { container, cleanup } = await renderView();
    expect(container.querySelector('.compare-overlay-print')).toBeNull();
    await cleanup();
  });

  it('hands the shared pipeline both pages and the CURRENT view state, including zoom and stage', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      /** @type {DOMRect} */ ({ x: 0, y: 0, top: 0, left: 0, right: 640, bottom: 480, width: 640, height: 480, toJSON: () => ({}) })
    );
    const onPrint = vi.fn();
    const transforms = { primary: IDENTITY, compare: { scale: 1.1, dx: 3, dy: -1, rotation: 0.4 } };
    const { container, cleanup } = await renderView({ onPrint, zoom: 1.5, transforms });
    const button = byLabel(container, 'Print the overlay view as one page');
    expect(button.classList.contains('compare-overlay-print')).toBe(true);
    expect(button.getAttribute('title')).toBe('Print the overlay view as one page');
    // An icon alone: the name is the tooltip and the accessible name.
    expect(button.textContent).toBe('print');

    // The slider moves after the button rendered: the print reads the state at print time.
    await press(container.querySelector('.compare-overlay-opacity'), 'ArrowLeft', { shiftKey: true });
    await act(() => { button.click(); });
    expect(onPrint).toHaveBeenCalledTimes(1);
    const target = onPrint.mock.calls[0][0];
    expect(target.view).toBe('overlay');
    expect(target.primaryRenderRef.current.getAttribute('data-page')).toBe('1');
    expect(target.compareRenderRef.current.getAttribute('data-page')).toBe('2');
    expect(target.getView()).toEqual({ opacity: 40, top: 'compare', transforms, zoom: 1.5, stage: { width: 640, height: 480 } });
    await cleanup();
  });

  it('is absent when compare.overlay.print.enabled is false; disabled while printing is unavailable', async () => {
    window.__ODV_CONFIG__ = { compare: { overlay: { print: { enabled: false } } } };
    const hidden = await renderView({ onPrint: () => {} });
    expect(hidden.container.querySelector('.compare-overlay-print')).toBeNull();
    await hidden.cleanup();

    delete window.__ODV_CONFIG__;
    const onPrint = vi.fn();
    const busy = await renderView({ onPrint, printDisabled: true });
    const button = /** @type {HTMLButtonElement} */ (busy.container.querySelector('.compare-overlay-print'));
    expect(button.disabled).toBe(true);
    await act(() => { button.click(); });
    expect(onPrint).not.toHaveBeenCalled();
    await busy.cleanup();
  });
});
