// File: src/utils/__tests__/pdfPrintCacheKey.test.js
// @vitest-environment node
/**
 * A generated PDF is reused only for a job that prints the same content (docs-src/printing.md).
 */
import { describe, expect, it } from 'vitest';
import { getPdfPrintCacheKey } from '../pdfPrintCacheKey.js';

const detail = {
  mode: 'all',
  printBackend: 'pdf',
  printAction: 'print',
  reason: 'Other: first note',
  reasonSelection: { value: 'other', freeText: 'first note' },
  forWhom: 'Clinic A',
  printFormatValue: 'copy',
  pdfOrientation: 'auto',
};

describe.each(['strict', 'ignore'])('generated PDF cache key in language mode %s', (languageMode) => {
  const keyOf = (change = {}, pages = [1, 2, 3]) => getPdfPrintCacheKey({ ...detail, ...change }, pages, { languageMode });

  it.each([
    ['recipient', { forWhom: 'Clinic B' }],
    ['reason option', { reasonSelection: { value: 'review', freeText: 'first note' } }],
    ['free-text reason', { reasonSelection: { value: 'other', freeText: 'second note' } }],
    ['copy marker', { printFormatValue: '' }],
    ['orientation', { pdfOrientation: 'landscape' }],
  ])('differs for another %s', (_name, change) => {
    expect(keyOf(change)).not.toBe(keyOf());
  });

  it('differs for another page order', () => {
    expect(keyOf({}, [3, 2, 1])).not.toBe(keyOf());
  });

  it('is shared by printing and saving the same job', () => {
    expect(keyOf({ printAction: 'download' })).toBe(keyOf());
  });
});
