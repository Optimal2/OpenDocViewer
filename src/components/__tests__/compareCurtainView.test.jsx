// @vitest-environment jsdom
// File: src/components/__tests__/compareCurtainView.test.jsx
/**
 * Curtain view of the compare mode (CompareCurtainView): both calibrated pages in one coordinate
 * space, page B clipped to one side of a draggable border; one Horizontal/Vertical toggle, the
 * border (drag, arrow keys 1 %/Shift 10 %), side labels and Leave/Escape; and the overlay view's
 * shell: the toolbar with Leave first, the side panel with the view's own controls (the mode
 * switch and the direction of the border) and one card per layer, the selected layer that the
 * arrow keys, Ctrl+wheel and a drag of the stage move, and the
 * reset of both layers. Also: Escape from the overlay view's opacity slider, the compare-toolbar
 * entry button, and every string in both locales.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import CompareCurtainView from '../DocumentViewer/CompareCurtainView.jsx';
import CompareOverlayView from '../DocumentViewer/CompareOverlayView.jsx';
import CompareCurtainButton from '../DocumentViewer/CompareCurtainButton.jsx';
import buttonSource from '../DocumentViewer/CompareCurtainButton.jsx?raw';
import { elementAttributeBlock } from './toolbarAttributeBlock.js';
import { INITIAL_COMPARE_OVERLAY_STATE } from '../../utils/compareOverlay.js';
import { canonicalClipPath } from './cssValueSerialization.js';
import en from '../../../public/locales/en/common.json';
import sv from '../../../public/locales/sv/common.json';
import curtainSource from '../DocumentViewer/CompareCurtainView.jsx?raw';
import overlaySource from '../DocumentViewer/CompareOverlayView.jsx?raw';
import sidePanelSource from '../DocumentViewer/CompareLayerSidePanel.jsx?raw';
import toolbarSource from '../DocumentToolbar/DocumentToolbar.jsx?raw';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => {
      const text = (options && options.defaultValue) || key;
      return options && options.page != null ? text.replace('{page}', String(options.page)) : text;
    },
    i18n: { language: 'en' },
  }),
}));

const renders = { count: 0 };

vi.mock('../DocumentRender.jsx', async () => {
  const React = await import('react');
  return {
    default: React.forwardRef(function MockRender(props, ref) {
      renders.count += 1;
      // The page's stage is what a drag of the view's stage writes its transform to.
      return React.createElement('div', {
        ref,
        className: 'mock-render',
        'data-page': String(props.pageNumber),
        'data-transform': props.surfaceTransform || '',
      }, React.createElement('div', { className: 'document-render-container' }));
    }),
  };
});

const IDENTITY = { scale: 1, dx: 0, dy: 0, rotation: 0 };
const IMAGE = { rotation: 0, brightness: 100, contrast: 100 };

/** @param {Object} props */
async function renderCurtain(props = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const onClose = vi.fn();
  const onTransformAction = vi.fn();
  const base = {
    pageNumberA: 3,
    pageNumberB: 7,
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
  await act(() => root.render(createElement(CompareCurtainView, base)));
  return {
    container,
    onClose,
    onTransformAction,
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

/** jsdom has no PointerEvent: a MouseEvent with pointer fields is what React reads. */
async function pointer(element, type, init = {}) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...init });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  Object.defineProperty(event, 'isPrimary', { value: true });
  await act(() => { element.dispatchEvent(event); });
  return event;
}

const layerB = (container) => /** @type {HTMLElement} */ (container.querySelector('.compare-curtain-layer.is-compare'));
const handle = (container) => /** @type {HTMLElement} */ (container.querySelector('.compare-curtain-handle'));
const stageOf = (container) => /** @type {HTMLElement} */ (container.querySelector('.compare-curtain-stage'));
const card = (container, number) => /** @type {HTMLElement} */ (
  container.querySelector(`.compare-side-panel .compare-layer-card[data-odv-layer="${number}"]`)
);
const modeButton = (container, label) => /** @type {HTMLButtonElement} */ (
  [...container.querySelectorAll('.compare-curtain-mode button')].find((button) => button.textContent === label)
);

