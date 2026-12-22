// @vitest-environment jsdom
// File: src/components/__tests__/transformNumberField.test.jsx
/**
 * The number field and the reset button of the adjustment controls (TransformNumberField.jsx):
 * decimal comma and point, Enter and blur commit, Escape reverts, ArrowUp/ArrowDown step (Shift
 * ten steps), text that is not a number is refused, and an untouched field commits nothing. The
 * field is exempt from the viewer's shortcuts. Also the rotation shown signed.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import TransformNumberField, { ResetButton } from '../DocumentViewer/TransformNumberField.jsx';
import { isEditableTarget, shouldIgnoreViewerShortcut } from '../DocumentViewer/hooks/useViewerEffects.js';
import { toSignedRotation } from '../../utils/compareTransform.js';

/**
 * @param {Object} props
 * @returns {Promise<{ container:HTMLElement, input:HTMLInputElement, onCommit:Function, onStep:Function, rerender:function(Object): Promise<void>, cleanup:function(): Promise<void> }>}
 */
async function renderField(props = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const onCommit = vi.fn();
  const onStep = vi.fn();
  const base = {
    value: 1.23,
    decimals: 1,
    language: 'sv',
    label: 'Horizontal offset in pixels',
    unit: 'px',
    step: 1,
    invalidMessage: 'Enter a number',
    className: 'is-offset',
    onCommit,
    onStep,
  };
  const draw = (extra = {}) => act(() => root.render(createElement(TransformNumberField, { ...base, ...props, ...extra })));
  await draw();
  return {
    container,
    input: /** @type {HTMLInputElement} */ (container.querySelector('input')),
    onCommit,
    onStep,
    rerender: draw,
    cleanup: async () => {
      await act(() => root.unmount());
      container.remove();
    },
  };
}

