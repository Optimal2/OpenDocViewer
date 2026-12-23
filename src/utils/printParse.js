// File: src/utils/printParse.js
/**
 * File: src/utils/printParse.js
 *
 * OpenDocViewer — Print Sequence Parser
 *
 * PURPOSE
 *   Parse a user-entered "Custom pages" string into a sequence of page indices.
 *   Supports ascending ranges (2-5) and descending ranges (5-2).
 *   Accepts whitespace, commas or semicolons as separators and typographic dashes in ranges.
 *   Ignores other characters, except between digits: "1.3" is an error, never page 13.
 */

import i18next from 'i18next';

/**
 * Result of parsing a custom pages string.
 * @typedef {Object} ParseResult
 * @property {boolean} ok
 * @property {(Array.<number>|undefined)} sequence
 * @property {(string|undefined)} error
 */

/**
 * Tiny helper to translate with safe fallback.
 * @param {string} key
 * @param {string} defaultValue
 * @param {Object=} options
 * @returns {string}
 */
function tr(key, defaultValue, options) {
  try {
    return i18next.t(key, { ns: 'common', defaultValue, ...(options || {}) });
  } catch {
    return defaultValue;
  }
}

/**
 * Parse "Custom pages" into a sequence.
 * - Ranges may ascend (2-5) or descend (5-2)
 * - Any dash or minus sign makes a range
 * - Separators are whitespace (tabs, new lines and no-break spaces included), commas or semicolons
 * - Another character between two digits is an error, so digits never join into another page
 * - Returns { ok:false, error:string } on failure
 *
 * @param {*} text
 * @param {number} totalPages
 * @returns {ParseResult}
 */
export function parsePrintSequence(text, totalPages) {
  const max = Math.max(1, Number(totalPages) || 1);

  const separated = String(text ?? '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/[,;\s]+/g, ' ');

  const joined = separated.split(' ').find((token) => /\d[^0-9\- ]+\d/.test(token));
  if (joined) {
    return { ok: false, error: tr('printDialog.errors.invalidToken', 'Invalid token "{token}".', { token: joined }) };
  }

  const cleaned = separated
    .replace(/[^0-9\- ]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return { ok: false, error: tr('printDialog.errors.enterAtLeastOne', 'Enter at least one page or range.') };
  }

  /** @type {Array.<number>} */
  const out = [];

  const tokens = cleaned.split(' ').filter(Boolean);
  for (const tok of tokens) {
    if (tok.includes('--') || tok.startsWith('-') || tok.endsWith('-')) {
      return { ok: false, error: tr('printDialog.errors.invalidToken', 'Invalid token "{token}".', { token: tok }) };
    }

    if (tok.includes('-')) {
      const parts = tok.split('-');
      if (parts.length !== 2) {
        return { ok: false, error: tr('printDialog.errors.invalidRange', 'Invalid range "{range}".', { range: tok }) };
      }
      const a = Number.parseInt(parts[0], 10);
      const b = Number.parseInt(parts[1], 10);
      if (!Number.isFinite(a) || !Number.isFinite(b)) {
        return { ok: false, error: tr('printDialog.errors.invalidRange', 'Invalid range "{range}".', { range: tok }) };
      }
      if (a < 1 || b < 1) return { ok: false, error: tr('printDialog.errors.valuesPositive', 'Values must be positive.') };
      if (a > max || b > max) return { ok: false, error: tr('printDialog.errors.highestAllowed', 'The highest allowed page is {total}.', { total: max }) };

      if (a <= b) {
        for (let n = a; n <= b; n++) out.push(n);
      } else {
        for (let n = a; n >= b; n--) out.push(n);
      }
      continue;
    }

    const n = Number.parseInt(tok, 10);
    if (!Number.isFinite(n)) {
      return { ok: false, error: tr('printDialog.errors.invalidNumber', 'Invalid number "{value}".', { value: tok }) };
    }
    if (n < 1) return { ok: false, error: tr('printDialog.errors.valuesPositive', 'Values must be positive.') };
    if (n > max) return { ok: false, error: tr('printDialog.errors.highestAllowed', 'The highest allowed page is {total}.', { total: max }) };
    out.push(n);
  }

  if (!out.length) return { ok: false, error: tr('printDialog.errors.noPagesSelected', 'No pages selected.') };
  return { ok: true, sequence: out };
}
