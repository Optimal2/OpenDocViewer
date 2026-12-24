// @vitest-environment jsdom
// File: src/components/__tests__/transformNumberFieldStepFrom.test.jsx
/**
 * An arrow key in a number field (TransformNumberField.jsx) whose caller handles typed numbers
 * itself (`onStepFrom`): the typed number and the key's step arrive apart, so that a value that
 * goes round can be brought into range before the step is limited.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import TransformNumberField from '../DocumentViewer/TransformNumberField.jsx';

let root;
let container;
let input;
let onStep;
let onStepFrom;

const press = (key) => act(() => {
  input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
});

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  onStep = vi.fn();
  onStepFrom = vi.fn();
  await act(() => root.render(createElement(TransformNumberField, {
    value: 10,
    decimals: 1,
    language: 'en',
    label: 'Rotation',
    unit: '°',
    step: 0.1,
    invalidMessage: 'Enter a number',
    onCommit: () => {},
    onStep,
    onStepFrom,
  })));
  input = /** @type {HTMLInputElement} */ (container.querySelector('input'));
  await act(() => { input.focus(); });
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe('TransformNumberField with onStepFrom', () => {
  it('gives the typed number and the step apart', async () => {
    await act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '270');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await press('ArrowUp');
    expect(onStepFrom.mock.calls).toEqual([[270, 0.1]]);
    expect(onStep).not.toHaveBeenCalled();
  });

  it('steps from the stored value when nothing was typed', async () => {
    await press('ArrowDown');
    expect(onStep.mock.calls).toEqual([[-0.1]]);
    expect(onStepFrom).not.toHaveBeenCalled();
  });
});
