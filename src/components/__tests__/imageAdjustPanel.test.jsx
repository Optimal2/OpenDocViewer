// @vitest-environment jsdom
// File: src/components/__tests__/imageAdjustPanel.test.jsx
/**
 * Floating image panel (ImageAdjustPanel): one row per adjustment with a slider and a typed
 * value, Invert, the reset and close buttons, the arrow keys on the handle, Escape, and the
 * rule that the global viewer shortcuts leave the panel alone. Also the fine-tuning panel's
 * `imageGroup={false}`, with which the ordinary viewer hands the image adjustments to this panel.
 */

import { describe, it, expect, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import ImageAdjustPanel from '../DocumentViewer/ImageAdjustPanel.jsx';
import CompareTransformControls from '../DocumentViewer/CompareTransformControls.jsx';
import { shouldIgnoreViewerShortcut } from '../DocumentViewer/hooks/useViewerEffects.js';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en' },
  }),
}));

const NEUTRAL_IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };

function makeImageHandlers() {
  return {
    onBrightnessChange: vi.fn(),
    onContrastChange: vi.fn(),
    onGrayscaleChange: vi.fn(),
    onInvertChange: vi.fn(),
    onResetImage: vi.fn(),
    onResetPane: vi.fn(),
  };
}

async function renderPanel(props) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const onClose = vi.fn();
  const allProps = {
    pane: 'primary', imageProperties: NEUTRAL_IMAGE, imageHandlers: makeImageHandlers(),
    anchor: { left: 120, top: 80 }, onClose, ...props,
  };
  await act(() => root.render(createElement(ImageAdjustPanel, allProps)));
  const rerender = async (next) => act(() => root.render(createElement(ImageAdjustPanel, { ...allProps, ...next })));
  const cleanup = async () => {
    await act(() => root.unmount());
    container.remove();
  };
  const panel = /** @type {HTMLElement} */ (container.querySelector('.image-adjust-panel'));
  return { container, panel, onClose, imageHandlers: allProps.imageHandlers, rerender, cleanup };
}