describe('CompareCurtainView', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    renders.count = 0;
  });
  afterEach(() => {
    delete window.__ODV_CONFIG__;
    vi.unstubAllGlobals();
  });

  it('refuses a direct render when the master capability is false', async () => {
    window.__ODV_CONFIG__ = { fineTune: { enabled: false } };
    const { container, cleanup } = await renderCurtain();
    expect(container.querySelector('.compare-curtain-view')).toBeNull();
    await cleanup();
    delete window.__ODV_CONFIG__;
  });

  it('draws page A below and page B above, each with its calibrated transform; B clipped at 50 %', async () => {
    const { container, cleanup } = await renderCurtain({
      transforms: { primary: { scale: 1.5, dx: 0, dy: 0, rotation: 0 }, compare: { scale: 1, dx: 4, dy: 0, rotation: 0.5 } },
    });
    const layerA = container.querySelector('.compare-curtain-layer.is-primary');
    expect(layerA.querySelector('.mock-render').getAttribute('data-page')).toBe('3');
    expect(layerB(container).querySelector('.mock-render').getAttribute('data-page')).toBe('7');
    expect(layerA.querySelector('.mock-render').getAttribute('data-transform')).toBe('scale(1.5) translate(0px, 0px) rotate(0deg)');
    expect(layerB(container).querySelector('.mock-render').getAttribute('data-transform')).toBe('scale(1) translate(4px, 0px) rotate(0.5deg)');
    expect(Number(layerB(container).style.zIndex)).toBeGreaterThan(Number(layerA.style.zIndex));
    expect(layerB(container).style.clipPath).toBe(canonicalClipPath('inset(0% 0% 0% 50%)'));
    expect(handle(container).style.left).toBe('50%');
    await cleanup();
  });

  it('labels which page is on which side, with page numbers', async () => {
    const { container, cleanup } = await renderCurtain();
    expect(container.querySelector('.compare-curtain-label.is-primary').textContent).toBe('A · page 3');
    expect(container.querySelector('.compare-curtain-label.is-compare').textContent).toBe('B · page 7');
    await cleanup();
  });

  it('has the overlay view\'s toolbar: Leave first, then reset; the direction of the border stands in the side panel', async () => {
    const { container, cleanup } = await renderCurtain();
    const toolbar = container.querySelector('.compare-curtain-toolbar');
    const controls = [...toolbar.querySelectorAll('button, input, select, textarea')];
    // Icons alone, each with its name as tooltip and accessible name.
    expect(controls.map((control) => control.textContent)).toEqual(['exit_to_app', 'restart_alt']);
    expect(controls.map((control) => control.getAttribute('aria-label'))).toEqual([
      'Leave the curtain view and return to the compare view',
      'Reset both layers: zoom, rotation, position and color',
    ]);
    for (const control of controls) expect(control.getAttribute('title')).toBe(control.getAttribute('aria-label'));
    // Leave is the red one, as in the overlay view.
    expect(controls[0].classList.contains('compare-view-leave')).toBe(true);

    // The direction is a switch written out, as the mode switch is: its text is its name.
    const direction = container.querySelector('.compare-mode-card .compare-curtain-mode');
    expect(direction.getAttribute('role')).toBe('group');
    expect(direction.getAttribute('aria-label')).toBe('Direction of the border');
    expect(direction.classList.contains('compare-switch')).toBe(true);
    const options = [...direction.querySelectorAll('button')];
    expect(options.map((option) => option.textContent)).toEqual(['Horizontal', 'Vertical']);
    expect(options.every((option) => option.classList.contains('compare-switch-option'))).toBe(true);
    expect(options.map((option) => option.getAttribute('aria-label'))).toEqual([null, null]);
    expect(options.map((option) => option.getAttribute('data-label'))).toEqual(['Horizontal', 'Vertical']);
    expect(modeButton(container, 'Vertical').getAttribute('aria-pressed')).toBe('true');
    expect(modeButton(container, 'Horizontal').getAttribute('aria-pressed')).toBe('false');
    // Its row is the switch alone, with neither icon nor name: the two options say what it is.
    const row = direction.closest('.compare-mode-row');
    expect([...row.children]).toEqual([direction]);
    expect(row.textContent).toBe('HorizontalVertical');
    expect(row.querySelector('.material-icons')).toBeNull();
    // No mode switch without an overlay view to switch to: the card holds the direction alone.
    expect(container.querySelector('.compare-view-mode')).toBeNull();
    expect([...container.querySelector('.compare-mode-card').children]).toEqual([row]);
    await cleanup();
  });

  it('the mode switch shows this view pressed and the overlay view one click away', async () => {
    const onOpenOverlay = vi.fn();
    const { container, cleanup } = await renderCurtain({ onOpenOverlay });
    const options = [...container.querySelectorAll('.compare-view-mode .compare-view-mode-option')];
    expect(options.map((option) => option.textContent)).toEqual(['Transparency', 'Curtain']);
    expect(options.map((option) => option.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    expect(options[0].getAttribute('aria-label')).toBe('Overlay the two pages (transparency)');
    expect(options[0].classList.contains('compare-curtain-overlay')).toBe(true);
    // The switch is the first thing in the side panel, not a part of the toolbar.
    expect(options[0].closest('.compare-mode-card')).toBe(container.querySelector('.compare-side-panel').firstElementChild);
    expect(container.querySelector('.compare-curtain-toolbar .compare-view-mode')).toBeNull();
    await act(() => options[1].click());
    expect(onOpenOverlay).not.toHaveBeenCalled();
    await act(() => options[0].click());
    expect(onOpenOverlay).toHaveBeenCalledTimes(1);
    await cleanup();
  });

  it('the toolbar holds leave, reset and print; the switch and the direction stand first in the side panel', async () => {
    const NAMES = ['compare-view-leave', 'compare-curtain-reset', 'compare-curtain-print', 'separator', 'compare-view-mode',
      'compare-curtain-mode'];
    const kindsOf = (root) => [...root.querySelector('.compare-curtain-toolbar').children]
      .map((child) => NAMES.find((name) => child.classList.contains(name))).filter(Boolean);
    const firstClasses = (node) => [...node.children].map((child) => child.className.split(' ')[0]);
    const { container, cleanup } = await renderCurtain({ onOpenOverlay: () => {}, onPrint: () => {} });
    expect(kindsOf(container)).toEqual(['compare-view-leave', 'compare-curtain-reset', 'compare-curtain-print']);
    expect(firstClasses(container.querySelector('.compare-side-panel'))).toEqual(['compare-mode-card', 'compare-layer-card', 'compare-layer-card']);
    const modeCard = container.querySelector('.compare-mode-card');
    expect(modeCard.getAttribute('data-odv-compare-view')).toBe('curtain');
    // The switch first, then the view's own control: the same two places as in the overlay view.
    expect(firstClasses(modeCard)).toEqual(['compare-switch', 'compare-mode-row']);
    expect(modeCard.querySelector('.compare-mode-row .compare-curtain-mode')).not.toBeNull();
    // Each option reserves the width of its own text written heavier.
    for (const option of container.querySelectorAll('.compare-switch-option')) {
      expect(option.getAttribute('data-label')).toBe(option.textContent);
    }
    await cleanup();
  });

  it('has no mode switch when compare.overlay.enabled is false', async () => {
    window.__ODV_CONFIG__ = { compare: { overlay: { enabled: false } } };
    const { container, cleanup } = await renderCurtain({ onOpenOverlay: () => {} });
    expect(container.querySelector('.compare-curtain-view')).not.toBeNull();
    expect(container.querySelector('.compare-view-mode')).toBeNull();
    // The direction of the border is still there.
    expect(container.querySelectorAll('.compare-mode-card .compare-curtain-mode button')).toHaveLength(2);
    await cleanup();
  });

  it('the toolbar ends with the caller\'s end group, after a spacer', async () => {
    const { container, cleanup } = await renderCurtain({
      onOpenOverlay: () => {},
      toolbarEnd: createElement('div', { className: 'toolbar-end-actions' }),
    });
    const children = [...container.querySelector('.compare-curtain-toolbar').children].map((node) => node.className);
    expect(children.slice(-2)).toEqual(['toolbar-spacer', 'toolbar-end-actions']);
    await cleanup();
  });

  it('the side panel has one card per layer, each writing its own page; nothing stands above the stage', async () => {
    const { container, onTransformAction, cleanup } = await renderCurtain({
      transforms: { primary: IDENTITY, compare: { scale: 1, dx: 4, dy: 0, rotation: 0 } },
    });
    expect([...container.querySelector('.compare-curtain-view').children].map((node) => node.className)).toEqual([
      'toolbar compare-curtain-toolbar',
      'compare-overlay-body',
    ]);
    expect(container.querySelectorAll('.compare-side-panel .compare-layer-card')).toHaveLength(2);
    expect(card(container, 1).textContent).toContain('page 3');
    expect(card(container, 2).textContent).toContain('page 7');
    // Page B always lies above page A here, so no card is marked as the one on top.
    expect(container.querySelector('.compare-layer-top')).toBeNull();
    // The body row is the overlay view's: panel, edge, stage.
    const body = container.querySelector('.compare-overlay-body');
    expect([...body.children].map((node) => node.className.split(' ')[0])).toEqual(['compare-side-panel', 'thumbnail-pane-edge', 'compare-curtain-stage']);

    await act(() => card(container, 1).querySelector('[data-odv-layer-step="rotate-left"]').click());
    expect(onTransformAction).toHaveBeenLastCalledWith({ type: 'rotate', target: 'primary', delta: -90 });
    await cleanup();
  });

  it('the side panel takes the caller\'s width state when it is given one', async () => {
    const edge = { onDragStart: () => {}, onDrag: () => {}, onDragEnd: () => {}, onKey: () => {}, onResetWidth: () => {}, onShow: () => {} };
    const { container, cleanup } = await renderCurtain({ sidePanel: { width: 400, collapseHint: false, edge } });
    expect(container.querySelector('.compare-side-panel').style.width).toBe('400px');
    await cleanup();
  });

  it('the arrow keys move the selected layer from the stage, and the border from the border', async () => {
    const { container, onTransformAction, cleanup } = await renderCurtain();
    // Layer 2 (page B, above) is selected when the view opens, and the border has focus.
    expect(stageOf(container).getAttribute('data-odv-selected-layer')).toBe('2');
    expect(document.activeElement).toBe(handle(container));

    await press(handle(container), 'ArrowRight');
    expect(handle(container).getAttribute('aria-valuenow')).toBe('51');
    expect(onTransformAction).not.toHaveBeenCalled();

    await press(stageOf(container), 'ArrowRight');
    expect(onTransformAction).toHaveBeenLastCalledWith({ type: 'nudge', target: 'compare', field: 'dx', delta: 1 });
    expect(handle(container).getAttribute('aria-valuenow')).toBe('51');

    await act(() => card(container, 1).querySelector('.compare-layer-select').click());
    expect(stageOf(container).getAttribute('data-odv-selected-layer')).toBe('1');
    await press(stageOf(container), 'ArrowUp', { shiftKey: true });
    expect(onTransformAction).toHaveBeenLastCalledWith({ type: 'nudge', target: 'primary', field: 'dy', delta: -10 });
    await cleanup();
  });

  it('the arrow keys leave the layer alone while a menu of the toolbar is open', async () => {
    // The help menu keeps the focus on the button that opened it (HelpMenuButton.jsx).
    const { container, onTransformAction, cleanup } = await renderCurtain({
      toolbarEnd: createElement('div', { className: 'toolbar-end-actions' },
        createElement('button', { type: 'button', 'aria-haspopup': 'menu', 'aria-expanded': 'true', className: 'menu-opener' }),
        createElement('div', { role: 'menu' },
          createElement('button', { type: 'button', role: 'menuitem', className: 'menu-item' }))),
    });
    const opener = container.querySelector('.menu-opener');
    await press(opener, 'ArrowRight');
    await press(container.querySelector('.menu-item'), 'ArrowDown');
    expect(onTransformAction).not.toHaveBeenCalled();
    // Closed, the same button is an ordinary one, and the arrows move the selected layer again.
    opener.setAttribute('aria-expanded', 'false');
    await press(opener, 'ArrowRight');
    expect(onTransformAction).toHaveBeenLastCalledWith({ type: 'nudge', target: 'compare', field: 'dx', delta: 1 });
    await cleanup();
  });

  it('Ctrl+wheel over the stage zooms the selected layer 1 % per notch', async () => {
    const { container, onTransformAction, cleanup } = await renderCurtain();
    const wheel = new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true });
    await act(() => { stageOf(container).dispatchEvent(wheel); });
    expect(wheel.defaultPrevented).toBe(true);
    expect(onTransformAction).toHaveBeenLastCalledWith({ type: 'nudge', target: 'compare', field: 'scale', delta: 0.01 });
    // Without Ctrl the wheel is not the view's.
    onTransformAction.mockClear();
    await act(() => { stageOf(container).dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true })); });
    expect(onTransformAction).not.toHaveBeenCalled();
    await cleanup();
  });

  it('dragging the stage moves the selected layer and commits on release; a press on the border does not', async () => {
    const { container, onTransformAction, cleanup } = await renderCurtain({
      transforms: { primary: IDENTITY, compare: { scale: 2, dx: 10, dy: 0, rotation: 0 } },
    });
    const stage = stageOf(container);
    const before = renders.count;
    await pointer(stage, 'pointerdown', { clientX: 100, clientY: 100 });
    // Under the threshold nothing moves.
    await pointer(stage, 'pointermove', { clientX: 101, clientY: 101 });
    expect(stage.classList.contains('is-dragging')).toBe(false);
    await pointer(stage, 'pointermove', { clientX: 140, clientY: 80 });
    expect(stage.classList.contains('is-dragging')).toBe(true);
    // 40 px on screen is 20 px of the page at scale 2; written straight to the page's stage.
    expect(layerB(container).querySelector('.document-render-container').style.transform).toBe('scale(2) translate(30px, -10px) rotate(0deg)');
    expect(onTransformAction).not.toHaveBeenCalled();
    await pointer(stage, 'pointerup', { clientX: 140, clientY: 80 });
    expect(onTransformAction).toHaveBeenCalledTimes(1);
    expect(onTransformAction).toHaveBeenLastCalledWith({ type: 'set', target: 'compare', transform: { dx: 30, dy: -10 } });
    expect(stage.classList.contains('is-dragging')).toBe(false);
    expect(renders.count).toBe(before);

    // The border is pressed and dragged as before: the layer stays, and the border takes the focus.
    onTransformAction.mockClear();
    stage.getBoundingClientRect = () => /** @type {DOMRect} */ ({ left: 0, top: 0, width: 400, height: 300, right: 400, bottom: 300, x: 0, y: 0 });
    stage.focus();
    await pointer(handle(container), 'pointerdown', { clientX: 200, clientY: 10 });
    expect(document.activeElement).toBe(handle(container));
    await pointer(handle(container), 'pointermove', { clientX: 100, clientY: 10 });
    await pointer(handle(container), 'pointerup', { clientX: 100, clientY: 10 });
    expect(handle(container).getAttribute('aria-valuenow')).toBe('25');
    expect(onTransformAction).not.toHaveBeenCalled();
    await cleanup();
  });

  it('reset clears both layers and is disabled while neither is adjusted', async () => {
    const neutral = await renderCurtain();
    expect(neutral.container.querySelector('.compare-curtain-reset').disabled).toBe(true);
    await neutral.cleanup();

    const moved = await renderCurtain({ transforms: { primary: IDENTITY, compare: { scale: 1, dx: 4, dy: 0, rotation: 0 } } });
    const reset = moved.container.querySelector('.compare-curtain-reset');
    expect(reset.disabled).toBe(false);
    await act(() => reset.click());
    expect(moved.onTransformAction.mock.calls).toEqual([[{ type: 'reset', target: 'primary' }], [{ type: 'reset', target: 'compare' }]]);
    await moved.cleanup();

    // With the viewer's image handlers the reset of a layer is theirs: layout and color in one.
    const onResetPane = vi.fn();
    const imageHandlers = {
      onBrightnessChange: () => {}, onContrastChange: () => {}, onGrayscaleChange: () => {}, onInvertChange: () => {},
      onResetImage: () => {}, onResetPane,
    };
    const toned = await renderCurtain({ imagePropertiesB: { ...IMAGE, brightness: 120 }, imageHandlers });
    await act(() => toned.container.querySelector('.compare-curtain-reset').click());
    expect(onResetPane.mock.calls).toEqual([['primary'], ['compare']]);
    expect(toned.onTransformAction).not.toHaveBeenCalled();
    await toned.cleanup();
  });

  it('horizontal mode: horizontal line, B below it; each mode remembers its own position', async () => {
    const { container, cleanup } = await renderCurtain();
    await press(handle(container), 'ArrowLeft', { shiftKey: true });
    expect(layerB(container).style.clipPath).toBe(canonicalClipPath('inset(0% 0% 0% 40%)'));

    await act(() => modeButton(container, 'Horizontal').click());
    expect(modeButton(container, 'Horizontal').getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('.compare-curtain-stage').classList.contains('is-horizontal')).toBe(true);
    expect(layerB(container).style.clipPath).toBe(canonicalClipPath('inset(50% 0% 0% 0%)'));
    expect(handle(container).style.top).toBe('50%');
    expect(handle(container).getAttribute('aria-orientation')).toBe('vertical');
    await press(handle(container), 'ArrowDown');
    expect(layerB(container).style.clipPath).toBe(canonicalClipPath('inset(51% 0% 0% 0%)'));

    await act(() => modeButton(container, 'Vertical').click());
    expect(layerB(container).style.clipPath).toBe(canonicalClipPath('inset(0% 0% 0% 40%)'));
    expect(handle(container).getAttribute('aria-orientation')).toBe('horizontal');
    await act(() => modeButton(container, 'Horizontal').click());
    expect(layerB(container).style.clipPath).toBe(canonicalClipPath('inset(51% 0% 0% 0%)'));
    await cleanup();
  });

  it('keyboard: arrows 1 %, Shift 10 %, clamped at 0 % and 100 %', async () => {
    const { container, cleanup } = await renderCurtain();
    const border = handle(container);
    expect(border.getAttribute('role')).toBe('slider');
    expect(border.tabIndex).toBe(0);
    expect((await press(border, 'ArrowRight')).defaultPrevented).toBe(true);
    expect(border.getAttribute('aria-valuenow')).toBe('51');
    await press(border, 'ArrowLeft', { shiftKey: true });
    expect(border.getAttribute('aria-valuenow')).toBe('41');
    for (let i = 0; i < 6; i += 1) await press(border, 'ArrowRight', { shiftKey: true });
    expect(border.getAttribute('aria-valuenow')).toBe('100');
    expect(layerB(container).style.clipPath).toBe(canonicalClipPath('inset(0% 0% 0% 100%)'));
    for (let i = 0; i < 11; i += 1) await press(border, 'ArrowUp', { shiftKey: true });
    expect(border.getAttribute('aria-valuenow')).toBe('0');
    expect(layerB(container).style.clipPath).toBe(canonicalClipPath('inset(0% 0% 0% 0%)'));
    expect((await press(border, 'Enter')).defaultPrevented).toBe(false);
    await cleanup();
  });

  it('dragging the border moves the clip without re-rendering the pages, and commits on release', async () => {
    const { container, cleanup } = await renderCurtain();
    const stage = /** @type {HTMLElement} */ (container.querySelector('.compare-curtain-stage'));
    stage.getBoundingClientRect = () => /** @type {DOMRect} */ ({ left: 100, top: 0, width: 400, height: 300, right: 500, bottom: 300, x: 100, y: 0 });
    const border = handle(container);
    const before = renders.count;

    await pointer(border, 'pointerdown', { clientX: 300, clientY: 10 });
    await pointer(border, 'pointermove', { clientX: 200, clientY: 10 });
    expect(layerB(container).style.clipPath).toBe(canonicalClipPath('inset(0% 0% 0% 25%)'));
    expect(border.style.left).toBe('25%');
    await pointer(border, 'pointermove', { clientX: 900, clientY: 10 });
    expect(layerB(container).style.clipPath).toBe(canonicalClipPath('inset(0% 0% 0% 100%)'));
    expect(renders.count).toBe(before);

    await pointer(border, 'pointerup', { clientX: 140, clientY: 10 });
    expect(border.getAttribute('aria-valuenow')).toBe('10');
    expect(layerB(container).style.clipPath).toBe(canonicalClipPath('inset(0% 0% 0% 10%)'));
    expect(renders.count).toBe(before);
    await cleanup();
  });

  it('Leave and Escape call onClose; Escape also from the border and the stage, not from a text field', async () => {
    const { container, onClose, cleanup } = await renderCurtain();
    await act(() => container.querySelector('.compare-curtain-close').click());
    expect(onClose).toHaveBeenCalledTimes(1);
    await press(handle(container), 'Escape');
    expect(onClose).toHaveBeenCalledTimes(2);
    await press(stageOf(container), 'Escape');
    expect(onClose).toHaveBeenCalledTimes(3);
    // A text field keeps Escape: it undoes what was typed.
    await press(card(container, 1).querySelector('input:not([type="range"])'), 'Escape');
    expect(onClose).toHaveBeenCalledTimes(3);
    await cleanup();
  });
});

