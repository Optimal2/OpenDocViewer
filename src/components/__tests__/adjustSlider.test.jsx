// @vitest-environment jsdom
// File: src/components/__tests__/adjustSlider.test.jsx
/**
 * The slider of an image adjustment (AdjustSlider): the mark of the neutral value, and the pull
 * that takes a dragged value to it. The pull is the pointer's alone: the keys step past it.
 */

import { describe, it, expect, vi } from 'vitest';
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import AdjustSlider from '../DocumentViewer/AdjustSlider.jsx';

/** A slider that keeps its own value, as the viewer does for it. */
function Held({ initial, onValue, ...props }) {
  const [value, setValue] = useState(initial);
  return createElement(AdjustSlider, {
    ...props,
    value,
    onChange: (next) => {
      onValue(next);
      setValue(next);
    },
  });
}

async function renderSlider(props) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const onValue = vi.fn();
  await act(() => root.render(createElement(Held, { label: 'Brightness', max: 200, neutral: 100, initial: 100, onValue, ...props })));
  const input = /** @type {HTMLInputElement} */ (container.querySelector('input[type="range"]'));
  // jsdom lays nothing out: the slider is given a width of 100 px of travel, two units a pixel.
  input.getBoundingClientRect = () => /** @type {DOMRect} */ ({ width: 116, height: 24, left: 0, top: 0, right: 116, bottom: 24, x: 0, y: 0 });
  const cleanup = async () => {
    await act(() => root.unmount());
    container.remove();
  };
  return { container, input, onValue, cleanup };
}

/** React listens to `input`; set the value through the native setter so it notices the change. */
async function slideTo(input, value) {
  await act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function pointer(target, type) {
  await act(() => {
    target.dispatchEvent(new Event(type, { bubbles: true }));
  });
}

describe('AdjustSlider', () => {
  it('marks the neutral value where it lies inside the range, and not where it is an end', async () => {
    const marked = await renderSlider({});
    const mark = marked.container.querySelector('.image-adjust-slider-mark');
    expect(mark).not.toBeNull();
    expect(mark.getAttribute('aria-hidden')).toBe('true');
    expect(mark.style.getPropertyValue('--odv-slider-neutral')).toBe('0.5');
    // The mark comes before the slider, which lies above it and covers it with its thumb.
    expect(Array.from(marked.container.querySelector('.image-adjust-slider-wrap').children).map((child) => child.className)).toEqual([
      'image-adjust-slider-mark', 'image-adjust-slider',
    ]);
    expect(marked.input.getAttribute('aria-label')).toBe('Brightness');
    await marked.cleanup();

    const atEnd = await renderSlider({ label: 'Grayscale', max: 100, neutral: 0, initial: 0 });
    expect(atEnd.container.querySelector('.image-adjust-slider-mark')).toBeNull();
    expect(atEnd.container.querySelector('.image-adjust-slider-wrap').className).toBe('image-adjust-slider-wrap');
    await atEnd.cleanup();

    const none = await renderSlider({ neutral: undefined });
    expect(none.container.querySelector('.image-adjust-slider-mark')).toBeNull();
    await none.cleanup();
  });

  it('a value dragged to within two pixels of the neutral one becomes it, and one further off does not', async () => {
    const { input, onValue, cleanup } = await renderSlider({ initial: 140 });
    await pointer(input, 'pointerdown');
    await slideTo(input, 120);
    expect(onValue).toHaveBeenLastCalledWith(120);
    await slideTo(input, 105);
    expect(onValue).toHaveBeenLastCalledWith(105);
    await slideTo(input, 104);
    expect(onValue).toHaveBeenLastCalledWith(100);
    expect(input.value).toBe('100');
    // Still inside the pull: the value stays the neutral one, and the slider shows it.
    await slideTo(input, 97);
    expect(onValue).toHaveBeenLastCalledWith(100);
    expect(input.value).toBe('100');
    // The drag goes on, out of the pull on the other side.
    await slideTo(input, 95);
    expect(onValue).toHaveBeenLastCalledWith(95);
    expect(input.value).toBe('95');
    await cleanup();
  });

  it('the keys are not pulled: a step from the neutral value leaves it, and a step past it passes', async () => {
    const { input, onValue, cleanup } = await renderSlider({});
    // No pointer is down: this is how an arrow key's step arrives.
    await slideTo(input, 101);
    expect(onValue).toHaveBeenLastCalledWith(101);
    await slideTo(input, 99);
    expect(onValue).toHaveBeenLastCalledWith(99);
    await cleanup();
  });

  it('the pull ends when the pointer is let go, also outside the slider, and when the slider loses focus', async () => {
    const { input, onValue, cleanup } = await renderSlider({});
    await pointer(input, 'pointerdown');
    await slideTo(input, 102);
    expect(onValue).toHaveBeenLastCalledWith(100);
    await pointer(window, 'pointerup');
    await slideTo(input, 102);
    expect(onValue).toHaveBeenLastCalledWith(102);

    await pointer(input, 'pointerdown');
    await slideTo(input, 103);
    expect(onValue).toHaveBeenLastCalledWith(100);
    await pointer(window, 'pointercancel');
    await slideTo(input, 103);
    expect(onValue).toHaveBeenLastCalledWith(103);

    await pointer(input, 'pointerdown');
    await act(() => input.focus());
    await act(() => input.blur());
    await slideTo(input, 101);
    expect(onValue).toHaveBeenLastCalledWith(101);
    await cleanup();
  });

  it('a slider with its neutral value at an end is not pulled', async () => {
    const { input, onValue, cleanup } = await renderSlider({ label: 'Grayscale', max: 100, neutral: 0, initial: 30 });
    await pointer(input, 'pointerdown');
    await slideTo(input, 1);
    expect(onValue).toHaveBeenLastCalledWith(1);
    await cleanup();
  });
});
