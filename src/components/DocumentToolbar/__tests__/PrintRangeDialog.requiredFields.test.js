// @vitest-environment jsdom
/**
 * File: src/components/DocumentToolbar/__tests__/PrintRangeDialog.requiredFields.test.js
 *
 * A print whose reason or recipient is required by the configuration does not start without it,
 * and the values that were entered are the ones handed on.
 */

import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => {
  // The key stands in for the text, so the test does not depend on a language.
  const t = (key) => key;
  const i18n = { language: 'en', resolvedLanguage: 'en' };
  return { useTranslation: () => ({ t, i18n }) };
});

const { default: PrintRangeDialog } = await import('../PrintRangeDialog.jsx');

describe('PrintRangeDialog required fields', () => {
  let container;
  let root;
  let onSubmit;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    onSubmit = vi.fn();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    delete window.__ODV_CONFIG__;
    vi.unstubAllGlobals();
  });

  /**
   * Open the dialog, fill in its two text fields and submit the form. The first field is the
   * reason, or the text that belongs to the selected reason option.
   */
  function submitWith({ reason, forWhom }, reasonField = {}) {
    window.__ODV_CONFIG__ = {
      userLog: { enabled: true, ui: { fields: { reason: { required: true, ...reasonField }, forWhom: { required: true } } } },
    };
    act(() => {
      root.render(createElement(PrintRangeDialog, { isOpen: true, onClose: () => {}, onSubmit, totalPages: 3 }));
    });
    const inputs = container.querySelectorAll('.odv-prd-fieldCol input[type="text"]');
    expect(inputs).toHaveLength(2);
    const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    [reason, forWhom].forEach((value, index) => act(() => {
      setValue.call(inputs[index], value);
      inputs[index].dispatchEvent(new Event('input', { bubbles: true }));
    }));
    act(() => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
  }

  const alertText = () => container.querySelector('[role="alert"]')?.textContent;

  it('does not print without the required reason', () => {
    submitWith({ reason: '  ', forWhom: 'Clinic' });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(alertText()).toBe('printDialog.errors.enterReason');
  });

  it('does not print without the text that the selected reason option requires', () => {
    // The same shape as the option "Other" in public/odv.config.js.
    const options = [{ value: 'Review' }, { value: 'Other', allowFreeText: true, input: { required: true } }];
    submitWith({ reason: '  ', forWhom: 'Clinic' }, { default: 'Other', source: { options } });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(alertText()).toBe('printDialog.errors.enterExtra');
  });

  it('does not print without the required recipient', () => {
    submitWith({ reason: 'Review', forWhom: '  ' });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(alertText()).toBe('printDialog.errors.enterForWhom');
  });

  it('hands on the entered reason and recipient', () => {
    submitWith({ reason: 'Review', forWhom: 'Clinic' });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ reason: 'Review', forWhom: 'Clinic' });
  });
});
