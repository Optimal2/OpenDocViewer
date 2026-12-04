// File: src/utils/pageEdits.js
/**
 * File: src/utils/pageEdits.js
 *
 * A page's session edits as one value: its transform (utils/compareTransform.js, whose rotation
 * carries the 90-degree turns) and its image adjustment (utils/imageAdjustments.js). The viewer
 * keeps both per original page number while the documents are open; this module is what lets the
 * surfaces away from the large view read them: the thumbnails and the multi-page print.
 *
 * Only edited pages are in a page-edit map. An unedited session therefore has an empty map, and
 * every consumer returns early on it.
 *
 * @module pageEdits
 */

import {
  IDENTITY_COMPARE_TRANSFORM,
  isIdentityCompareTransform,
  normalizeCompareTransform,
  splitTransformRotation,
} from './compareTransform.js';
import { buildImageFilter, hasImageAdjustment, pickStoredImageAdjustments } from './imageAdjustments.js';

/**
 * @typedef {Object} PageEdit
 * @property {{ scale:number, dx:number, dy:number, rotation:number }} transform
 * @property {{ brightness:number, contrast:number, grayscale:number, invert:boolean }} image
 */

/** @typedef {Map<number, PageEdit>} PageEdits Edited pages by original page number. */

/** The page-edit map of a session without edits. Never mutated. */
export const EMPTY_PAGE_EDITS = new Map();

const NEUTRAL_IMAGE = Object.freeze(pickStoredImageAdjustments(null));

/**
 * @param {*} value
 * @returns {(number|null)} A positive whole page number, or null.
 */
