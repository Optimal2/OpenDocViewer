// @vitest-environment jsdom
// File: src/components/__tests__/loadPressureDialogLanguage.test.jsx
/**
 * The large-load dialog writes its counts and sizes in the viewer's language.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

const { i18n, translate } = vi.hoisted(() => ({
  i18n: { language: 'sv', resolvedLanguage: 'sv' },
  translate: (key, options) => options?.defaultValue ?? key,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: translate, i18n }),
}));

import LoadPressureDialog from '../DocumentLoader/LoadPressureDialog.jsx';

const summary = {
  phase: 'analysis',
  sourceCount: 2000,
  discoveredPageCount: 12000,
  estimatedPageCount: 13000,
  prefetchedBytes: 1.5 * 1024 ** 3,
  prefetchConcurrency: 4,
};

/**
 * @param {string} language
 * @returns {Promise<string[]>} The numeric values shown, with plain spaces.
 */
async function shownValues(language) {
  i18n.language = language;
  i18n.resolvedLanguage = language;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(() => root.render(createElement(LoadPressureDialog, {
    open: true, summary, onStop: () => {}, onContinue: () => {},
  })));
  const values = [...container.querySelectorAll('dd')].slice(0, 4)
    .map((node) => node.textContent.replace(/\s/g, ' '));
  await act(() => root.unmount());
  container.remove();
  return values;
}

describe('LoadPressureDialog', () => {
  beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('writes counts and sizes in the language of the viewer', async () => {
    expect(await shownValues('sv')).toEqual(['2 000', '12 000', '13 000', '1,50 GiB']);
    expect(await shownValues('en')).toEqual(['2,000', '12,000', '13,000', '1.50 GiB']);
  });
});
