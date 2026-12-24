// File: src/utils/__tests__/pdfPrebuildDateTimeTokens.test.js
/**
 * `print.pdf.prebuildAllPages.allowDateTimeTokens: false` plans no PDF in advance when the
 * header or footer prints the time of creation.
 */

import { describe, expect, it } from 'vitest';
import { createPdfPrebuildAllPagesVariants } from '../pdfPrebuildPlan.js';

function planFor({ allowDateTimeTokens, printHeader, printFooter }) {
  return createPdfPrebuildAllPagesVariants({
    print: { pdf: { prebuildAllPages: { enabled: true, languages: ['sv'], allowDateTimeTokens } } },
    // No reason field, so exactly one variant is planned.
    userLog: { ui: { showReasonWhen: 'never' } },
    printHeader,
    printFooter,
  }, 'sv');
}

describe('prebuildAllPages.allowDateTimeTokens', () => {
  it.each([
    ['header with {{date}}', { printHeader: { enabled: true, template: '{{date}} | {{page}}' } }],
    ['footer with {{time}}', { printFooter: { enabled: true, template: '{{time}}' } }],
    ['header with {{now}}', { printHeader: { enabled: true, template: '{{now}}' } }],
    ['header with ${time} and a fallback', { printHeader: { enabled: true, template: "${time||'-'}" } }],
    ['header with {{date}} in a conditional block', { printHeader: { enabled: true, template: '[[{{reason}}, "{{reason}} {{date}}"]]' } }],
    ['header with {{date}} in another language than the planned one', { printHeader: { enabled: true, template: { en: '{{date}}', sv: '{{page}}' } } }],
    // The generated PDF prints a header that is not turned off.
    ['header without an enabled key', { printHeader: { template: '{{date}}' } }],
    ['localized header', { printHeader: { enabled: true, template: { en: '{{date}}', sv: '{{date}}' } } }],
  ])('false plans nothing for a %s', (_name, overlays) => {
    expect(planFor({ allowDateTimeTokens: false, ...overlays }).variants).toEqual([]);
  });

  // Controls: pass before and after the fix.
  it('false still plans when no printed template has a date or time token', () => {
    const plan = planFor({
      allowDateTimeTokens: false,
      printHeader: { enabled: true, template: '{{page}}/{{totalPages}} {{metadata.date}}' },
      printFooter: { enabled: false, template: '{{date}}' },
    });
    expect(plan.variants).toHaveLength(1);
  });

  it('true plans a header with a date token', () => {
    const plan = planFor({
      allowDateTimeTokens: true,
      printHeader: { enabled: true, template: '{{date}}' },
    });
    expect(plan.variants).toHaveLength(1);
  });
});
