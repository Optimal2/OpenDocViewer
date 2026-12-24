// @vitest-environment jsdom
// File: src/components/__tests__/printSelectionTemplateTokens.test.jsx
/**
 * The document header and the preview info line of the page selection workspace fill in the
 * documented token {metaById.<field id>.selectedValue} (docs-src/runtime-configuration.md) from a
 * bundle as the normalizer delivers it, where a raw metadata record has value and lookupValue but
 * no selectedValue.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import PrintSelectionWorkspace from '../PrintSelectionWorkspace.jsx';
import { normalizeToPortableBundle } from '../../integrations/normalizePortableBundle.js';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en' },
  }),
}));

const PAGES = [
  { documentId: 'A', documentNumber: 1, totalDocuments: 1, documentPageNumber: 1, documentPageCount: 1, thumbnailStatus: 1 },
];

let mounted = null;

/**
 * @param {string} template Used as both the document header and the preview info template.
 * @returns {Promise<HTMLElement>}
 */
async function renderWorkspace(template) {
  const bundle = normalizeToPortableBundle({
    session: { id: 'session-1' },
    documents: [{
      documentId: 'A',
      metaById: {
        123: { id: '123', value: 'alpha' },
        124: { id: '124', value: 'b', lookupValue: 'Beta' },
        125: { id: '125', value: 'c', selectedValue: 'Gamma' },
      },
      files: [],
    }],
  });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  await act(() => root.render(createElement(PrintSelectionWorkspace, {
    allPages: PAGES,
    bundle,
    initialSequence: [1],
    documentHeaderTemplate: template,
    previewInfoTemplate: template,
    onSave: () => {},
    onCancel: () => {},
  })));
  return container;
}

/** @param {HTMLElement} container @returns {Array<string>} The header under each panel. */
const headersOf = (container) => Array
  .from(container.querySelectorAll('.print-selection-document-header > span:first-child'))
  .map((node) => node.textContent);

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

describe('print selection workspace: metadata tokens in templates', () => {
  it.each([
    ['the value of a record without a lookup value', 'Case {metaById.123.selectedValue}', 'Case alpha'],
    ['the lookup value before the value', 'Case {metaById.124.selectedValue}', 'Case Beta'],
    ['the same record below doc', 'Case {doc.metaById.124.selectedValue}', 'Case Beta', true],
    ['a selectedValue that the host has set', 'Case {metaById.125.selectedValue}', 'Case Gamma'],
    ['the raw value when that is asked for', 'Case {metaById.124.value}', 'Case b'],
    ['nothing for a missing field', 'Case {metaById.999.selectedValue}.', 'Case .'],
  ])('shows %s', async (_name, template, expected, previewOnly = false) => {
    const container = await renderWorkspace(template);
    // Only the preview info line has the doc token.
    if (!previewOnly) expect(headersOf(container)).toEqual([expected, expected]);

    await act(() => { container.querySelector('.print-selection-tile-preview').click(); });
    expect(container.querySelector('.print-selection-lightbox-info').textContent).toBe(expected);
  });
});