describe('Escape from a range input (overlay view)', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });

  it('closes the overlay view while the opacity slider has focus', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onClose = vi.fn();
    await act(() => root.render(createElement(CompareOverlayView, {
      pageNumberA: 1,
      pageNumberB: 2,
      allPages: [{}, {}],
      zoom: 1,
      setZoom: () => {},
      imagePropertiesA: IMAGE,
      imagePropertiesB: IMAGE,
      transforms: { primary: IDENTITY, compare: IDENTITY },
      onTransformAction: () => {},
      overlay: INITIAL_COMPARE_OVERLAY_STATE,
      onOverlayAction: () => {},
      onClose,
      onOpenCurtain: () => {},
    })));
    await press(container.querySelector('input.compare-overlay-opacity'), 'Escape');
    expect(onClose).toHaveBeenCalledTimes(1);

    // Text fields keep Escape for themselves (fine-tuning bar inputs undo the typed value).
    const field = container.querySelector('input:not([type="range"])');
    if (field) {
      await press(field, 'Escape');
      expect(onClose).toHaveBeenCalledTimes(1);
    }

    await act(() => container.querySelector('.compare-overlay-curtain').click());
    await act(() => root.unmount());
    container.remove();
  });
});

describe('CompareCurtainButton (entry from the compare toolbar)', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });

  async function renderButton(props) {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(() => root.render(createElement(CompareCurtainButton, props)));
    return {
      button: /** @type {HTMLButtonElement} */ (container.querySelector('button')),
      cleanup: async () => {
        await act(() => root.unmount());
        container.remove();
      },
    };
  }

  it('is enabled when a calibration exists and opens the curtain view', async () => {
    const onOpen = vi.fn();
    const { button, cleanup } = await renderButton({ calibrated: true, onOpen });
    expect(button.getAttribute('aria-disabled')).toBe('false');
    expect(button.title).toBe('Curtain: show the calibrated pages with a draggable border');
    await act(() => button.click());
    expect(onOpen).toHaveBeenCalledTimes(1);
    await cleanup();
  });

  it('is disabled without a calibration, explains why, and ignores clicks', async () => {
    const onOpen = vi.fn();
    const { button, cleanup } = await renderButton({ calibrated: false, onOpen });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.title).toBe('Curtain: open the overlay view first – it calibrates the two pages');
    expect(button.getAttribute('aria-label')).toBe(button.title);
    await act(() => button.click());
    expect(onOpen).not.toHaveBeenCalled();
    await cleanup();
  });

  it('is wired into the compare toolbar; the overlay view opens the curtain from its mode switch', () => {
    // Anchored to the CompareCurtainButton element's OWN attribute block in the
    // source file. The old `<CompareCurtainButton[\s\S]*?calibrated` idiom
    // stayed green when the prop was commented out or moved to a later
    // element in the same file. elementAttributeBlock fails loudly on >1
    // match, requires a word boundary, and tracks comment/string spans.
    const compareToolbarButton = elementAttributeBlock(toolbarSource, 'CompareCurtainButton');
    expect(compareToolbarButton).toMatch(/calibrated=\{compareCalibrated\}/);
    // The overlay view is always calibrated, so its entry cannot be disabled: it is the
    // "Curtain" option of the mode switch, a plain button with the opener as its click
    // (read from the syntax tree; its behaviour is in compareOverlayView.test.jsx).
    expect(overlaySource).not.toMatch(/CompareCurtainButton/);
    // The switch stands in the side panel, which gets the opener from the overlay view.
    const panel = elementAttributeBlock(overlaySource, 'CompareLayerSidePanel', { selfClosing: false });
    expect(panel).toMatch(/onSwitchView=\{showModeSwitch \? onOpenCurtain : undefined\}/);
    const option = sidePanelSource.match(/<button(?:(?!<button)[\s\S])*?compare-overlay-curtain[\s\S]*?>/)?.[0] ?? '';
    expect(option).toMatch(/onClick=\{onSwitchView\}/);
    expect(option).not.toMatch(/disabled/);
  });
});

