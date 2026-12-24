// @vitest-environment jsdom
/**
 * File: src/components/DocumentToolbar/__tests__/PrintRangeDialog.optionalFormat.test.js
 *
 * A configured format applies to the text that was entered. An optional field can still be left
 * empty, and a required one is still refused as missing.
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

const REGEX = '^[A-Z]{2}[0-9]{4}$';

describe('PrintRangeDialog format of optional fields', () => {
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

  /** Open the dialog with one text field, enter the text (if any) and submit the form. */
  function submitText(ui, text) {
    window.__ODV_CONFIG__ = { userLog: { enabled: true, ui } };
    act(() => {
      root.render(createElement(PrintRangeDialog, { isOpen: true, onClose: () => {}, onSubmit, totalPages: 3 }));
    });
    const inputs = container.querySelectorAll('.odv-prd-fieldCol input[type="text"]');
    expect(inputs).toHaveLength(1);
    if (text) {
      const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      act(() => {
        setValue.call(inputs[0], text);
        inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    act(() => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
  }

  const submitForWhom = (required, text) => submitText({
    showReasonWhen: 'never',
    fields: { forWhom: { required, regex: REGEX } },
  }, text);

  const submitReason = (required, text) => submitText({
    showForWhomWhen: 'never',
    fields: { reason: { required, regex: REGEX } },
  }, text);

  const submitExtra = (required, text) => submitText({
    showForWhomWhen: 'never',
    fields: {
      reason: {
        required: true,
        default: 'Other',
        source: { options: [{ value: 'Review' }, { value: 'Other', allowFreeText: true, input: { required, regex: REGEX, prefix: ': ' } }] },
      },
    },
  }, text);

  function expectRefused(messageKey) {
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(messageKey);
    expect(onSubmit).not.toHaveBeenCalled();
  }

  function expectSubmitted(values) {
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject(values);
  }

  it('prints without an optional recipient that has a format', () => {
    submitForWhom(false, '');
    expectSubmitted({ forWhom: null });
  });

  it('prints without an optional reason that has a format', () => {
    submitReason(false, '');
    expectSubmitted({ reason: null });
  });

  it('prints without an optional extra text that has a format', () => {
    submitExtra(false, '');
    expectSubmitted({ reason: 'Other' });
  });

  it('refuses an optional recipient in the wrong format', () => {
    submitForWhom(false, 'abc');
    expectRefused('printDialog.errors.forWhomFormat');
  });

  it('refuses an optional reason in the wrong format', () => {
    submitReason(false, 'abc');
    expectRefused('printDialog.errors.reasonFormat');
  });

  it('refuses an optional extra text in the wrong format', () => {
    submitExtra(false, 'abc');
    expectRefused('printDialog.errors.extraFormat');
  });

  it('refuses an optional extra text of only spaces, which would be printed as typed', () => {
    submitExtra(false, '  ');
    expectRefused('printDialog.errors.extraFormat');
  });

  it('hands on a recipient in the right format', () => {
    submitForWhom(false, 'AB1234');
    expectSubmitted({ forWhom: 'AB1234' });
  });

  it('hands on a reason in the right format', () => {
    submitReason(false, 'AB1234');
    expectSubmitted({ reason: 'AB1234' });
  });

  it('hands on an extra text in the right format', () => {
    submitExtra(false, 'AB1234');
    expectSubmitted({ reason: 'Other: AB1234' });
  });

  it('reports an empty required recipient as missing', () => {
    submitForWhom(true, '');
    expectRefused('printDialog.errors.enterForWhom');
  });

  it('reports an empty required reason as missing', () => {
    submitReason(true, '');
    expectRefused('printDialog.errors.enterReason');
  });

  it('reports an empty required extra text as missing', () => {
    submitExtra(true, '');
    expectRefused('printDialog.errors.enterExtra');
  });
});
