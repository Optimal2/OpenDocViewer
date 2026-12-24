// File: src/utils/__tests__/documentLoadingConfigLanguage.test.js
/**
 * Counts and byte sizes follow the language they are given, not the default locale of the runtime.
 */

import { describe, it, expect } from 'vitest';
import { formatBytes, formatCount } from '../documentLoadingConfig.js';

/** Digit grouping may use a no-break or a narrow no-break space, depending on the locale data. */
const withPlainSpaces = (text) => text.replace(/\s/g, ' ');

describe('formatCount with a language', () => {
  it('groups digits as the given language does', () => {
    // Both languages in one test: whatever the default locale is, it cannot satisfy both.
    expect([withPlainSpaces(formatCount(12000, 'sv')), formatCount(12000, 'en')]).toEqual(['12 000', '12,000']);
  });

  it('falls back to the default locale when the language tag is not accepted', () => {
    expect(formatCount(12000, 'not_a_tag')).toBe(new Intl.NumberFormat().format(12000));
  });
});

describe('formatBytes with a language', () => {
  it('writes the decimal sign of the given language and keeps the number of decimals', () => {
    expect(formatBytes(1.5 * 1024 ** 3, 'sv')).toBe('1,50 GiB');
    expect(formatBytes(12.5 * 1024 ** 2, 'sv')).toBe('12,5 MiB');
    expect(formatBytes(512 * 1024, 'sv')).toBe('512 KiB');
    expect(formatBytes(1.5 * 1024 ** 3, 'en')).toBe('1.50 GiB');
  });

  it('keeps the decimal point without a language and when the language tag is not accepted', () => {
    expect(formatBytes(1.5 * 1024 ** 3)).toBe('1.50 GiB');
    expect(formatBytes(1.5 * 1024 ** 3, 'not_a_tag')).toBe('1.50 GiB');
  });
});
