// @vitest-environment jsdom
// File: src/utils/__tests__/printOverlayPages.test.js
/** Which pages of a direct print get the header and the footer: `applyTo` all, first or last. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));

import { renderMultiDocument } from '../printDom.js';

const PAGE_URL = 'data:image/png;base64,AA==';

/** Print this many pages and return the numbers of the pages that hold the element. */
function pagesWith(selector, applyTo, pageCount) {
  const doc = document.implementation.createHTMLDocument('');
  renderMultiDocument(doc, {
    dataUrls: Array(pageCount).fill(PAGE_URL),
    printDelayMs: 0,
    printHeaderCfg: { enabled: true, applyTo, template: 'Header' },
    printFooterCfg: { enabled: true, applyTo, template: 'Footer' },
    tokenContext: {},
  });
  const pages = Array.from(doc.querySelectorAll('.page'));
  expect(pages).toHaveLength(pageCount);
  return pages.flatMap((page, index) => (page.querySelector(selector) ? [index + 1] : []));
}

describe.each([
  ['header', '.odv-print-header'],
  ['footer', '.odv-print-footer'],
])('%s of a direct print', (_kind, selector) => {
  it.each([
    ['all', 3, [1, 2, 3]],
    ['first', 3, [1]],
    ['last', 3, [3]],
    ['first', 1, [1]],
    ['last', 1, [1]],
  ])('applyTo %s in a print of %i page(s) is on page %j', (applyTo, pageCount, expected) => {
    expect(pagesWith(selector, applyTo, pageCount)).toEqual(expected);
  });
});