/** React listens to `input`; set the value through the native setter so it notices the change. */
async function setInputValue(input, text) {
  await act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function press(element, key, init = {}) {
  await act(() => {
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
  });
}

describe('ImageAdjustPanel', () => {
  it('shows one row per adjustment, each with a slider and the value, and Invert', async () => {
    const { panel, cleanup } = await renderPanel({ imageProperties: { ...NEUTRAL_IMAGE, brightness: 120, grayscale: 40 } });
    const rows = Array.from(panel.querySelectorAll('[data-odv-image-row]')).map((row) => row.getAttribute('data-odv-image-row'));
    expect(rows).toEqual(['brightness', 'contrast', 'grayscale', 'invert']);
    for (const [key, value, max] of [['brightness', '120', '200'], ['contrast', '100', '200'], ['grayscale', '40', '100']]) {
      const row = panel.querySelector(`[data-odv-image-row="${key}"]`);
      const slider = row.querySelector('input[type="range"]');
      expect(slider.value).toBe(value);
      expect(slider.max).toBe(max);
      expect(row.querySelector('input[type="text"]').value).toBe(value);
      // In the order icon, name, slider, value.
      expect(Array.from(row.children).map((child) => child.className.split(' ')[0])).toEqual([
        'material-icons', 'image-adjust-name', 'image-adjust-slider', 'compare-transform-field',
      ]);
    }
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-label')).toBe('Image');
    await cleanup();
  });

  it('a slider and a typed value both reach the pane\'s handler', async () => {
    const { panel, imageHandlers, cleanup } = await renderPanel({ pane: 'compare', showPaneName: true });
    expect(panel.getAttribute('aria-label')).toBe('Image, right page');
    expect(panel.classList.contains('is-compare')).toBe(true);

    await setInputValue(panel.querySelector('[data-odv-image-row="brightness"] input[type="range"]'), '140');
    expect(imageHandlers.onBrightnessChange).toHaveBeenLastCalledWith({ target: { value: 140 } }, 'compare');

    const field = panel.querySelector('[data-odv-image-row="contrast"] input[type="text"]');
    await act(() => field.focus());
    await setInputValue(field, '160');
    await press(field, 'Enter');
    expect(imageHandlers.onContrastChange).toHaveBeenLastCalledWith({ target: { value: 160 } }, 'compare');

    const invert = panel.querySelector('[data-odv-image-row="invert"] input[type="checkbox"]');
    await act(() => invert.click());
    expect(imageHandlers.onInvertChange).toHaveBeenCalledTimes(1);
    expect(imageHandlers.onInvertChange.mock.calls[0][1]).toBe('compare');
    await cleanup();
  });

  it('the reset is disabled on a neutral image and clears an adjusted one', async () => {
    const neutral = await renderPanel();
    const reset = neutral.panel.querySelector('[aria-label="Reset image (brightness, contrast, color)"]');
    expect(reset.disabled).toBe(true);
    await neutral.cleanup();

    const adjusted = await renderPanel({ imageProperties: { ...NEUTRAL_IMAGE, invert: true } });
    const active = adjusted.panel.querySelector('[aria-label="Reset image (brightness, contrast, color)"]');
    expect(active.disabled).toBe(false);
    await act(() => active.click());
    expect(adjusted.imageHandlers.onResetImage).toHaveBeenCalledWith('primary');
    await adjusted.cleanup();
  });

  it('closes with its close button and with Escape, but Escape in a value field only reverts the field', async () => {
    const { panel, onClose, cleanup } = await renderPanel();
    const field = panel.querySelector('[data-odv-image-row="brightness"] input[type="text"]');
    await act(() => field.focus());
    await setInputValue(field, '17');
    await press(field, 'Escape');
    expect(field.value).toBe('100');
    expect(onClose).not.toHaveBeenCalled();

    await press(panel.querySelector('input[type="range"]'), 'Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
    await act(() => panel.querySelector('.image-adjust-close').click());
    expect(onClose).toHaveBeenCalledTimes(2);
    await cleanup();
  });

  it('opens at its anchor, moves with the arrow keys on its handle and keeps its place when pointed at the other pane', async () => {
    const { panel, rerender, cleanup } = await renderPanel({ anchor: { left: 120, top: 80 } });
    expect(panel.style.left).toBe('120px');
    expect(panel.style.top).toBe('80px');
    const handle = panel.querySelector('.image-adjust-handle');
    await press(handle, 'ArrowRight');
    await press(handle, 'ArrowDown', { shiftKey: true });
    expect(panel.style.left).toBe('136px');
    expect(panel.style.top).toBe('144px');
    // Never out of the window: far to the left stops at the margin.
    for (let i = 0; i < 6; i += 1) await press(handle, 'ArrowLeft', { shiftKey: true });
    expect(panel.style.left).toBe('8px');

    await rerender({ pane: 'compare', showPaneName: true, anchor: { left: 500, top: 300 } });
    expect(panel.style.left).toBe('8px');
    expect(panel.style.top).toBe('144px');
    await cleanup();
  });

  it('is left alone by the global viewer shortcuts', async () => {
    const { panel, cleanup } = await renderPanel();
    expect(panel.getAttribute('data-odv-shortcuts')).toBe('off');
    const slider = panel.querySelector('input[type="range"]');
    expect(shouldIgnoreViewerShortcut({ target: slider, key: 'ArrowLeft' })).toBe(true);
    await cleanup();
  });
});

describe('CompareTransformControls without its image group', () => {
  it('leaves the image fields out and still resets the image with the reset of everything', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const imageHandlers = makeImageHandlers();
    const onAction = vi.fn();
    await act(() => root.render(createElement(CompareTransformControls, {
      pane: 'primary',
      transform: { scale: 1, dx: 0, dy: 0, rotation: 0 },
      imageProperties: { ...NEUTRAL_IMAGE, brightness: 130 },
      imageHandlers,
      imageGroup: false,
      onAction,
    })));
    expect(container.querySelector('[aria-label="Brightness in percent (100 = unchanged)"]')).toBeNull();
    expect(Array.from(container.querySelectorAll('.compare-transform-group')).map((group) => group.getAttribute('aria-label')))
      .toEqual(['Zoom', 'Position', 'Rotation']);
    const resetAll = container.querySelector('[aria-label="Reset all (layout and image)"]');
    expect(resetAll.disabled).toBe(false);
    await act(() => resetAll.click());
    expect(imageHandlers.onResetPane).toHaveBeenCalledWith('primary');
    await act(() => root.unmount());
    container.remove();
  });
});
