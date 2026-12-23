/** @vitest-environment node */
// "Custom pages" parser: digits on either side of a character must never join into another page
// number. Dashes make ranges, list separators separate, anything else between digits is an error.
import { describe, expect, it, vi } from 'vitest';

vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));

import { parsePrintSequence } from '../printParse.js';

const TOTAL = 40;

describe('custom pages separators', () => {
  it.each([
    ['en dash', '2\u20135'],
    ['em dash', '2\u20145'],
    ['minus sign', '2\u22125'],
  ])('reads an %s as a range', (_name, text) => {
    expect(parsePrintSequence(text, TOTAL)).toEqual({ ok: true, sequence: [2, 3, 4, 5] });
  });

  it.each([
    ['semicolon', '1;3'],
    ['tab', '1\t3'],
    ['newline', '1\n3'],
    ['no-break space', '1\u00a03'],
  ])('reads a %s as a separator', (_name, text) => {
    expect(parsePrintSequence(text, TOTAL)).toEqual({ ok: true, sequence: [1, 3] });
  });

  it.each(['1.3', '1/3', '1a3'])('rejects "%s" instead of joining the digits', (text) => {
    const result = parsePrintSequence(text, TOTAL);
    expect(result.sequence).toBeUndefined();
    expect(result.ok).toBe(false);
  });
});
