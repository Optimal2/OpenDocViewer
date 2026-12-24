// @vitest-environment node
// File: src/utils/__tests__/pdfPrebuildCopyMarker.test.js
/**
 * The copy marker in the all-pages PDF prebuild: the plan holds the marker only when the print
 * dialog can submit it, and never the same output twice.
 */

import { describe, expect, it } from 'vitest';
import { createPdfPrebuildAllPagesVariants } from '../pdfPrebuildPlan.js';
import { getPdfPrintCacheKey } from '../pdfPrintCacheKey.js';

function plan(watermark, copyMarker = 'default') {
  return createPdfPrebuildAllPagesVariants({
    print: {
      format: { enabled: true, watermark, options: [{ value: 'KOPIA', printValue: { en: 'COPY', sv: 'KOPIA' } }] },
      pdf: { prebuildAllPages: { enabled: true, languages: ['sv'], copyMarker } },
    },
  }, 'sv').variants;
}

/** What the dialog submits for all pages when it offers no marker and no reason field. */
const DIALOG_DETAIL = {
  mode: 'all',
  reason: null,
  reasonSelection: { value: '' },
  forWhom: null,
  printFormat: null,
  printFormatValue: null,
  printFormatSelection: { value: '' },
  pdfOrientation: 'auto',
};

describe('prebuildAllPages and the copy marker', () => {
  it('plans what the dialog prints when the watermark is off', () => {
    const variants = plan({ enabled: false, defaultChecked: true });
    expect(variants).toHaveLength(1);
    expect(variants[0].printFormat).toBeNull();
    expect(getPdfPrintCacheKey(variants[0], [1, 2])).toBe(getPdfPrintCacheKey(DIALOG_DETAIL, [1, 2]));
  });

  it('plans one PDF for both marker states when the watermark is off', () => {
    expect(plan({ enabled: false }, 'both').map(({ printFormat }) => printFormat)).toEqual([null]);
  });

  it('plans both marker states when the watermark is on', () => {
    expect(plan({ enabled: true }, 'both').map(({ printFormat }) => printFormat)).toEqual([null, 'KOPIA']);
  });
});
