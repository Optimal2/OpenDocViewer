// @vitest-environment jsdom
// File: src/components/__tests__/transformNumberFieldUntouched.test.jsx
/**
 * A number field that has focus but was not typed in (TransformNumberField.jsx) follows a value
 * that changes from outside, for example with the page or with Ctrl+wheel, and commits nothing
 * when it loses focus or gets Enter.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import TransformNumberField from '../DocumentViewer/TransformNumberField.jsx';

let mounted = null;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});
afterEach(async () => {
  if (mounted) {
    await act(() => mounted.root.unmount());
    mounted.container.remove();
    mounted = null;
  }
  vi.unstubAllGlobals();
});

describe('TransformNumberField: focused, not typed in, value changed from outside', () => {
  it.each([
    ['blur', (input) => act(() => { input.blur(); })],
    ['Enter', (input) => act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    })],
  ])('%s commits nothing and the field shows the new value', async (_label, leave) => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    mounted = { container, root };
    const onCommit = vi.fn();
    const draw = (value) => act(() => root.render(createElement(TransformNumberField, {
      value,
      decimals: 0,
      language: 'en',
      label: 'Brightness',
      unit: '%',
      step: 1,
      invalidMessage: 'Enter a number',
      onCommit,
      onStep: () => {},
    })));
    await draw(150);
    const input = /** @type {HTMLInputElement} */ (container.querySelector('input'));
    await act(() => { input.focus(); });
    await draw(100);
    await leave(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(input.value).toBe('100');
  });
});

describe('TransformNumberField: an arrow key after typing', () => {
  it('steps from the typed number', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    mounted = { container, root };
    const onCommit = vi.fn();
    const onStep = vi.fn();
    await act(() => root.render(createElement(TransformNumberField, {
      value: 100,
      decimals: 0,
      language: 'en',
      label: 'Brightness',
      unit: '%',
      step: 1,
      invalidMessage: 'Enter a number',
      onCommit,
      onStep,
    })));
    const input = /** @type {HTMLInputElement} */ (container.querySelector('input'));
    await act(() => { input.focus(); });
    await act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '150');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
    });
    // The caller adds the step to the stored 100, which gives 151.
    expect(onStep).toHaveBeenCalledTimes(1);
    expect(onStep).toHaveBeenCalledWith(51);
    expect(onCommit).not.toHaveBeenCalled();
  });
});