describe('curtain view strings', () => {
  const source = curtainSource + overlaySource + sidePanelSource + toolbarSource + buttonSource;
  const keys = [...new Set([...source.matchAll(/t\('((?:compareCurtain|toolbar\.compareCurtain)\.[\w.]+)'/g)].map((m) => m[1]))];

  /** @param {Object} resources @param {string} key */
  const lookup = (resources, key) => key.split('.').reduce((node, part) => (node ? node[part] : undefined), resources);

  it('every compareCurtain key used in the code exists in English and Swedish', () => {
    expect(keys).toEqual(expect.arrayContaining([
      'compareCurtain.horizontal',
      'compareCurtain.vertical',
      'compareCurtain.open',
      'compareCurtain.needsCalibration',
      'compareCurtain.border',
      'compareCurtain.close',
      'compareCurtain.stage',
    ]));
    for (const key of keys) {
      expect(typeof lookup(en, key), `en: ${key}`).toBe('string');
      expect(typeof lookup(sv, key), `sv: ${key}`).toBe('string');
      expect(lookup(sv, key), `sv differs from en: ${key}`).not.toBe(lookup(en, key));
    }
    expect(lookup(sv, 'compareCurtain.horizontal')).toBe('Horisontell');
    expect(lookup(sv, 'compareCurtain.vertical')).toBe('Vertikal');
    expect(lookup(sv, 'compareCurtain.title')).toBe('Gardin');
  });

  it('no compareCurtain string is left without a use', () => {
    const used = new Set(keys.filter((key) => key.startsWith('compareCurtain.')).map((key) => key.slice('compareCurtain.'.length)));
    expect(Object.keys(en.compareCurtain).filter((key) => !used.has(key))).toEqual([]);
    expect(Object.keys(sv.compareCurtain).sort()).toEqual(Object.keys(en.compareCurtain).sort());
  });
});

describe('CompareCurtainView print button', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });
  afterEach(() => {
    delete window.__ODV_CONFIG__;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('with a print handler Print stands after the reset, last of the view\'s buttons', async () => {
    const { container, cleanup } = await renderCurtain({ onPrint: () => {} });
    const toolbar = container.querySelector('.compare-curtain-toolbar');
    const controls = [...toolbar.querySelectorAll('button, input, select, textarea')];
    expect(controls.map((control) => control.textContent)).toEqual(['exit_to_app', 'restart_alt', 'print']);
    await cleanup();
  });

  it('hands the shared pipeline both pages and the CURRENT border, zoom and stage', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      /** @type {DOMRect} */ ({ x: 0, y: 0, top: 0, left: 0, right: 900, bottom: 600, width: 900, height: 600, toJSON: () => ({}) })
    );
    const onPrint = vi.fn();
    const transforms = { primary: { scale: 1.2, dx: 0, dy: 0, rotation: 0 }, compare: IDENTITY };
    const { container, cleanup } = await renderCurtain({ onPrint, zoom: 0.75, transforms });
    await act(() => { modeButton(container, 'Horizontal').click(); });
    await press(handle(container), 'ArrowDown', { shiftKey: true });
    const button = /** @type {HTMLButtonElement} */ (container.querySelector('[aria-label="Print the curtain view as one page"]'));
    expect(button.classList.contains('compare-curtain-print')).toBe(true);
    expect(button.getAttribute('title')).toBe('Print the curtain view as one page');
    await act(() => { button.click(); });
    expect(onPrint).toHaveBeenCalledTimes(1);
    const target = onPrint.mock.calls[0][0];
    expect(target.view).toBe('curtain');
    expect(target.primaryRenderRef.current.getAttribute('data-page')).toBe('3');
    expect(target.compareRenderRef.current.getAttribute('data-page')).toBe('7');
    const view = target.getView();
    expect(view).toEqual({ mode: 'horizontal', position: view.position, transforms, zoom: 0.75, stage: { width: 900, height: 600 } });
    expect(view.position).toBe(Number(handle(container).getAttribute('aria-valuenow')));
    expect(view.position).not.toBe(50);
    await cleanup();
  });

  it('is absent when compare.curtain.print.enabled is false', async () => {
    window.__ODV_CONFIG__ = { compare: { curtain: { print: { enabled: false } } } };
    const { container, cleanup } = await renderCurtain({ onPrint: () => {} });
    expect(container.querySelector('.compare-curtain-print')).toBeNull();
    await cleanup();
  });
});