/** React listens to `input`; set the value through the native setter so it notices the change. */
async function typeInto(input, text) {
  await act(() => {
    input.focus();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function press(element, key, init = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  await act(() => { element.dispatchEvent(event); });
  return event;
}

describe('TransformNumberField', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });

  it('a prefix stands before the input and the unit after it, both as decoration', async () => {
    const plain = await renderField();
    expect([...plain.container.querySelector('.compare-transform-field').children].map((node) => node.className || node.tagName))
      .toEqual(['INPUT', 'compare-transform-unit']);
    await plain.cleanup();

    const axis = await renderField({ prefix: 'X', className: 'is-offset is-inset' });
    const field = axis.container.querySelector('.compare-transform-field');
    expect(field.className).toBe('compare-transform-field is-offset is-inset');
    expect([...field.children].map((node) => node.className || node.tagName))
      .toEqual(['compare-transform-prefix', 'INPUT', 'compare-transform-unit']);
    expect(field.querySelector('.compare-transform-prefix').textContent).toBe('X');
    expect(field.querySelector('.compare-transform-prefix').getAttribute('aria-hidden')).toBe('true');
    // The input is named by its label alone, whatever stands beside it.
    expect(axis.input.getAttribute('aria-label')).toBe('Horizontal offset in pixels');
    await axis.cleanup();
  });

  it('the reset button takes a class and a name of its own, and keeps its own classes', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(() => root.render(createElement(ResetButton, { label: 'Reset', disabled: false, onClick: () => {} })));
    expect(container.querySelector('button').className).toBe('odv-btn icon');
    expect(container.querySelector('button').hasAttribute('data-odv-reset')).toBe(false);
    await act(() => root.render(createElement(ResetButton, {
      label: 'Reset zoom', disabled: true, onClick: () => {}, className: 'compare-layer-row-reset', name: 'zoom',
    })));
    expect(container.querySelector('button').className).toBe('odv-btn icon compare-layer-row-reset');
    expect(container.querySelector('button').getAttribute('data-odv-reset')).toBe('zoom');
    expect(container.querySelector('button').disabled).toBe(true);
    await act(() => root.unmount());
    container.remove();
  });

  it('is a named spinbutton that shows the value in the language\'s format, with its unit', async () => {
    const sv = await renderField({ min: -100, max: 100 });
    expect(sv.input.getAttribute('role')).toBe('spinbutton');
    expect(sv.input.getAttribute('aria-label')).toBe('Horizontal offset in pixels');
    expect(sv.input.getAttribute('title')).toBe('Horizontal offset in pixels');
    expect(sv.input.value).toBe('1,2');
    expect(sv.input.getAttribute('aria-valuenow')).toBe('1.23');
    expect(sv.input.getAttribute('aria-valuemin')).toBe('-100');
    expect(sv.input.getAttribute('aria-valuemax')).toBe('100');
    expect(sv.input.getAttribute('aria-valuetext')).toBe('1,2 px');
    expect(sv.container.querySelector('.compare-transform-field').classList.contains('is-offset')).toBe(true);
    expect(sv.container.querySelector('.compare-transform-unit').textContent).toBe('px');
    await sv.cleanup();

    const en = await renderField({ language: 'en', value: -2.5, unit: '' });
    expect(en.input.value).toBe('-2.5');
    expect(en.input.getAttribute('aria-valuetext')).toBe('-2.5');
    expect(en.container.querySelector('.compare-transform-unit')).toBeNull();
    await en.cleanup();
  });

  it('commits a typed number on Enter and on blur, with decimal comma, decimal point and a typographic minus', async () => {
    const { input, onCommit, cleanup } = await renderField();
    await typeInto(input, '-12,25');
    await press(input, 'Enter');
    await typeInto(input, '3.5');
    await act(() => { input.blur(); });
    await typeInto(input, '−0,3');
    await press(input, 'Enter');
    expect(onCommit.mock.calls.map(([value]) => value)).toEqual([-12.25, 3.5, -0.3]);
    await cleanup();
  });

  it('refuses text that is not a number: the field is flagged, keeps its value and says why', async () => {
    const { input, onCommit, cleanup } = await renderField();
    await typeInto(input, 'abc');
    await press(input, 'Enter');
    expect(onCommit).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.classList.contains('is-invalid')).toBe(true);
    expect(input.getAttribute('title')).toBe('Enter a number');
    expect(input.value).toBe('1,2');
    // The next good value clears the flag.
    await typeInto(input, '4');
    await press(input, 'Enter');
    expect(onCommit).toHaveBeenCalledWith(4);
    expect(input.getAttribute('aria-invalid')).toBeNull();
    await cleanup();
  });

  it('an untouched field commits nothing, so the stored value is not rounded to what is shown', async () => {
    const { input, onCommit, cleanup } = await renderField();
    await act(() => { input.focus(); });
    await act(() => { input.blur(); });
    await press(input, 'Enter');
    expect(onCommit).not.toHaveBeenCalled();
    await cleanup();
  });

  it('Escape reverts what was typed and keeps the key from the view around the field', async () => {
    const { input, onCommit, cleanup } = await renderField();
    const seen = vi.fn();
    window.addEventListener('keydown', seen);
    await typeInto(input, '99');
    const escape = await press(input, 'Escape');
    window.removeEventListener('keydown', seen);
    expect(input.value).toBe('1,2');
    expect(onCommit).not.toHaveBeenCalled();
    expect(escape.defaultPrevented).toBe(true);
    expect(seen).not.toHaveBeenCalled();
    await cleanup();
  });

  it('ArrowUp and ArrowDown step by the field\'s step, ten steps with Shift', async () => {
    const { input, onStep, cleanup } = await renderField({ step: 0.1 });
    expect((await press(input, 'ArrowUp')).defaultPrevented).toBe(true);
    await press(input, 'ArrowDown');
    await press(input, 'ArrowUp', { shiftKey: true });
    await press(input, 'ArrowDown', { shiftKey: true });
    expect(onStep.mock.calls.map(([delta]) => delta)).toEqual([0.1, -0.1, 1, -1]);
    // Other keys are the field's own typing.
    expect((await press(input, 'ArrowLeft')).defaultPrevented).toBe(false);
    await cleanup();
  });

  it('follows a value that changes from outside, but not while it is being typed in', async () => {
    const { input, rerender, cleanup } = await renderField();
    await rerender({ value: 7 });
    expect(input.value).toBe('7,0');
    await typeInto(input, '12');
    await rerender({ value: 8 });
    expect(input.value).toBe('12');
    await press(input, 'Escape');
    expect(input.value).toBe('8,0');
    await cleanup();
  });

  it('is left alone by the viewer\'s shortcuts', async () => {
    const { input, cleanup } = await renderField();
    expect(isEditableTarget(input)).toBe(true);
    expect(shouldIgnoreViewerShortcut({ target: input, key: 'ArrowLeft' })).toBe(true);
    await cleanup();
  });
});

describe('ResetButton', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  });

  it('is an icon named by its tooltip and accessible name, and disabled while there is nothing to clear', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    const onClick = vi.fn();
    await act(() => root.render(createElement(ResetButton, { label: 'Reset Layer 1', disabled: false, onClick })));
    const button = /** @type {HTMLButtonElement} */ (container.querySelector('button'));
    expect(button.getAttribute('aria-label')).toBe('Reset Layer 1');
    expect(button.getAttribute('title')).toBe('Reset Layer 1');
    expect(button.textContent).toBe('restart_alt');
    expect(button.classList.contains('odv-btn')).toBe(true);
    await act(() => button.click());
    expect(onClick).toHaveBeenCalledTimes(1);

    await act(() => root.render(createElement(ResetButton, { label: 'Reset Layer 1', disabled: true, onClick })));
    expect(button.disabled).toBe(true);
    await act(() => root.unmount());
    container.remove();
  });
});

describe('toSignedRotation', () => {
  it.each([
    [0, 0],
    [0.5, 0.5],
    [180, 180],
    [359.9, -0.1],
    [270, -90],
    [181.5, -178.5],
  ])('%s degrees reads as %s', (rotation, expected) => {
    expect(toSignedRotation(rotation)).toBe(expected);
  });
});
