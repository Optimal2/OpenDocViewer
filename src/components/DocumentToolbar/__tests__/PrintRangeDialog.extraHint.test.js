// @vitest-environment jsdom
/**
 * File: src/components/DocumentToolbar/__tests__/PrintRangeDialog.extraHint.test.js
 *
 * The hint under the extra text of a reason option says what the dialog checks for that text: the
 * option's own `input` settings, not those of the reason field.
 */

import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => {
  // The key and the maximum stand in for the text, so the test does not depend on a language.
  const t = (key, values) => (values?.max === undefined ? key : `${key} max=${values.max}`);
  const i18n = { language: 'en', resolvedLanguage: 'en' };
  return { useTranslation: () => ({ t, i18n }) };
});

const { default: PrintRangeDialog } = await import('../PrintRangeDialog.jsx');

describe('PrintRangeDialog extra text hint', () => {
  let container;
  let root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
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
   * Open the dialog with a preselected option that has an extra text, and read the hint under it.
   */
  function extraHint(reasonRequired, input) {
    const option = { value: 'Other', allowFreeText: true, ...(input ? { input } : {}) };
    const reason = { required: reasonRequired, default: 'Other', source: { options: [{ value: 'Review' }, option] } };
    window.__ODV_CONFIG__ = { userLog: { enabled: true, ui: { fields: { reason } } } };
    act(() => {
      root.render(createElement(PrintRangeDialog, { isOpen: true, onClose: () => {}, onSubmit: () => {}, totalPages: 3 }));
    });
    return container.querySelector('.odv-prd-fieldCol .odv-prd-subField .odv-prd-hint')?.textContent;
  }

  it('calls a required extra text required when the reason itself is optional', () => {
    expect(extraHint(false, { required: true, maxLen: 140 })).toBe('printDialog.reason.requiredHint max=140');
  });

  it('names no maximum for an optional extra text that has none', () => {
    expect(extraHint(true, undefined)).toBe('printDialog.reason.optionalNoMaxHint');
  });

  it('names no maximum for a required extra text that has none', () => {
    expect(extraHint(true, { required: true })).toBe('printDialog.reason.requiredNoMaxHint');
  });

  it('names the maximum of the extra text when both the reason and the text are required', () => {
    expect(extraHint(true, { required: true, maxLen: 140 })).toBe('printDialog.reason.requiredHint max=140');
  });
});