function toPageNumber(value) {
  const numeric = Math.floor(Number(value));
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

/**
 * Join the two per-page stores into one map of edited pages.
 *
 * @param {(Map<*, Object>|null|undefined)} transformsByPage  Transform per original page number.
 * @param {(Map<*, Object>|null|undefined)} imagesByPage      Image adjustment per original page number.
 * @returns {PageEdits} Only the pages with a transform or image adjustment off neutral.
 */
export function buildPageEdits(transformsByPage, imagesByPage) {
  /** @type {PageEdits} */
  const edits = new Map();
  const pageNumbers = new Set();
  transformsByPage?.forEach?.((_value, key) => pageNumbers.add(key));
  imagesByPage?.forEach?.((_value, key) => pageNumbers.add(key));
  pageNumbers.forEach((key) => {
    const pageNumber = toPageNumber(key);
    if (pageNumber == null) return;
    const transform = normalizeCompareTransform(transformsByPage?.get?.(key));
    const image = pickStoredImageAdjustments(imagesByPage?.get?.(key));
    if (isIdentityCompareTransform(transform) && !hasImageAdjustment(image)) return;
    edits.set(pageNumber, { transform, image });
  });
  return edits.size > 0 ? edits : EMPTY_PAGE_EDITS;
}

/**
 * One edit as a stable string: equal strings mean the same printed and shown page.
 *
 * @param {(PageEdit|null|undefined)} edit
 * @returns {string} '' for no edit.
 */
export function pageEditKey(edit) {
  if (!edit) return '';
  const t = edit.transform || IDENTITY_COMPARE_TRANSFORM;
  const i = edit.image || NEUTRAL_IMAGE;
  return [t.scale, t.dx, t.dy, t.rotation, i.brightness, i.contrast, i.grayscale, i.invert ? 1 : 0].join('/');
}

/**
 * Whether the edit moves the page. A position offset is kept in CSS pixels, so its raster depends
 * on the base zoom of the view (utils/pageEditRaster.js); no other field of an edit does.
 *
 * @param {(PageEdit|null|undefined)} edit
 * @returns {boolean}
 */
function editHasOffset(edit) {
  return !!edit?.transform && (edit.transform.dx !== 0 || edit.transform.dy !== 0);
}

/**
 * @param {(PageEdits|null|undefined)} pageEdits
 * @returns {boolean} Whether any edited page is moved, so that its print depends on the base zoom.
 */
export function pageEditsDependOnZoom(pageEdits) {
  if (!pageEdits || pageEdits.size === 0) return false;
  for (const edit of pageEdits.values()) {
    if (editHasOffset(edit)) return true;
  }
  return false;
}

/**
 * The edits of a set of pages as one string, for cache keys and effect dependencies. Pages
 * outside the set do not count, so an edit to one page leaves a cached output of other pages valid.
 * A moved page's part also carries the base zoom, since its raster differs with it.
 *
 * @param {(PageEdits|null|undefined)} pageEdits
 * @param {(Array<number>|null)=} pageNumbers  Original page numbers; omitted or null means every edited page.
 * @param {(number|null)=} zoom  Base zoom of the view the pages are rastered at; 1 when not given.
 * @returns {string} '' when none of the pages is edited.
 */
export function pageEditsSignature(pageEdits, pageNumbers = null, zoom = null) {
  if (!pageEdits || pageEdits.size === 0) return '';
  const wanted = Array.isArray(pageNumbers)
    ? new Set(pageNumbers.map(toPageNumber).filter((value) => value != null))
    : null;
  const parts = [];
  Array.from(pageEdits.keys()).sort((a, b) => a - b).forEach((pageNumber) => {
    if (wanted && !wanted.has(pageNumber)) return;
    const edit = pageEdits.get(pageNumber);
    const zoomPart = editHasOffset(edit) ? `@${Number(zoom) > 0 ? Number(zoom) : 1}` : '';
    parts.push(`${pageNumber}:${pageEditKey(edit)}${zoomPart}`);
  });
  return parts.join('|');
}

/**
 * Page numbers as a short sorted list for a label: a run of three or more is joined with an en
 * dash ("5–7"), and a list of more than `maxParts` parts ends in "+N" for the N pages left out.
 *
 * @param {(Array<number>|null|undefined)} pageNumbers
 * @param {number=} maxParts  Most parts (single pages or runs) shown before the rest is counted.
 * @returns {{ text:string, full:string, hidden:number }} `full` is the list without the cut.
 */
export function formatPageNumberList(pageNumbers, maxParts = 8) {
  const sorted = Array.from(new Set((Array.isArray(pageNumbers) ? pageNumbers : []).map(toPageNumber).filter((value) => value != null)))
    .sort((a, b) => a - b);
  /** @type {Array<{ text:string, count:number }>} */
  const parts = [];
  for (let i = 0; i < sorted.length;) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j += 1;
    if (j - i >= 2) {
      parts.push({ text: `${sorted[i]}\u2013${sorted[j]}`, count: j - i + 1 });
      i = j + 1;
    } else {
      parts.push({ text: String(sorted[i]), count: 1 });
      i += 1;
    }
  }
  const full = parts.map((part) => part.text).join(', ');
  const limit = Math.max(1, Math.floor(Number(maxParts) || 0));
  if (parts.length <= limit) return { text: full, full, hidden: 0 };
  const hidden = parts.slice(limit).reduce((sum, part) => sum + part.count, 0);
  return { text: `${parts.slice(0, limit).map((part) => part.text).join(', ')} +${hidden}`, full, hidden };
}

/**
 * @param {(PageEdits|null|undefined)} a
 * @param {(PageEdits|null|undefined)} b
 * @returns {boolean} Whether both maps hold the same edits for the same pages.
 */
export function samePageEdits(a, b) {
  if (a === b) return true;
  if ((a?.size || 0) !== (b?.size || 0)) return false;
  return pageEditsSignature(a) === pageEditsSignature(b);
}

/**
 * What a small copy of the page (a thumbnail) can show of an edit: the quarter turn and the image
 * filter are exact, the rest of the transform (zoom, position, fine angle) is only flagged.
 *
 * @param {(PageEdit|null|undefined)} edit
 * @returns {{ edited:boolean, quarterTurn:number, filter:string, fine:boolean }}
 */
export function describePageEdit(edit) {
  if (!edit) return { edited: false, quarterTurn: 0, filter: '', fine: false };
  const transform = normalizeCompareTransform(edit.transform);
  const { quarterTurn, residual } = splitTransformRotation(transform.rotation);
  return {
    edited: true,
    quarterTurn,
    filter: hasImageAdjustment(edit.image) ? buildImageFilter(edit.image) : '',
    fine: transform.scale !== 1 || transform.dx !== 0 || transform.dy !== 0 || residual !== 0,
  };
}
