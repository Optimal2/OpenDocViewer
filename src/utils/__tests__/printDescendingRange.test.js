// @vitest-environment jsdom
// File: src/utils/__tests__/printDescendingRange.test.js
/** A descending page range is printed in the order asked for, each page with its own header. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));

import { handlePrintRange } from '../printCore.js';

const PAGE_COUNT = 6;

beforeEach(() => {
  vi.useFakeTimers();
  window.__ODV_CONFIG__ = { printHeader: { enabled: true, template: '{{doc.documentId}}' } };
});

afterEach(() => {
  vi.useRealTimers();
  delete window.__ODV_CONFIG__;
  document.body.innerHTML = '';
});

it('prints the pages of a descending range in that order, each with its own header', async () => {
  const urls = Array.from({ length: PAGE_COUNT }, (_value, index) => `blob:page-${index + 1}`);
  const ref = {
    current: { getAllPrintableDataUrls: async () => urls, releasePrintableDataUrls: () => {} },
  };
  const pageContexts = [5, 4, 3, 2].map((page) => ({ originalPageNumber: page, documentId: `DOC-${page}` }));

  await handlePrintRange(ref, 5, 2, { pageContexts });

  const sheets = Array.from(document.querySelector('iframe').contentDocument.querySelectorAll('.page'));
  expect(sheets.map((sheet) => ({
    image: sheet.querySelector('.page-content img')?.getAttribute('src'),
    header: sheet.querySelector('.odv-print-header')?.textContent,
  }))).toEqual([
    { image: 'blob:page-5', header: 'DOC-5' },
    { image: 'blob:page-4', header: 'DOC-4' },
    { image: 'blob:page-3', header: 'DOC-3' },
    { image: 'blob:page-2', header: 'DOC-2' },
  ]);
});
