// File: src/utils/pdfResolutionBoost.js
/**
 * File: src/utils/pdfResolutionBoost.js
 *
 * What a control needs to know about the PDF resolution boost of one page: whether the page is a
 * PDF page at all, and where its boost stands. The boost itself and its state live in the viewer
 * context (`enhancePdfPageResolution`, `pdfResolutionBoostState` in contexts/ViewerProvider.jsx);
 * the controls that offer it (the pane's zone, and the main toolbar while fine tuning is turned
 * off) read it through here, so they agree on what they show.
 */

/**
 * @typedef {('available'|'pending'|'done'|'maxed')} PdfResolutionBoostStatus
 * - `available`: the page can be rendered once more at a higher resolution.
 * - `pending`:   that render is running.
 * - `done`:      the page has been boosted.
 * - `maxed`:     the page already renders at the highest safe resolution.
 */

/**
 * The key the viewer context files a page's boost under. The same document can be listed twice in a
 * session and then has the same source key both times, so the page's place in the session
 * (`allPagesIndex`) is part of the key when the page has one.
 * @param {*} page
 * @returns {string} Empty when the page has no source to name it by.
 */
export function makePdfResolutionPageKey(page) {
  const sourceKey = String(page?.sourceKey || '');
  if (!sourceKey) return '';
  const sourcePageKey = `${sourceKey}:${Math.max(0, Number(page?.pageIndex) || 0)}`;
  const sessionIndex = page?.allPagesIndex;
  return Number.isInteger(sessionIndex) ? `${sourcePageKey}:${sessionIndex}` : sourcePageKey;
}

/**
 * @param {*} page
 * @returns {boolean}
 */
export function isPdfPage(page) {
  return String(page?.fileExtension || '').toLowerCase() === 'pdf';
}

/**
 * Where the boost of one page stands.
 * @param {*} page
 * @param {({ boostedKeys:Array<string>, pendingKeys:Array<string>, maxedKeys:Array<string> }|null|undefined)} boostState
 *   The viewer context's `pdfResolutionBoostState`; a missing list reads as empty.
 * @returns {(PdfResolutionBoostStatus|null)} Null when the page is not a PDF page: there is no boost to offer.
 */
export function readPdfResolutionBoostStatus(page, boostState) {
  if (!isPdfPage(page)) return null;
  const key = makePdfResolutionPageKey(page);
  const has = (keys) => !!key && Array.isArray(keys) && keys.includes(key);
  if (has(boostState?.pendingKeys)) return 'pending';
  if (has(boostState?.boostedKeys)) return 'done';
  if (has(boostState?.maxedKeys)) return 'maxed';
  return 'available';
}
