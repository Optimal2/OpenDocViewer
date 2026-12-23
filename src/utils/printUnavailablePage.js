// File: src/utils/printUnavailablePage.js
/**
 * OpenDocViewer — Stand-in sheet for a page that could not be loaded.
 *
 * A printed job keeps the position of every requested page. A page without an image is printed as
 * a sheet that names the page, in direct print and in the generated PDF alike, so a missing page is
 * seen on paper and no other page takes its place.
 */

import i18next from 'i18next';

const DEFAULT_TEXT = 'Page {page} could not be loaded.';

/**
 * Number the user knows the page by: its place in the session.
 *
 * @param {Array<*>|undefined} pageContexts Page contexts aligned with the printed pages.
 * @param {Array<number>|undefined} pageNumbers Requested page numbers aligned with the printed pages.
 * @param {number} index Position in the printed job.
 * @returns {number}
 */
export function resolvePrintedPageNumber(pageContexts, pageNumbers, index) {
  const candidates = [
    Array.isArray(pageContexts) ? pageContexts[index]?.originalPageNumber : undefined,
    Array.isArray(pageNumbers) ? pageNumbers[index] : undefined,
  ];
  for (const candidate of candidates) {
    const number = Math.floor(Number(candidate));
    if (Number.isFinite(number) && number > 0) return number;
  }
  return index + 1;
}

/**
 * @param {number} pageNumber
 * @returns {string} Text of the stand-in sheet in the active language.
 */
export function getUnavailablePageText(pageNumber) {
  const page = String(pageNumber);
  let text = '';
  try {
    text = i18next.t('print.unavailablePage', { ns: 'common', defaultValue: DEFAULT_TEXT, page });
  } catch {
    // The default text below is used.
  }
  return String(text || DEFAULT_TEXT).replace('{page}', page);
}
