// @vitest-environment jsdom
/**
 * File: src/components/DocumentToolbar/__tests__/CustomFitSizeFields.test.js
 *
 * The custom-size limits (settings dialog, "Viewing") show only the window-width factor by
 * default. The window-height and actual-size factors sit behind an "Advanced" disclosure link and
 * are rendered only while it is expanded. The disclosure always starts collapsed, also when the
 * user has stored values in the advanced fields (operator decision 2026-09-10).
 *
 * A field applies on Enter and on blur, and an empty field is reported as null.
 */

import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CustomFitSizeFields from '../CustomFitSizeFields.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('CustomFitSizeFields', () => {
  let container;
  let root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function mount(props = {}) {
    act(() => {
      root.render(React.createElement(CustomFitSizeFields, props));
    });
  }

  function disclosure() {
    return container.querySelector('button.odv-settings-disclosure');
  }

  function click(node) {
    act(() => {
      node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  }

  /** Type into a React-controlled input. */
  function type(input, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    act(() => {
      setter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  it('renders only the window-width field until the disclosure is expanded', () => {
    mount();

    expect(container.querySelector('#odv-custom-fit-width-factor')).not.toBeNull();
    expect(container.querySelector('#odv-custom-fit-height-factor')).toBeNull();
    expect(container.querySelector('#odv-custom-fit-actual-size-factor')).toBeNull();

    const link = disclosure();
    expect(link).not.toBeNull();
    expect(link.getAttribute('aria-expanded')).toBe('false');
    expect(link.getAttribute('aria-controls')).toBe('odv-custom-fit-advanced-fields');
    expect(link.querySelector('.material-icons').textContent).toBe('expand_more');
  });

  it('expands and collapses the advanced fields on click', () => {
    mount();

    click(disclosure());
    expect(disclosure().getAttribute('aria-expanded')).toBe('true');
    expect(disclosure().querySelector('.material-icons').textContent).toBe('expand_less');
    expect(container.querySelector('#odv-custom-fit-advanced-fields')).not.toBeNull();
    expect(container.querySelector('#odv-custom-fit-height-factor')).not.toBeNull();
    expect(container.querySelector('#odv-custom-fit-actual-size-factor')).not.toBeNull();
    expect(container.querySelector('#odv-custom-fit-width-factor')).not.toBeNull();

    click(disclosure());
    expect(disclosure().getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('#odv-custom-fit-height-factor')).toBeNull();
    expect(container.querySelector('#odv-custom-fit-actual-size-factor')).toBeNull();
  });

  it('stays collapsed even when the user already has an advanced value, and shows it once expanded', () => {
    mount({
      userCustomFitSizeLimits: { widthFactorPercent: null, heightFactorPercent: 150, actualSizeFactorPercent: null },
    });

    expect(disclosure().getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('#odv-custom-fit-height-factor')).toBeNull();

    click(disclosure());
    const height = container.querySelector('#odv-custom-fit-height-factor');
    expect(height.value).toBe('150%');
    expect(height.closest('#odv-custom-fit-advanced-fields')).not.toBeNull();
    expect(container.querySelector('#odv-custom-fit-width-factor').closest('#odv-custom-fit-advanced-fields')).toBeNull();
  });

  it('shows the unit in every field: after the number in a filled one, alone in an empty one', () => {
    mount({
      userCustomFitSizeLimits: { widthFactorPercent: 100, heightFactorPercent: null, actualSizeFactorPercent: null },
    });
    click(disclosure());
    const width = container.querySelector('#odv-custom-fit-width-factor');
    const height = container.querySelector('#odv-custom-fit-height-factor');
    const actualSize = container.querySelector('#odv-custom-fit-actual-size-factor');
    expect(width.value).toBe('100%');
    // An empty field stays empty (the installation's value applies) and shows the unit as its
    // placeholder, so it reads as a percentage too.
    for (const empty of [height, actualSize]) {
      expect(empty.value).toBe('');
      expect(empty.placeholder).toBe('%');
      expect(empty.hasAttribute('aria-valuenow')).toBe(false);
    }
    expect(width.placeholder).toBe('%');
  });

  it('is collapsed again after the fields are unmounted and mounted anew', () => {
    mount();
    click(disclosure());
    expect(disclosure().getAttribute('aria-expanded')).toBe('true');

    act(() => {
      root.render(null);
    });
    expect(disclosure()).toBeNull();
    mount();
    expect(disclosure().getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('#odv-custom-fit-height-factor')).toBeNull();
  });

  it('applies a typed value on Enter, clamped to the field, and reports an emptied field as null', () => {
    const onCustomFitSizeLimitsChange = vi.fn();
    mount({
      userCustomFitSizeLimits: { widthFactorPercent: 70, heightFactorPercent: null, actualSizeFactorPercent: null },
      onCustomFitSizeLimitsChange,
    });
    const width = container.querySelector('#odv-custom-fit-width-factor');
    expect(width.value).toBe('70%');

    type(width, '250');
    act(() => {
      width.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onCustomFitSizeLimitsChange).toHaveBeenLastCalledWith({
      widthFactorPercent: 100,
      heightFactorPercent: null,
      actualSizeFactorPercent: null,
    });
    expect(width.value).toBe('100%');

    type(width, '');
    act(() => {
      width.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onCustomFitSizeLimitsChange).toHaveBeenLastCalledWith({
      widthFactorPercent: null,
      heightFactorPercent: null,
      actualSizeFactorPercent: null,
    });
    expect(width.value).toBe('');
  });
});
