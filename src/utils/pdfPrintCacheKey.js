/**
 * Generated-PDF cache key helpers.
 *
 * Background prebuild and foreground print dispatch must use the same key shape.
 * Otherwise the toolbar can report a ready prebuild while the print action misses
 * the cache and starts a new PDF generation run.
 */

import { pageEditsSignature } from './pageEdits.js';

/**
 * @param {*} value
 * @returns {string}
 */
function stablePrintText(value) {
  return value == null ? '' : String(value);
}

/**
 * @param {*} value
 * @returns {'strict'|'ignore'}
 */
export function normalizePdfPrintCacheLanguageMode(value) {
  const mode = String(value || '').trim().toLowerCase();
  if (mode === 'ignore' || mode === 'none' || mode === 'language-agnostic') return 'ignore';
  return 'strict';
}

/**
 * @param {*} runtimeConfigOrOptions
 * @returns {{languageMode:string}}
 */
export function getPdfPrintCacheKeyOptions(runtimeConfigOrOptions = {}) {
  const directMode = runtimeConfigOrOptions?.languageMode ?? runtimeConfigOrOptions?.cacheLanguageMode;
  if (directMode !== undefined) {
    return { languageMode: normalizePdfPrintCacheLanguageMode(directMode) };
  }

  const pdfCfg = runtimeConfigOrOptions?.print?.pdf || runtimeConfigOrOptions?.pdf || {};
  return {
    languageMode: normalizePdfPrintCacheLanguageMode(
      pdfCfg?.cacheLanguageMode
        ?? pdfCfg?.cache?.languageMode
        ?? pdfCfg?.cache?.language
        ?? 'strict'
    ),
  };
}

/**
 * @param {*} runtimeConfigOrOptions
 * @returns {boolean}
 */
export function isPdfPrintCacheLanguageIgnored(runtimeConfigOrOptions = {}) {
  return getPdfPrintCacheKeyOptions(runtimeConfigOrOptions).languageMode === 'ignore';
}

/**
 * @param {Array<number>=} pageNumbers
 * @returns {Array<number>}
 */
export function normalizePdfPrintCachePageNumbers(pageNumbers = []) {
  return (Array.isArray(pageNumbers) ? pageNumbers : [])
    .map((value) => Math.floor(Number(value) || 0))
    .filter((value) => value > 0);
}

/**
 * Compare the content-affecting print settings that determine whether an existing
 * generated PDF can be reused. `printAction` is intentionally excluded because
 * printing and saving the same prepared PDF use identical PDF bytes.
 * `options.pageEdits` (utils/pageEdits.js) are the session edits the pages are printed with. The
 * edits of the pages in the job are part of the key, so a PDF built before an edit is not handed
 * out after it, while an edit to a page outside the job leaves the entry valid. A job that leaves
 * the edits out (`detail.includePageEdits === false`) has the key of the unedited pages, which is
 * what it prints. `options.pageEditsZoom` is the view's base zoom: it is part of the key for a
 * moved page, whose raster depends on it.
 * @param {*} detail
 * @param {Array<number>=} pageNumbers
 * @param {*=} options
 * @returns {string}
 */
export function getPdfPrintCacheKey(detail, pageNumbers = [], options = {}) {
  const cacheOptions = getPdfPrintCacheKeyOptions(options);
  const ignoreLanguage = cacheOptions.languageMode === 'ignore';
  const pages = normalizePdfPrintCachePageNumbers(pageNumbers);
  return JSON.stringify({
    languageMode: cacheOptions.languageMode,
    pageScope: detail?.activeScope === 'compare-both' ? 'compare-both' : 'pages',
    pages,
    pageEdits: detail?.includePageEdits === false ? '' : pageEditsSignature(options?.pageEdits, pages, options?.pageEditsZoom),
    reason: ignoreLanguage ? '' : stablePrintText(detail?.reason),
    reasonValue: stablePrintText(detail?.reasonSelection?.value),
    reasonFreeText: stablePrintText(detail?.reasonSelection?.freeText),
    forWhom: stablePrintText(detail?.forWhom),
    printFormat: ignoreLanguage ? '' : stablePrintText(detail?.printFormat),
    printFormatValue: stablePrintText(detail?.printFormatValue),
    printFormatSelectionValue: stablePrintText(detail?.printFormatSelection?.value),
    pdfOrientation: stablePrintText(detail?.pdfOrientation || 'auto'),
  });
}

/**
 * Active-page PDF output is a capture of the surface on screen. It is not reused as a later
 * print cache entry; the multi-page outputs are, keyed with their pages' session edits
 * (see getPdfPrintCacheKey).
 * @param {*} detail
 * @returns {boolean}
 */
export function canReuseGeneratedPdfPrint(detail) {
  return detail?.printBackend === 'pdf' && detail?.mode !== 'active';
}

/**
 * @param {Array<number>=} pageNumbers
 * @param {number=} sessionTotalPages
 * @returns {boolean}
 */
export function isFullSessionPageSequence(pageNumbers = [], sessionTotalPages = 0) {
  const total = Math.max(0, Math.floor(Number(sessionTotalPages) || 0));
  const pages = normalizePdfPrintCachePageNumbers(pageNumbers);
  return total > 0
    && pages.length === total
    && pages.every((pageNumber, index) => pageNumber === index + 1);
}
