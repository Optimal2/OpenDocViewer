// File: src/utils/printDateTime.js
/**
 * The date and time a generated PDF prints in its header and footer. A kept or prebuilt PDF may only
 * be handed out while a PDF made now would show the same text.
 */

import { formatDateTokens } from './printTemplate.js';

/** `{{now}}`, `${date}`, `{{time||'-'}}`: the built-in tokens, not a path such as `{{metadata.date}}`. */
const DATE_TIME_TOKEN_RE = /(?:\{\{|\$\{)\s*(now|date|time)\s*(?:\|\||\})/gi;

/**
 * The built-in date and time tokens of the header and footer. Every language of a localized template
 * counts, because the text is resolved in the UI language when the PDF is made. As in the PDF itself,
 * only `enabled: false` turns a header or footer off.
 * @param {*} runtimeConfig
 * @returns {Array<string>} Sorted, without duplicates: 'date', 'now', 'time'.
 */
export function getPrintedDateTimeTokens(runtimeConfig) {
  const names = new Set();
  for (const overlay of [runtimeConfig?.printHeader, runtimeConfig?.printFooter]) {
    if (!overlay || overlay.enabled === false) continue;
    const template = overlay.template;
    const texts = template && typeof template === 'object' ? Object.values(template) : [template];
    for (const text of texts) {
      if (typeof text !== 'string') continue;
      for (const match of text.matchAll(DATE_TIME_TOKEN_RE)) names.add(match[1].toLowerCase());
    }
  }
  return Array.from(names).sort();
}

/**
 * The date and time text a PDF made at `date` prints. Two PDFs with the same text here have the same
 * header and footer as far as the time is concerned.
 * @param {*} runtimeConfig
 * @param {Date} date
 * @returns {string} Empty when no date or time is printed.
 */
export function getPrintedDateTimeText(runtimeConfig, date) {
  const values = formatDateTokens(date);
  return getPrintedDateTimeTokens(runtimeConfig).map((name) => values[name]).join('|');
}
