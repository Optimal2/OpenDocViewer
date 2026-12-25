// File: src/utils/printPdf.js
/**
 * File: src/utils/printPdf.js
 *
 * OpenDocViewer — Generated PDF print backend.
 *
 * PURPOSE
 *   Build a printable PDF from already-rendered page image URLs. This backend is intended as a
 *   browser-preview alternative for larger jobs where Chromium/Edge is slow to build print preview
 *   from a many-page HTML/IMG document.
 */

import i18next from 'i18next';
import DOMPurify from 'dompurify';
import logger from '../logging/systemLogger.js';
import { applyTemplateTokensEscaped, makeBaseTokenContext, makePageTokenContext, resolveCopyMarkerText } from './printTemplate.js';
import { resolveLocalizedValue } from './localizedValue.js';
import { isSafeImageSrc } from './printSanitize.js';
import { resolveWatermarkAssetSrc } from './printWatermark.js';
import { resolveRecommendedWorkerCount } from './documentLoadingConfig.js';
import { createPdfWithWorkerDispatcher, resolveAutoPdfWorkerBatchSize } from './pdfWorkerDispatcher.js';
import { composeCompareCurtainCanvas, composeCompareOverlayCanvas, isPageUnavailable, resolvePrintableSurface } from './printCore.js';
import { getTrackedObjectUrlSourceFormat } from './objectUrlRegistry.js';
import { normalizePdfLayoutValue } from './pdfLayout.js';
import { drawPdfHeaderMarker, drawPdfText, drawUnavailablePdfPage, fitsBuiltInPdfFont, measurePdfText } from './pdfTextEncoding.js';
import { getUnavailablePageText, resolvePrintedPageNumber } from './printUnavailablePage.js';
import { ORIENTATION_PROBE_BYTES, readImageOrientation, readJpegOrientation } from './imageOrientation.js';

/**
 * Escape regular-expression metacharacters in literal text.
 * @param {string} value Literal text that will be embedded in a RegExp pattern.
 * @returns {string} Text escaped for safe RegExp construction.
 */
function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// A4 page dimensions in PostScript points. jsPDF uses 1 pt = 1/72 inch.
const A4_PAGE_PT = Object.freeze({ width: 595.28, height: 841.89 });
const A4_PORTRAIT = [A4_PAGE_PT.width, A4_PAGE_PT.height];
const A4_LANDSCAPE = [A4_PAGE_PT.height, A4_PAGE_PT.width];
const DEFAULT_PDF_FILENAME = 'opendocviewer-print.pdf';
const PAGE_NUMBER_TOKEN = '{page}';
const HEADER_FOOTER_COLOR = Object.freeze([35, 35, 35]);
const FOOTER_COLOR = Object.freeze([70, 70, 70]);
const MAX_HEADER_FOOTER_LINES = 3;
const MAX_FOOTER_LINES = 2;
const HEADER_FOOTER_LINE_HEIGHT = 1.18;
const HEADER_FOOTER_RESERVE_PADDING_PT = 2;
const FOOTER_FONT_SIZE_REDUCTION = 0.5;
const MIN_WATERMARK_FONT_SIZE = 70;
const WATERMARK_FONT_SCALE = 0.19;
const WATERMARK_OPACITY = 0.09;
// Keep PDF and HTML watermarks visually aligned. 0 degrees means centered horizontal text.
const WATERMARK_ROTATION_ANGLE = 0;
const WATERMARK_SHADOW_OFFSET = 1.4;
// Prepared transparent watermark PNGs are intentionally wide and centered. Use most of
// the printable width while leaving margins so COPY/KOPIA reads as a page watermark.
const WATERMARK_IMAGE_WIDTH_SCALE = 0.82;
// Cap image watermark height so very narrow/tall pages do not let the PNG cover the
// document body. Text watermarks use their own font-scale path above.
const WATERMARK_IMAGE_MAX_HEIGHT_SCALE = 0.42;
const JPEG_FALLBACK_DEFAULT_QUALITY = 0.9;
const JPEG_FALLBACK_MIN_QUALITY = 0.6;
const JPEG_FALLBACK_MAX_CANVAS_DIMENSION = 4096;
const UPRIGHT_JPEG_QUALITY = 0.95;
const PDF_COLUMN_GAP_PT = 12;
const PDF_COLUMN_MIN_WIDTH_PT = 32;
// Two-column flow rows reserve a little less than half the width for the left
// label/title side so the right metadata side can hold longer patient/context text.
const TWO_COLUMN_LEFT_WIDTH_RATIO = 0.42;
const PDF_WORKER_PAGE_THRESHOLD = 10;
const PDF_WORKER_MAX_COUNT = 32;
// Move the progress bar slightly as a page enters expensive synchronous jsPDF work.
// The completed page count still stays integer-based in the user-facing text.
const PDF_PROGRESS_PAGE_START_FRACTION = 0.35;
const ONE_MINUTE_MS = 60 * 1000;
// Browsers do not expose a reliable completion event for synthetic blob downloads.
// Keep the generated URL alive long enough for slow "save as" flows, then revoke it
// as a leak-prevention fallback.
const DOWNLOAD_OBJECT_URL_REVOKE_DELAY_MS = 2 * ONE_MINUTE_MS;
// Keep the PDF iframe/blob alive after afterprint because some browsers fire afterprint when
// the preview UI opens or while it still depends on the blob. Short cleanup can blank pages
// if the user waits before continuing from the browser print dialog.
const PRINT_IFRAME_AFTERPRINT_CLEANUP_DELAY_MS = 2 * ONE_MINUTE_MS;
// The iframe load event is normally enough to invoke printing, but blob iframe load
// events can be missed in some browsers. This fallback prints after a short delay, unless the
// frame still shows its empty first document.
const PRINT_IFRAME_LOAD_FALLBACK_TIMEOUT_MS = 1800;
// How long a frame that has not reached the PDF by then may go on loading.
const PRINT_IFRAME_LOAD_DEADLINE_MS = 15000;
// Give the hidden PDF iframe a brief moment to finish navigation before focus/print.
const PRINT_IFRAME_FOCUS_DELAY_MS = 250;
const GENERATED_PDF_PREVIEW_FAILURE_HINT = 'The browser could not open the generated PDF print preview. Allow pop-ups for this site or use Save PDF instead.';
const ELLIPSIS = '...';
const SAFE_IMAGE_SOURCE_HINT = 'Expected data:image/* data URLs, blob: URLs, or http(s) image URLs that the browser can load.';
const SUPPORTED_PDF_IMAGE_FORMATS = 'PNG, JPEG, and WebP';
const SUPPORTED_PDF_IMAGE_FORMAT_HINT = `Supported generated-PDF image formats are ${SUPPORTED_PDF_IMAGE_FORMATS}.`;
const JSPDF_LOAD_ERROR_HINT = "Verify that the jsPDF package is installed and exposes the jsPDF constructor. This module uses the bare npm specifier import('jspdf'), so the build configuration must resolve and bundle npm package imports and dynamic imports. Check the jsPDF package documentation for API or packaging changes.";
/** `code` of the error when the PDF library itself could not be fetched (usePrintPipeline.js). */
const PDF_LIBRARY_LOAD_FAILED = 'pdf-library-load-failed';
const BOLD_FONT_WEIGHT_THRESHOLD = 600;
const DEPRECATED_PRINTABLE_URL_EXPORT_HANDLES = new WeakSet();
const BLOCK_LEVEL_ELEMENTS = Object.freeze([
  'address',
  'article',
  'aside',
  'blockquote',
  'div',
  'footer',
  'header',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'li',
  'main',
  'p',
  'section',
  'tr',
]);
const PDF_TEMPLATE_ALLOWED_TAGS = Object.freeze([
  ...BLOCK_LEVEL_ELEMENTS,
  'b',
  'br',
  'em',
  'i',
  'span',
  'strong',
]);
const PDF_TEMPLATE_ALLOWED_ATTRIBUTES = Object.freeze(['class', 'style']);
// Header/footer template CSS is intentionally a small subset with simple ASCII class
// selectors. Full CSS identifier parsing (Unicode escapes, nested at-rules, etc.) is
// outside the generated-PDF fallback scope. Declaration values that contain braces,
// including quoted values such as `content:"{"`, are not supported by this regex parser.
const CSS_RULE_RE = /([^{}]+)\{([^{}]*)\}/g;
const CSS_CLASS_SELECTOR_RE = /\.([A-Za-z0-9_-]+)/g;
const CSS_SELECTOR_LIST_SEPARATOR_RE = /,/;
const CSS_DESCENDANT_SELECTOR_SEPARATOR_RE = /\s+/;
const CSS_DECLARATION_SEPARATOR_RE = /;/;
const RICH_TEXT_LINE_BREAK_RE = /\r\n|\r|\n/;
const RICH_TEXT_COLLAPSIBLE_WHITESPACE_RE = /[ \t\f\v]+/g;
const RICH_SEGMENT_WHITESPACE_RE = /\s+/g;
// Space before the first word is part of the token: it separates the segment from the one before.
const RICH_SEGMENT_WORD_TOKEN_RE = /\s*\S+\s*|\s+/g;
const IMAGE_SOURCE_DESCRIPTION_MAX_CHARS = 160;
const IMAGE_SOURCE_DESCRIPTION_PREFIX_CHARS = 120;
const DISALLOWED_TEMPLATE_ELEMENT_NAMES = Object.freeze([
  'script',
  'style',
  'template',
  'noscript',
  'iframe',
  'object',
  'embed',
]);
const DISALLOWED_TEMPLATE_ELEMENT_PATTERN = DISALLOWED_TEMPLATE_ELEMENT_NAMES.map(escapeRegExp).join('|');
const DISALLOWED_TEMPLATE_TAG_RE = new RegExp(`<\\s*(\\/?)\\s*(${DISALLOWED_TEMPLATE_ELEMENT_PATTERN})\\b[^>]*>`, 'gi');
const DISALLOWED_TEMPLATE_CLOSING_TAG_PATTERNS = Object.freeze(
  Object.fromEntries(
    DISALLOWED_TEMPLATE_ELEMENT_NAMES.map((name) => [
      name,
      new RegExp(`<\\s*\\/\\s*${name}\\b[^>]*>`, 'i'),
    ])
  )
);

/**
 * @typedef {Object} PdfPrintOptions
 * @property {string=} reason
 * @property {string=} forWhom
 * @property {string=} printFormat
 * @property {Object=} reasonSelection
 * @property {Object=} printFormatSelection
 * @property {Object=} bundle
 * @property {Date=} printedAt Time the header and footer show; the time the PDF is made when left out.
 * @property {Array<*>=} pageContexts
 * @property {Array<number>=} pageNumbers Page numbers aligned with the printed pages, for the stand-in sheets.
 * @property {Object=} printHeaderCfg
 * @property {Object=} printFooterCfg
 * @property {Object=} printFormatCfg
 * @property {Object=} pdfCfg
 * @property {'auto'|'portrait'|'landscape'=} pdfOrientation
 * @property {AbortSignal=} signal Optional AbortSignal to cancel PDF generation.
 * @property {function(Object): void=} onProgress
 * @property {function(number): void=} onUnavailablePage Called with the page number of each stand-in sheet.
 * @property {boolean=} deferOutput When true, generate and return the PDF Blob without printing/downloading it.
 * @property {PdfPrintLanguage=} printLanguage Set by withPrintLanguage when the job starts.
 */

/**
 * The language of one PDF job, in the shape resolveLocalizedValue and resolveWatermarkAssetSrc read.
 * @typedef {Object} PdfPrintLanguage
 * @property {string=} language
 * @property {string=} resolvedLanguage
 * @property {Object=} options i18next options, for the fallback languages.
 * @property {string} unavailablePageText Text of a stand-in sheet, with PAGE_NUMBER_TOKEN for the number.
 */

/**
 * @typedef {Object} PdfTextStyleHints
 * @property {boolean=} bold
 * @property {boolean=} italic
 * @property {string=} align
 * @property {boolean=} displayFlex
 * @property {boolean=} spaceBetween
 * @property {boolean=} hidden
 */

/**
 * @typedef {Object} PdfTemplateCssStyleRule
 * @property {Array<Array<string>>} selectorParts
 * @property {PdfTextStyleHints} declarations
 */

/**
 * @typedef {Object} PdfRichSegment
 * @property {string} text
 * @property {boolean=} bold
 * @property {boolean=} italic
 * @property {string=} align
 */

/**
 * @typedef {Object} PdfRichColumn
 * @property {string} align
 * @property {Array<PdfRichSegment>} segments
 * @property {number=} width
 * @property {number=} xOffset
 */

/**
 * @typedef {Array<PdfRichSegment>|{columns: Array<PdfRichColumn>}} PdfRichLine
 */

/**
 * Convert a value to a finite number for PDF layout calculations.
 * @param {*} value Value to convert with Number().
 * @returns {number} Converted finite number, or 0 when the value is not numeric.
 */
function asNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Normalize canvas/PDF image quality to the browser-supported 0..1 range.
 * @param {*} value
 * @param {number} rawDefaultValue Default value, normalized with the same quality policy.
 * @param {number=} minValue Optional quality floor for readability-sensitive fallbacks.
 * @returns {number}
 */
function normalizeQuality(value, rawDefaultValue, minValue = 0) {
  const n = Number(value);
  const min = clamp01(minValue);
  const candidate = Number.isFinite(n) ? n : rawDefaultValue;
  const result = Number.isFinite(candidate) ? clamp01(candidate) : clamp01(JPEG_FALLBACK_DEFAULT_QUALITY);
  return Math.max(min, result);
}

/**
 * Clamp a numeric value to the inclusive 0..1 range.
 * @param {number} value Value to clamp.
 * @returns {number} Value limited to the range 0 through 1.
 */
function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

/**
 * @returns {Error}
 */
function createAbortError() {
  try {
    return new DOMException('PDF generation was cancelled.', 'AbortError');
  } catch (constructorError) {
    logger.debug('DOMException constructor unavailable; using Error fallback for PDF cancellation', { error: String(constructorError?.message || constructorError) });
    const fallbackError = new Error('PDF generation was cancelled.');
    fallbackError.name = 'AbortError';
    return fallbackError;
  }
}

/**
 * Stop PDF generation as soon as the caller cancels the operation.
 * @param {AbortSignal|undefined} signal Optional cancellation signal.
 * @returns {void}
 * @throws {DOMException|Error} Throws an AbortError when the signal is already aborted.
 */
function throwIfAborted(signal) {
  if (signal?.aborted) throw createAbortError();
}

/**
 * Wait for work that cannot be cancelled itself, such as fetching a library file, but stop waiting
 * as soon as the caller cancels. The work goes on unobserved: its result is kept by the module
 * loader for the next job, and a late failure is not reported as unhandled.
 * @template T
 * @param {Promise<T>} work
 * @param {AbortSignal|undefined} signal Optional cancellation signal.
 * @returns {Promise<T>} Rejects with an AbortError when the signal is aborted first.
 */
function waitUnlessAborted(work, signal) {
  if (!signal) return work;
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(createAbortError());
    work.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      }
    );
    if (signal.aborted) {
      onAbort();
      return;
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Yield one browser paint opportunity so progress updates become visible before
 * expensive synchronous jsPDF operations run on the main thread.
 * @param {AbortSignal|undefined} signal Optional cancellation signal.
 * @returns {Promise<void>}
 */
async function yieldToBrowser(signal) {
  throwIfAborted(signal);
  await new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => resolve());
      return;
    }
    globalThis.setTimeout(resolve, 0);
  });
  throwIfAborted(signal);
}

/**
 * Check whether a CSS font-weight value should be treated as bold text.
 * @param {*} value CSS font-weight keyword or numeric weight.
 * @returns {boolean} True for bold/bolder or numeric weights >= BOLD_FONT_WEIGHT_THRESHOLD.
 */
function isBoldFontWeight(value) {
  const text = String(value || '').trim().toLowerCase();
  if (!text) return false;
  if (text === 'bold' || text === 'bolder') return true;
  const numeric = parseInt(text, 10);
  return Number.isInteger(numeric) && numeric >= BOLD_FONT_WEIGHT_THRESHOLD;
}

/**
 * @param {string} style
 * @returns {PdfTextStyleHints}
 */
function parseTextStyleDeclarations(style) {
  const result = {};
  const text = String(style || '');
  if (!text) return result;
  text.split(CSS_DECLARATION_SEPARATOR_RE).forEach((part) => {
    const separator = part.indexOf(':');
    if (separator === -1) return;
    const property = part.slice(0, separator).trim().toLowerCase();
    const value = part.slice(separator + 1).trim().toLowerCase();
    if (property === 'font-weight' && isBoldFontWeight(value)) result.bold = true;
    if (property === 'font-style' && (value === 'italic' || value === 'oblique')) result.italic = true;
    if (property === 'text-align' && ['left', 'right', 'center'].includes(value)) result.align = value;
    if (property === 'display') {
      result.hidden = value === 'none';
      if (value === 'flex') result.displayFlex = true;
    }
    if (property === 'justify-content' && value === 'space-between') result.spaceBetween = true;
  });
  return result;
}

/**
 * Parse a supported class-only selector into descendant selector parts.
 *
 * Supported examples: `.row`, `.row .meta`, `.reason.has-text .reason-output`.
 * Element-qualified selectors such as `span.meta` are accepted, but combinators,
 * IDs, attributes and pseudo selectors are intentionally outside the PDF CSS subset.
 * @param {string} selector
 * @returns {Array<Array<string>>|null}
 */
function parseTemplateCssClassSelector(selector) {
  const parts = String(selector || '')
    .trim()
    .split(CSS_DESCENDANT_SELECTOR_SEPARATOR_RE)
    .filter(Boolean);
  if (!parts.length) return null;

  const selectorParts = [];
  for (const part of parts) {
    const classNames = Array.from(part.matchAll(CSS_CLASS_SELECTOR_RE), (match) => match[1]).filter(Boolean);
    const leftover = part.replace(CSS_CLASS_SELECTOR_RE, '');
    const hasSupportedElementPrefix = !leftover || /^[A-Za-z][A-Za-z0-9-]*$/.test(leftover);
    if (!classNames.length || !hasSupportedElementPrefix) return null;
    selectorParts.push(classNames);
  }

  return selectorParts;
}

/**
 * @param {Element} element
 * @param {Array<string>} classNames
 * @returns {boolean}
 */
function elementMatchesClassSelectorPart(element, classNames) {
  return classNames.every((className) => element.classList?.contains(className));
}

/**
 * @param {Element} element
 * @param {Array<Array<string>>} selectorParts
 * @returns {boolean}
 */
function templateCssRuleMatchesElement(element, selectorParts) {
  if (!selectorParts.length) return false;
  if (!elementMatchesClassSelectorPart(element, selectorParts[selectorParts.length - 1])) return false;

  let ancestor = element.parentElement;
  for (let index = selectorParts.length - 2; index >= 0; index -= 1) {
    while (ancestor && !elementMatchesClassSelectorPart(ancestor, selectorParts[index])) {
      ancestor = ancestor.parentElement;
    }
    if (!ancestor) return false;
    ancestor = ancestor.parentElement;
  }

  return true;
}

/**
 * Parse only the small CSS subset used by trusted print header/footer templates.
 *
 * This is intentionally not a full CSS parser. Nested at-rules such as `@media` and
 * `@keyframes` are ignored by design, because generated-PDF output supports only inline
 * text hints plus simple class-based header/footer alignment. Descendant class selectors
 * are matched against the actual element ancestry so template rules such as
 * `.reason-has-text .reason-output { display:none }` behave like the HTML print path.
 * CSS declaration values with nested braces, including quoted `content: "{"`, are outside
 * this subset.
 *
 * @param {string} css
 * @returns {Array<PdfTemplateCssStyleRule>}
 */
function parseTemplateCssStyleRules(css) {
  const rules = [];
  const text = String(css || '');
  if (!text) return rules;

  for (const match of text.matchAll(CSS_RULE_RE)) {
    const selectorText = match[1] || '';
    const declarations = parseTextStyleDeclarations(match[2] || '');
    selectorText.split(CSS_SELECTOR_LIST_SEPARATOR_RE).forEach((selector) => {
      const selectorParts = parseTemplateCssClassSelector(selector);
      if (selectorParts) rules.push({ selectorParts, declarations });
    });
  }

  return rules;
}

/**
 * @param {Element} element
 * @param {Array<PdfTemplateCssStyleRule>} styleRules
 * @returns {PdfTextStyleHints}
 */
function getElementStyleHints(element, styleRules) {
  const result = {};
  styleRules.forEach((rule) => {
    if (templateCssRuleMatchesElement(element, rule.selectorParts)) {
      Object.assign(result, rule.declarations);
    }
  });
  Object.assign(result, parseTextStyleDeclarations(element.getAttribute('style') || ''));
  return result;
}

/**
 * Check whether an HTML node name should be treated as block-level in PDF text flow.
 * @param {string} nodeName Lowercase node name to test.
 * @returns {boolean} True when the node is in the supported block-level element list.
 */
function isBlockNode(nodeName) {
  return BLOCK_LEVEL_ELEMENTS.includes(nodeName);
}

/**
 * Remove elements that are never meaningful in generated PDF header/footer text.
 * DOMParser's text/html mode creates an inert detached document: scripts do not
 * execute while parsing. We still strip risky blocks first and later consume only
 * the small rich-text subset supported by this PDF renderer, not arbitrary HTML.
 * @param {string} html
 * @returns {string}
 */
function stripDisallowedTemplateElements(html) {
  const input = String(html || '');
  let output = '';
  let cursor = 0;

  for (const match of input.matchAll(DISALLOWED_TEMPLATE_TAG_RE)) {
    if (match.index === null || match.index === undefined || match.index < cursor) {
      // This tag is inside a block already removed with its closing tag.
      continue;
    }

    output += input.slice(cursor, match.index);
    cursor = match.index + match[0].length;

    const isClosingTag = !!match[1];
    const elementName = String(match[2] || '').toLowerCase();
    const closingPattern = DISALLOWED_TEMPLATE_CLOSING_TAG_PATTERNS[elementName];
    if (!isClosingTag && closingPattern) {
      const remaining = input.slice(cursor);
      const closingMatch = closingPattern.exec(remaining);
      if (closingMatch && closingMatch.index >= 0) {
        // The closing search runs on the remaining slice, so its index is relative to cursor.
        cursor += closingMatch.index + closingMatch[0].length;
      }
    }
  }

  return output + input.slice(cursor);
}

/**
 * Keep generated-PDF print templates inside the small rich-text subset consumed below.
 * DOMPurify is used before DOMParser so malformed or encoded HTML is normalized by a
 * dedicated sanitizer rather than relying only on regex pre-stripping.
 * @param {string} html
 * @returns {string}
 */
function sanitizeTemplateHtmlForPdf(html) {
  return DOMPurify.sanitize(String(html || ''), {
    ALLOWED_TAGS: PDF_TEMPLATE_ALLOWED_TAGS,
    ALLOWED_ATTR: PDF_TEMPLATE_ALLOWED_ATTRIBUTES,
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: DISALLOWED_TEMPLATE_ELEMENT_NAMES,
  });
}

/**
 * Keep only the attributes used by the generated-PDF rich text subset.
 * @param {Element|undefined|null} root
 * @returns {void}
 */
function sanitizeParsedTemplateDocument(root) {
  root?.querySelectorAll?.('*')?.forEach((element) => {
    for (const attribute of Array.from(element.attributes || [])) {
      const name = String(attribute.name || '').toLowerCase();
      if (name !== 'class' && name !== 'style') {
        element.removeAttribute(attribute.name);
      }
    }
  });
}

/**
 * @param {Array<PdfRichSegment>} segments
 * @returns {boolean}
 */
function richLineHasText(segments) {
  return Array.isArray(segments) && segments.some((segment) => String(segment?.text || '').trim());
}

/**
 * @param {*} line Rich-text line candidate.
 * @returns {boolean}
 */
function richLineIsEmpty(line) {
  if (Array.isArray(line)) return line.length === 0;
  const columns = Array.isArray(line?.columns) ? line.columns : [];
  return !columns.some((column) => Array.isArray(column?.segments) && richLineHasText(column.segments));
}

/**
 * Replace one line buffer with another while preserving the original array object.
 * @param {Array<PdfRichLine>} target
 * @param {Array<PdfRichLine>} source
 * @returns {Array<PdfRichLine>} Previous target contents.
 */
function swapRichLineBufferContents(target, source) {
  const previous = target.slice();
  target.length = 0;
  target.push(...source);
  return previous;
}

/**
 * @param {Array<PdfRichLine>} lines
 * @returns {void}
 */
function ensureWritableRichLine(lines) {
  if (!lines.length || !Array.isArray(lines[lines.length - 1])) lines.push([]);
}

/**
 * @param {Array<PdfRichLine>} lines Rich-text line buffer; appends a new empty line when a line break is needed.
 * @returns {void}
 */
function appendRichLineBreak(lines) {
  if (!lines.length || !richLineIsEmpty(lines[lines.length - 1])) lines.push([]);
}

/**
 * @param {Array<PdfRichLine>} lines
 * @param {string} text
 * @param {PdfTextStyleHints} style
 * @returns {void}
 */
function appendRichText(lines, text, style) {
  const normalized = String(text || '').replace(/\u00a0/g, ' ');
  if (!normalized) return;
  const parts = normalized.split(RICH_TEXT_LINE_BREAK_RE);
  parts.forEach((part, index) => {
    if (index > 0) appendRichLineBreak(lines);
    const collapsed = part.replace(RICH_TEXT_COLLAPSIBLE_WHITESPACE_RE, ' ');
    if (!collapsed.trim()) {
      if (lines.length && lines[lines.length - 1].length > 0) {
        const line = lines[lines.length - 1];
        line[line.length - 1].text += ' ';
      }
      return;
    }
    ensureWritableRichLine(lines);
    lines[lines.length - 1].push({
      text: collapsed,
      bold: !!style?.bold,
      italic: !!style?.italic,
      align: style?.align || 'left',
    });
  });
}

/**
 * @param {Array<PdfRichLine>} lines
 * @param {Array<PdfRichColumn>} columns
 * @returns {void}
 */
function appendRichColumnLine(lines, columns) {
  const cleanColumns = columns
    .map((column) => ({
      align: column.align || 'left',
      segments: (Array.isArray(column.segments) ? column.segments : [])
        .filter((segment) => String(segment?.text || '').trim()),
    }))
    .filter((column) => richLineHasText(column.segments));
  if (!cleanColumns.length) return;
  if (!lines.length || !richLineIsEmpty(lines[lines.length - 1])) {
    lines.push({ columns: cleanColumns });
    return;
  }
  lines[lines.length - 1] = { columns: cleanColumns };
}

/**
 * @param {Array<PdfRichLine>} richLines
 * @returns {Array<PdfRichSegment>}
 */
function flattenRichLines(richLines) {
  const segments = [];
  (Array.isArray(richLines) ? richLines : []).forEach((line, index) => {
    const columns = getRichLineColumns(line);
    columns.forEach((column, columnIndex) => {
      if ((index > 0 || columnIndex > 0) && segments.length) {
        segments[segments.length - 1].text += ' ';
      }
      segments.push(...column.segments);
    });
  });
  return segments;
}

/**
 * Parse a small, print-template-oriented HTML subset into styled text lines for jsPDF.
 * Full browser CSS layout is intentionally not attempted here; this supports the formatting
 * commonly used by ODV print headers/footers: line breaks, block breaks, bold, italic and
 * equivalent inline styles. It also recognizes simple left/right/center alignment and
 * two-column space-between rows from trusted print-template CSS.
 * @param {string} html
 * @param {string=} css
 * @returns {Array<PdfRichLine>}
 */
function htmlToRichLines(html, css = '') {
  const input = sanitizeTemplateHtmlForPdf(stripDisallowedTemplateElements(html));
  const styleRules = parseTemplateCssStyleRules(css);
  /** @type {Array<PdfRichLine>} */
  const lines = [[]];
  try {
    const doc = new DOMParser().parseFromString(input, 'text/html');
    doc.body?.querySelectorAll?.('script,style,template,noscript,iframe,object,embed')?.forEach((node) => node.remove());
    sanitizeParsedTemplateDocument(doc.body);

    /**
     * @param {Node} node
     * @param {PdfTextStyleHints} inherited
     * @returns {void}
     */
    const walk = (node, inherited) => {
      if (node.nodeType === 3) {
        appendRichText(lines, node.textContent || '', inherited);
        return;
      }

      if (node.nodeType !== 1) return;
      const element = /** @type {Element} */ (node);
      const nodeName = element.nodeName.toLowerCase();
      if (nodeName === 'br') {
        appendRichLineBreak(lines);
        return;
      }

      const styleHints = getElementStyleHints(element, styleRules);
      if (styleHints.hidden) return;
      const next = {
        bold: !!(inherited.bold || styleHints.bold || nodeName === 'b' || nodeName === 'strong'),
        italic: !!(inherited.italic || styleHints.italic || nodeName === 'i' || nodeName === 'em'),
        align: styleHints.align || inherited.align || 'left',
      };

      const block = isBlockNode(nodeName);
      if (styleHints.displayFlex && styleHints.spaceBetween) {
        if (block) appendRichLineBreak(lines);
        const children = Array.from(element.childNodes || [])
          .filter((child) => child.nodeType === 1 ||
            (child.nodeType === 3 && String(child.textContent || '').trim()));
        const columns = children.map((child, index) => {
          /** @type {Array<PdfRichLine>} */
          const childLines = [[]];
          const previousLines = swapRichLineBufferContents(lines, childLines);
          try {
            walk(child, next);
          } finally {
            // Capture the child's generated lines, then restore the parent buffer for
            // subsequent siblings. The child result is consumed below via flattenRichLines.
            swapRichLineBufferContents(childLines, lines);
            swapRichLineBufferContents(lines, previousLines);
          }

          const childStyle = child.nodeType === 1
            ? getElementStyleHints(/** @type {Element} */ (child), styleRules)
            : {};
          const align = childStyle.align || (index === children.length - 1 ? 'right' : 'left');

          return {
            align,
            segments: flattenRichLines(childLines),
          };
        });
        appendRichColumnLine(lines, columns);
        if (block) appendRichLineBreak(lines);
        return;
      }

      if (block) appendRichLineBreak(lines);
      if (nodeName === 'li') appendRichText(lines, '- ', next);
      Array.from(element.childNodes || []).forEach((child) => walk(child, next));
      if (block) appendRichLineBreak(lines);
    };

    Array.from(doc.body?.childNodes || []).forEach((node) => walk(node, {}));
  } catch (error) {
    logger.debug('PDF rich-text HTML parsing failed; falling back to plain text', { error: String(error?.message || error) });
    appendRichText(lines, input.replace(/\u00a0/g, ' '), {});
  }

  return lines
    .map(normalizeRichLine)
    .filter((line) => !richLineIsEmpty(line));
}

/**
 * Fix the language of a PDF job. The user can change the language while pages are collected or
 * drawn, and one PDF must have the same language on every page. Call it before the first await of an
 * exported function; options that already have a language are returned as they are.
 * @param {PdfPrintOptions} options
 * @returns {*} PdfPrintOptions with printLanguage always set.
 */
function withPrintLanguage(options) {
  if (options.printLanguage) return /** @type {*} */ (options);
  return {
    ...options,
    printLanguage: {
      language: i18next.language,
      resolvedLanguage: i18next.resolvedLanguage,
      options: i18next.options,
      unavailablePageText: getUnavailablePageText(/** @type {*} */ (PAGE_NUMBER_TOKEN)),
    },
  };
}

/**
 * @param {*} cfg
 * @param {Object} tokenContext
 * @param {number} page
 * @param {number} total
 * @param {PdfPrintLanguage} printLanguage
 * @returns {Array<*>}
 */
function renderOverlayRichLines(cfg, tokenContext, page, total, printLanguage) {
  if (!cfg || cfg.enabled === false) return [];
  const applyTo = cfg.applyTo || 'all';
  if (applyTo === 'first' && page !== 1) return [];
  if (applyTo === 'last' && page !== total) return [];
  const tpl = resolveLocalizedValue(cfg.template || '', printLanguage);
  if (!tpl) return [];
  const html = applyTemplateTokensEscaped(tpl, { ...tokenContext, page, totalPages: total });
  return htmlToRichLines(html, cfg.css || '');
}

/**
 * @param {string} src
 * @param {AbortSignal=} signal
 * @returns {Promise<HTMLImageElement>}
 */
function loadImage(src, signal) {
  return new Promise((resolve, reject) => {
    if (!isSafeImageSrc(src)) {
      reject(new Error(`Unsafe image source rejected for PDF generation: ${describeImageSource(src)}. ${SAFE_IMAGE_SOURCE_HINT}`));
      return;
    }
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }
    const img = new Image();
    const cleanup = () => {
      img.onload = null;
      img.onerror = null;
      try {
        signal?.removeEventListener?.('abort', onAbort);
      } catch (error) {
        logger.debug('PDF image abort listener cleanup failed', { error: String(error?.message || error) });
      }
    };
    const onAbort = () => {
      cleanup();
      try {
        img.src = '';
      } catch (error) {
        logger.debug('PDF image source reset after abort failed', { error: String(error?.message || error) });
      }
      reject(createAbortError());
    };
    img.onload = () => {
      cleanup();
      resolve(img);
    };
    img.onerror = () => {
      cleanup();
      reject(new Error(`Failed to load image for PDF generation from ${describeImageSource(src)}. ${SUPPORTED_PDF_IMAGE_FORMAT_HINT} Check that the source is accessible to the browser.`));
    };
    try {
      signal?.addEventListener?.('abort', onAbort, { once: true });
    } catch (error) {
      logger.debug('PDF image abort listener registration failed', { error: String(error?.message || error) });
    }
    img.src = src;
  });
}

/**
 * @param {*} src
 * @returns {string}
 */
function describeImageSource(src) {
  const value = sanitizeDiagnosticText(String(src || ''));
  if (!value) return '(empty source)';
  const dataMatch = /^data:([^;,]+)/i.exec(value);
  if (dataMatch) return `${dataMatch[1]} data URL (${value.length} chars)`;
  if (value.length <= IMAGE_SOURCE_DESCRIPTION_MAX_CHARS) return value;
  return `${value.slice(0, IMAGE_SOURCE_DESCRIPTION_PREFIX_CHARS)}... (${value.length} chars)`;
}

/**
 * @param {string} value
 * @returns {string}
 */
function sanitizeDiagnosticText(value) {
  const result = [];
  for (const character of value) {
    const code = character.charCodeAt(0);
    result.push(code < 32 || code === 127 ? ' ' : character);
  }
  return result.join('');
}

/**
 * @param {*} value
 * @returns {string}
 */
function describeValueType(value) {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  const type = typeof value;
  const constructorName = value?.constructor?.name;
  return constructorName ? `${type} (${constructorName})` : type;
}

/**
 * @param {Array<(string|null)>} urls A page without a URL gives null.
 * @param {AbortSignal=} signal
 * @param {function(number): void} onLoaded Called with the number of images loaded so far.
 * @param {number=} concurrency
 * @returns {Promise<Array<(HTMLImageElement|null)>>} Null also for an image that could not be loaded.
 * @throws {Error} When none of the requested images could be loaded.
 */
async function loadImagesConcurrently(urls, signal, onLoaded, concurrency = 1) {
  const results = new Array(urls.length);
  const workerCount = Math.min(Math.max(1, Number(concurrency) || 1), urls.length);
  /** @type {Error|null} */
  let loadError = null;
  let completed = 0;
  // Build the array in reverse order so pop() claims indexes in natural 0..n order
  // while keeping each claim as a simple synchronous stack operation.
  // Example: length 3 becomes [2, 1, 0], then pop() returns 0, 1, 2.
  const pendingIndexes = Array.from({ length: urls.length }, (_, index) => urls.length - 1 - index);

  // Index claiming is intentionally a synchronous pop from a private array. Keep it
  // await-free so each worker claims exactly one index before loading the image.
  const takeNextIndex = () => {
    return pendingIndexes.pop() ?? null;
  };

  const reportImageLoaded = () => {
    completed += 1;
    onLoaded(completed);
  };

  async function loadNext() {
    for (let index = takeNextIndex(); index !== null; index = takeNextIndex()) {
      throwIfAborted(signal);
      try {
        results[index] = urls[index] ? await loadImage(urls[index], signal) : null;
      } catch (error) {
        throwIfAborted(signal);
        results[index] = null;
        loadError ??= new Error(`Failed to load image ${index + 1} for PDF generation: ${String(error?.message || error)}`, { cause: error });
        logger.warn('A page image could not be loaded for PDF generation', { page: index + 1 });
      }
      reportImageLoaded();
    }
  }

  await Promise.all(Array.from({ length: workerCount }, loadNext));
  if (loadError && !results.some(Boolean)) throw loadError;
  return results;
}

/**
 * @param {HTMLImageElement} img
 * @returns {'PNG'|'JPEG'|'WEBP'|'JXL'|'AVIF'}
 */
function inferImageFormat(img) {
  const src = String(img.currentSrc || img.src || '').toLowerCase();
  const sourceFormat = getTrackedObjectUrlSourceFormat(src);
  if (sourceFormat === 'image/jxl') return 'JXL';
  if (sourceFormat === 'image/avif') return 'AVIF';
  if (src.startsWith('data:image/jxl')) return 'JXL';
  if (src.startsWith('data:image/avif')) return 'AVIF';
  if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg')) return 'JPEG';
  if (src.startsWith('data:image/png')) return 'PNG';
  if (src.startsWith('data:image/webp')) return 'WEBP';
  const extension = imageExtensionFromUrl(src);
  if (extension === 'jxl') return 'JXL';
  if (extension === 'avif') return 'AVIF';
  if (extension === 'jpg' || extension === 'jpeg') return 'JPEG';
  if (extension === 'webp') return 'WEBP';
  return 'PNG';
}

/**
 * @param {string} src
 * @returns {string}
 */
function imageExtensionFromUrl(src) {
  try {
    const url = new URL(src, window.location.href);
    const match = /\.([a-z0-9]+)$/i.exec(url.pathname);
    return match ? match[1].toLowerCase() : '';
  } catch {
    const clean = src.split(/[?#]/, 1)[0] || '';
    const match = /\.([a-z0-9]+)$/i.exec(clean);
    return match ? match[1].toLowerCase() : '';
  }
}

/**
 * Convert image to a PNG data URL when jsPDF cannot consume the original image element/format
 * directly.
 * The image must already have passed loadImage/isSafeImageSrc. If the browser still taints the
 * canvas or rejects the source, conversion fails closed and the caller reports a controlled error.
 * @param {HTMLImageElement} img
 * @returns {string|null}
 */
function imageToPngDataUrl(img) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = getImageDimension(img, 'width');
    canvas.height = getImageDimension(img, 'height');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } catch (error) {
    logger.warn('PDF image PNG conversion failed', { error: String(error?.message || error) });
    return null;
  }
}

/**
 * @param {HTMLImageElement} img
 * @param {number} quality
 * @param {number=} maxDimension Longest side in pixels; larger images are scaled down.
 * @returns {string|null}
 */
function imageToJpegDataUrl(img, quality, maxDimension = JPEG_FALLBACK_MAX_CANVAS_DIMENSION) {
  try {
    const canvas = document.createElement('canvas');
    const sourceWidth = getImageDimension(img, 'width');
    const sourceHeight = getImageDimension(img, 'height');
    const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const jpegQuality = normalizeQuality(quality, JPEG_FALLBACK_DEFAULT_QUALITY, JPEG_FALLBACK_MIN_QUALITY);
    const dataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
    // A canvas above the browser's size limit gives an empty data URL instead of an error.
    return dataUrl.startsWith('data:image/jpeg') ? dataUrl : null;
  } catch (error) {
    logger.warn('PDF image fallback conversion failed', { error: String(error?.message || error) });
    return null;
  }
}

/**
 * The EXIF orientation of the file behind an image, decided by its bytes: the URL of a page image
 * does not tell the format.
 * @param {string} src
 * @param {AbortSignal=} signal
 * @returns {Promise<number>} 1 to 8; 1 for anything but a JPEG and when the bytes cannot be read.
 */
async function readSourceOrientation(src, signal) {
  try {
    if (/^data:/i.test(src)) {
      // Decoded here, because the content security policy does not allow fetching data: URLs.
      const match = /^data:image\/jpe?g[^,]*;base64,/i.exec(src);
      if (!match) return 1;
      const base64Length = Math.ceil(ORIENTATION_PROBE_BYTES / 3) * 4;
      const binary = atob(src.slice(match[0].length, match[0].length + base64Length));
      return readJpegOrientation(Uint8Array.from(binary, (character) => character.charCodeAt(0)));
    }
    const response = await fetch(src, { signal });
    return response.ok ? await readImageOrientation(await response.blob()) : 1;
  } catch (error) {
    logger.debug('PDF image orientation could not be read', { error: String(error?.name || 'Error') });
    return 1;
  }
}

/**
 * An upright copy of a JPEG whose stored pixels are turned. The browser follows the EXIF tag, but
 * jsPDF embeds the stored bytes and a PDF reader ignores the tag.
 * @param {HTMLImageElement} img
 * @param {AbortSignal=} signal
 * @returns {Promise<string|null>} JPEG data URL, or null when the image can be embedded as it is.
 */
async function createUprightJpegDataUrl(img, signal) {
  const orientation = await readSourceOrientation(String(img.currentSrc || img.src || ''), signal);
  if (orientation === 1) return null;
  const jpeg = imageToJpegDataUrl(img, UPRIGHT_JPEG_QUALITY, Infinity)
    || imageToJpegDataUrl(img, UPRIGHT_JPEG_QUALITY);
  if (!jpeg) throw new Error('Unable to turn a JPEG image upright for the generated PDF.');
  return jpeg;
}

/**
 * @param {HTMLImageElement} img
 * @param {'width'|'height'} dimension
 * @returns {number}
 */
function getImageDimension(img, dimension) {
  if (dimension === 'width') {
    return Math.max(1, img.naturalWidth || img.width || 1);
  }
  return Math.max(1, img.naturalHeight || img.height || 1);
}

/**
 * @param {'PNG'|'JPEG'|'WEBP'|'JXL'|'AVIF'} preferred
 * @returns {Array<'PNG'|'JPEG'|'WEBP'>}
 */
function imageFormatAttempts(preferred) {
  if (preferred === 'JXL' || preferred === 'AVIF') return ['PNG'];
  if (preferred === 'PNG') return ['PNG', 'JPEG'];
  if (preferred === 'JPEG') return ['JPEG', 'PNG'];
  return ['WEBP', 'PNG', 'JPEG'];
}

/**
 * @param {*} pdf
 * @param {HTMLImageElement} img
 * @param {number} x
 * @param {number} y
 * @param {number} width
 * @param {number} height
 * @param {number} fallbackQuality
 * @returns {void}
 */
function addImageWithFallback(pdf, img, x, y, width, height, fallbackQuality) {
  const preferred = inferImageFormat(img);
  const attempts = imageFormatAttempts(preferred);
  for (const format of attempts) {
    try {
      // The final 'FAST' argument is jsPDF's image compression hint. ODV keeps it
      // best-effort and tests this path with the package version locked by package-lock.json.
      pdf.addImage(img, format, x, y, width, height, undefined, 'FAST');
      return;
    } catch (error) {
      // jsPDF accepts different image inputs depending on browser and source format.
      // Try the next supported format before falling back to canvas conversion.
      logger.debug('PDF addImage attempt failed', {
        format,
        compressionHint: 'FAST',
        error: String(error?.message || error),
      });
    }
  }
  if (preferred === 'AVIF') {
    const png = imageToPngDataUrl(img);
    if (png) {
      try {
        pdf.addImage(png, 'PNG', x, y, width, height, undefined, 'FAST');
        return;
      } catch (error) {
        logger.debug('PDF converted AVIF PNG embed failed', { error: String(error?.message || error) });
      }
    }
  }
  if (preferred === 'JXL' || preferred === 'AVIF') {
    const label = preferred === 'JXL' ? 'JPEG XL' : 'AVIF';
    throw new Error(`Unable to embed ${label} image losslessly in generated PDF.`);
  }
  const jpeg = imageToJpegDataUrl(img, fallbackQuality);
  if (!jpeg) {
    throw new Error(`Unable to add image to generated PDF from ${describeImageSource(img.currentSrc || img.src)}. Native jsPDF image insertion and JPEG fallback conversion both failed. ${SUPPORTED_PDF_IMAGE_FORMAT_HINT} Check that the image is readable.`);
  }
  // Use the same tested jsPDF compression hint for the JPEG fallback path.
  pdf.addImage(jpeg, 'JPEG', x, y, width, height, undefined, 'FAST');
}

/**
 * @param {*} value
 * @param {'auto'|'portrait'|'landscape'} fallback
 * @returns {'auto'|'portrait'|'landscape'}
 */
function normalizePdfOrientationMode(value, fallback = 'auto') {
  const mode = String(value || '').trim().toLowerCase();
  if (mode === 'auto' || mode === 'portrait' || mode === 'landscape') return mode;
  return fallback;
}

/**
 * @param {PdfPrintOptions} options
 * @returns {'auto'|'portrait'|'landscape'}
 */
function resolvePdfOrientationMode(options = {}) {
  const pdfCfg = options.pdfCfg || {};
  const orientationCfg = pdfCfg.orientation || {};
  const fixedMode = normalizePdfOrientationMode(orientationCfg.fixedMode || orientationCfg.fixed || 'portrait', 'portrait');
  return normalizePdfOrientationMode(
    options.pdfOrientation
      || orientationCfg.mode
      || pdfCfg.orientationMode
      || (orientationCfg.defaultAuto === false ? fixedMode : 'auto'),
    'auto'
  );
}

/**
 * @param {number} width
 * @param {number} height
 * @param {'auto'|'portrait'|'landscape'} orientationMode
 * @returns {Array.<number>}
 */
function pageFormatForImage(width, height, orientationMode = 'auto') {
  if (orientationMode === 'portrait') return A4_PORTRAIT;
  if (orientationMode === 'landscape') return A4_LANDSCAPE;
  return width > height ? A4_LANDSCAPE : A4_PORTRAIT;
}

/**
 * @param {number} pageWidth
 * @param {number} pageHeight
 * @param {'portrait'|'landscape'} orientation
 * @returns {Object}
 */
function createJsPdfOptions(pageWidth, pageHeight, orientation) {
  if (!Number.isFinite(pageWidth) || !Number.isFinite(pageHeight) || pageWidth <= 0 || pageHeight <= 0) {
    throw new Error(`Invalid PDF page dimensions: ${pageWidth} x ${pageHeight}.`);
  }
  return {
    orientation,
    unit: 'pt',
    format: [pageWidth, pageHeight],
    compress: true,
  };
}

/**
 * @param {Array<PdfRichSegment>} segments
 * @returns {Array<PdfRichSegment>}
 */
function normalizeRichSegments(segments) {
  return (Array.isArray(segments) ? segments : [])
    .map((segment) => ({
      text: String(segment?.text || '').replace(RICH_SEGMENT_WHITESPACE_RE, ' '),
      bold: !!segment?.bold,
      italic: !!segment?.italic,
      align: ['left', 'right', 'center'].includes(String(segment?.align || '').toLowerCase())
        ? String(segment.align).toLowerCase()
        : 'left',
    }))
    .filter((segment) => segment.text);
}

/**
 * @param {*} line
 * @returns {Array<PdfRichColumn>}
 */
function getRichLineColumns(line) {
  if (Array.isArray(line?.columns)) {
    return line.columns
      .map((column) => ({
        align: ['left', 'right', 'center'].includes(String(column?.align || '').toLowerCase())
          ? String(column.align).toLowerCase()
          : 'left',
        segments: normalizeRichSegments(column?.segments),
        width: Number.isFinite(column?.width) ? Number(column.width) : undefined,
        xOffset: Number.isFinite(column?.xOffset) ? Number(column.xOffset) : undefined,
      }))
      .filter((column) => richLineHasText(column.segments));
  }

  if (!Array.isArray(line)) return [];
  const segments = normalizeRichSegments(line);
  const align = segments.find((segment) => segment.align && segment.align !== 'left')?.align || 'left';
  return richLineHasText(segments) ? [{ align, segments }] : [];
}

/**
 * @param {*} line
 * @returns {*}
 */
function normalizeRichLine(line) {
  const columns = getRichLineColumns(line);
  if (columns.length > 1 || (columns.length === 1 && columns[0].align !== 'left')) {
    return { columns };
  }
  return columns.length === 1 ? columns[0].segments : [];
}

/**
 * @param {PdfRichSegment} segment
 * @returns {'normal'|'bold'|'italic'|'bolditalic'}
 */
function segmentFontStyle(segment) {
  if (segment?.bold && segment?.italic) return 'bolditalic';
  if (segment?.bold) return 'bold';
  if (segment?.italic) return 'italic';
  return 'normal';
}

/**
 * @param {*} pdf
 * @param {PdfRichSegment} segment
 * @param {number} fontSize
 * @returns {number}
 */
function measureRichSegment(pdf, segment, fontSize) {
  return measurePdfText(pdf, String(segment?.text || ''), segmentFontStyle(segment), fontSize);
}

/**
 * @param {*} pdf
 * @param {Array<PdfRichSegment>} segments
 * @param {number} fontSize
 * @returns {number}
 */
function measureRichSegments(pdf, segments, fontSize) {
  return (Array.isArray(segments) ? segments : [])
    .reduce((sum, segment) => sum + measureRichSegment(pdf, segment, fontSize), 0);
}

/**
 * @param {string} text
 * @returns {PdfRichSegment}
 */
function createDefaultSegment(text) {
  return { text, bold: false, italic: false, align: 'left' };
}

/**
 * @param {*} pdf
 * @param {PdfRichSegment} segment
 * @param {number} maxWidth
 * @param {number} fontSize
 * @returns {string}
 */
function fitRichSegmentTextToWidth(pdf, segment, maxWidth, fontSize) {
  const chars = Array.from(String(segment?.text || ''));
  if (!chars.length || maxWidth <= 0) return '';

  // Binary search keeps very long header/footer segments from requiring one
  // measureText call per character.
  let low = 1;
  let high = chars.length;
  let best = 0;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate = chars.slice(0, mid).join('');
    if (measureRichSegment(pdf, { ...segment, text: candidate }, fontSize) <= maxWidth) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return chars.slice(0, best).join('');
}

/**
 * @param {*} pdf
 * @param {Array<PdfRichSegment>} segments
 * @param {number} maxWidth
 * @param {number} fontSize
 * @returns {Array<PdfRichSegment>}
 */
function fitRichSegmentsToWidth(pdf, segments, maxWidth, fontSize) {
  const widthLimit = Math.max(0, Number(maxWidth) || 0);
  const source = normalizeRichSegments(segments);
  const measured = source.map((segment) => ({
    segment,
    width: measureRichSegment(pdf, segment, fontSize),
  }));
  const totalWidth = measured.reduce((sum, item) => sum + item.width, 0);
  if (totalWidth <= widthLimit) return source;
  const ellipsisSegment = createDefaultSegment(ELLIPSIS);
  const ellipsisWidth = measureRichSegment(pdf, ellipsisSegment, fontSize);
  const fitted = [];
  let width = 0;
  for (const item of measured) {
    const { segment } = item;
    const text = String(segment.text || '');
    if (!text) continue;

    const segmentWidth = item.width;
    if (width + segmentWidth + ellipsisWidth > widthLimit) {
      const fittedText = fitRichSegmentTextToWidth(
        pdf,
        segment,
        widthLimit - width - ellipsisWidth,
        fontSize
      );
      if (fittedText) fitted.push({ ...segment, text: fittedText });
      fitted.push(ellipsisSegment);
      return fitted;
    }

    fitted.push(segment);
    width += segmentWidth;
  }
  return fitted;
}

/**
 * @param {*} pdf
 * @param {Array<PdfRichColumn>} columns
 * @param {number} maxWidth
 * @param {number} fontSize
 * @returns {Array<PdfRichColumn>}
 */
function layoutRichColumns(pdf, columns, maxWidth, fontSize) {
  const constrainedWidth = Math.max(0, maxWidth);
  const clean = (Array.isArray(columns) ? columns : [])
    .map((column) => {
      const segments = normalizeRichSegments(column.segments);
      return {
        align: column.align || 'left',
        segments,
        naturalWidth: measureRichSegments(pdf, segments, fontSize),
      };
    })
    .filter((column) => richLineHasText(column.segments));
  if (!clean.length) return [];
  if (clean.length === 1) {
    return clean.map((column) => ({
      align: column.align,
      segments: fitRichSegmentsToWidth(pdf, column.segments, constrainedWidth, fontSize),
      width: constrainedWidth,
      xOffset: 0,
    }));
  }
  if (constrainedWidth <= 0) {
    return clean.map((column) => ({
      align: column.align,
      segments: [],
      width: 0,
      xOffset: 0,
    }));
  }

  // PDF_COLUMN_GAP_PT is an upper bound; cap again by available width so gaps
  // cannot consume more space than the row has.
  const maxGapForWidth = constrainedWidth / (clean.length - 1);
  const gap = Math.min(PDF_COLUMN_GAP_PT, maxGapForWidth);
  const totalGap = gap * (clean.length - 1);
  const available = Math.max(0, constrainedWidth - totalGap);
  const minColumnWidth = Math.min(PDF_COLUMN_MIN_WIDTH_PT, available / clean.length);
  const naturalTotal = clean.reduce((sum, column) => sum + column.naturalWidth, 0);
  let widths;

  if (naturalTotal <= available) {
    widths = clean.map((column) => column.naturalWidth);
  } else if (clean.length === 2) {
    const leftNatural = clean[0].naturalWidth;
    const leftWidth = Math.min(leftNatural, Math.max(minColumnWidth, available * TWO_COLUMN_LEFT_WIDTH_RATIO));
    widths = [leftWidth, Math.max(minColumnWidth, available - leftWidth)];
  } else {
    const equalWidth = Math.max(minColumnWidth, available / clean.length);
    widths = clean.map(() => equalWidth);
  }

  let cursor = 0;
  return clean.map((column, index) => {
    const width = Math.max(minColumnWidth, widths[index] || minColumnWidth);
    const result = {
      align: column.align,
      segments: fitRichSegmentsToWidth(pdf, column.segments, width, fontSize),
      width,
      xOffset: cursor,
    };
    cursor += width + gap;
    // The generated rich-line model uses two columns for CSS space-between rows:
    // left title/label content and right metadata. Anchor the trailing column to
    // the right edge even when the template did not explicitly set text-align:right.
    const isLastColumn = index === clean.length - 1;
    const isTrailingSpaceBetweenColumn = clean.length === 2 && isLastColumn;
    if (isLastColumn && (column.align === 'right' || isTrailingSpaceBetweenColumn)) {
      result.xOffset = Math.max(0, constrainedWidth - width);
    }
    return result;
  });
}

/**
 * @param {*} pdf
 * @param {Array<*>} richLines
 * @param {number} maxWidth
 * @param {number} fontSize
 * @param {number} maxLines
 * @returns {Array<PdfRichLine>}
 */
function wrapRichLines(pdf, richLines, maxWidth, fontSize, maxLines) {
  /** @type {Array<PdfRichLine>} */
  const out = [];
  const sourceLines = (Array.isArray(richLines) ? richLines : []).filter((line) => !richLineIsEmpty(line));

  for (const sourceLine of sourceLines) {
    const columns = getRichLineColumns(sourceLine);
    if (columns.length > 1 || (columns.length === 1 && columns[0].align !== 'left')) {
      out.push({ columns: layoutRichColumns(pdf, columns, maxWidth, fontSize) });
      if (out.length >= maxLines) return out;
      continue;
    }

    const segments = columns[0]?.segments || [];
    /** @type {Array<PdfRichSegment>} */
    let current = [];
    let currentWidth = 0;

    for (const segment of segments) {
      const tokens = String(segment.text || '').match(RICH_SEGMENT_WORD_TOKEN_RE) || [];
      for (const token of tokens) {
        const previous = current[current.length - 1];
        const needsSpace = !!previous && !/\s$/.test(previous.text);
        if (!needsSpace && !token.trim()) continue;
        let nextSegment = { ...segment, text: needsSpace ? token : token.trimStart() };
        let tokenWidth = measureRichSegment(pdf, nextSegment, fontSize);
        if (current.length && token.trim() && currentWidth + tokenWidth > maxWidth) {
          out.push(current);
          if (out.length >= maxLines) return out;
          current = [];
          currentWidth = 0;
          nextSegment = { ...segment, text: token.trimStart() };
          tokenWidth = measureRichSegment(pdf, nextSegment, fontSize);
        }
        current.push(nextSegment);
        currentWidth += tokenWidth;
      }
    }

    if (current.length) {
      out.push(current);
      if (out.length >= maxLines) return out;
    }
  }

  return out.slice(0, maxLines);
}

/**
 * @param {string} message
 * @param {Object} details
 * @returns {void}
 */
function warnPdfText(message, details) {
  logger.warn(message, details);
}

/**
 * @param {*} pdf
 * @param {Array<PdfRichSegment>} segments
 * @param {number} x
 * @param {number} y
 * @param {number} fontSize
 * @param {Array<number>} color
 * @returns {Promise<number>}
 */
async function drawRichSegments(pdf, segments, x, y, fontSize, color) {
  let offset = 0;
  for (const segment of Array.isArray(segments) ? segments : []) {
    offset += await drawPdfText(pdf, {
      text: String(segment.text || ''),
      x: x + offset,
      y,
      style: segmentFontStyle(segment),
      fontSize,
      color,
      warn: warnPdfText,
    });
  }
  return offset;
}

/**
 * @param {*} pdf
 * @param {Array<*>} richLines
 * @param {number} x
 * @param {number} y
 * @param {number} maxWidth
 * @param {number} fontSize
 * @param {Array<number>} color
 * @param {number} maxLines
 * @returns {Promise<number>} height consumed
 */
async function drawRichTextBlock(pdf, richLines, x, y, maxWidth, fontSize, color, maxLines) {
  const lines = wrapRichLines(pdf, richLines, maxWidth, fontSize, maxLines);
  if (!lines.length) return 0;
  const lineHeight = fontSize * HEADER_FOOTER_LINE_HEIGHT;

  for (const [index, line] of lines.entries()) {
    const yPos = y + (index * lineHeight);
    const columns = getRichLineColumns(line);
    for (const column of columns) {
      const width = Number.isFinite(column.width) ? Number(column.width) : maxWidth;
      const xOffset = Number.isFinite(column.xOffset) ? Number(column.xOffset) : 0;
      const textWidth = measureRichSegments(pdf, column.segments, fontSize);
      const alignOffset = column.align === 'right'
        ? Math.max(0, width - textWidth)
        : column.align === 'center'
          ? Math.max(0, (width - textWidth) / 2)
          : 0;
      await drawRichSegments(pdf, column.segments, x + xOffset + alignOffset, yPos, fontSize, color);
    }
  }
  return lines.length * lineHeight;
}

/**
 * Draw one layer of the text watermark, centred on `x`.
 * @param {*} pdf
 * @param {string} text
 * @param {number} x
 * @param {number} y
 * @param {number} fontSize
 * @param {Array<number>} color
 * @returns {Promise<void>}
 */
async function drawWatermarkText(pdf, text, x, y, fontSize, color) {
  if (!fitsBuiltInPdfFont(text)) {
    await drawPdfText(pdf, { text, x, y, style: 'bold', fontSize, color, align: 'center', warn: warnPdfText });
    return;
  }
  pdf.setTextColor(...color);
  pdf.text(text, x, y, { align: 'center', angle: WATERMARK_ROTATION_ANGLE });
}

/**
 * @param {*} pdf
 * @param {string} text
 * @param {number} pageWidth
 * @param {number} pageHeight
 * @returns {Promise<void>}
 */
async function drawWatermark(pdf, text, pageWidth, pageHeight) {
  const clean = String(text || '').trim();
  if (!clean) return;
  const fontSize = Math.max(MIN_WATERMARK_FONT_SIZE, Math.min(pageWidth, pageHeight) * WATERMARK_FONT_SCALE);
  const x = pageWidth / 2;
  const y = pageHeight / 2;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(fontSize);

  let restoreGState = false;
  try {
    if (typeof pdf.GState === 'function' && typeof pdf.setGState === 'function') {
      // GState opacity is part of the tested jsPDF API surface. Keep the guarded
      // fallback because custom builds can still omit advanced APIs.
      pdf.setGState(new pdf.GState({ opacity: WATERMARK_OPACITY }));
      restoreGState = true;
    }
  } catch (error) {
    // Older jsPDF builds can lack GState support. The fallback colors below still keep the
    // watermark visible without making PDF generation fail.
    logger.debug('PDF watermark opacity setup skipped', { error: String(error?.message || error) });
  }

  // Match the HTML print watermark as closely as jsPDF allows: large, centered, light fill
  // with a darker contrast layer so it remains visible on both bright and dark page images.
  await drawWatermarkText(pdf, clean, x, y, fontSize, [255, 255, 255]);
  await drawWatermarkText(pdf, clean, x + WATERMARK_SHADOW_OFFSET, y + WATERMARK_SHADOW_OFFSET, fontSize, [0, 0, 0]);

  if (restoreGState) {
    try {
      pdf.setGState(new pdf.GState({ opacity: 1 }));
    } catch (error) {
      logger.debug('PDF watermark opacity restore skipped', { error: String(error?.message || error) });
    }
  }
}

/**
 * Draw a prepared transparent PNG watermark, scaled to page width and centered.
 * @param {*} pdf
 * @param {HTMLImageElement} img
 * @param {number} pageWidth
 * @param {number} pageHeight
 * @returns {boolean}
 */
function drawWatermarkImage(pdf, img, pageWidth, pageHeight) {
  if (!img) return false;
  const naturalWidth = Math.max(1, img.naturalWidth || img.width || 1);
  const naturalHeight = Math.max(1, img.naturalHeight || img.height || 1);
  const aspect = naturalWidth / naturalHeight;
  let drawWidth = pageWidth * WATERMARK_IMAGE_WIDTH_SCALE;
  let drawHeight = drawWidth / aspect;
  const maxHeight = pageHeight * WATERMARK_IMAGE_MAX_HEIGHT_SCALE;
  if (drawHeight > maxHeight) {
    drawHeight = maxHeight;
    drawWidth = drawHeight * aspect;
  }

  const x = (pageWidth - drawWidth) / 2;
  const y = (pageHeight - drawHeight) / 2;
  try {
    // Prepared watermark assets are generated PNGs. The compression hint follows
    // the same best-effort jsPDF path as page images; failures fall back to text.
    pdf.addImage(img, 'PNG', x, y, drawWidth, drawHeight, undefined, 'FAST');
    return true;
  } catch (error) {
    logger.warn('PDF watermark image rendering failed; falling back to text watermark', {
      format: 'PNG',
      compressionHint: 'FAST',
      error: String(error?.message || error),
    });
    return false;
  }
}

/**
 * @param {PdfPrintOptions} options
 * @returns {Object}
 */
function makeTokenContext(options) {
  // Generated PDF output builds a base job context here. The first argument is
  // the optional document context, supplied later per page by makePageTokenContext().
  return makeBaseTokenContext(null, options.reason || '', options.forWhom || '', options.printFormat || '', {
    bundle: options.bundle || null,
    reasonSelection: options.reasonSelection || null,
    printFormatSelection: options.printFormatSelection || null,
    printedAt: options.printedAt,
  });
}

/**
 * @param {PdfPrintOptions} options
 * @param {Object} event
 * @returns {void}
 */
function reportProgress(options, event) {
  try {
    if (typeof options?.onProgress === 'function') options.onProgress(event);
  } catch (error) {
    // Progress reporting is best-effort UI feedback only; never fail the actual PDF job.
    logger.debug('PDF progress callback failed', { error: String(error?.message || error) });
  }
}

/**
 * @param {Object=} pdfCfg
 * @returns {number}
 */
function resolvePdfImageLoadConcurrency(pdfCfg = {}) {
  const configured = Math.max(0, Number(pdfCfg.imageLoadConcurrency) || 0);
  const recommended = resolveRecommendedWorkerCount(configured, 'auto');
  return Math.max(1, Math.min(32, recommended));
}

/**
 * Resolve the generated-PDF worker plan. Worker merge support lets larger jobs
 * split into page batches while small jobs can stay on a single PDF worker.
 * @param {Object=} pdfCfg
 * @param {number=} pageCount
 * @returns {{enabled:boolean, workerCount:number, desiredWorkerCount:number, batchSize:number, pageThreshold:number, imageLoadConcurrency:number, partialMergeEnabled:boolean, mergeMode:string}}
 */
function resolvePdfWorkerPlan(pdfCfg = {}, pageCount = 0) {
  const pageThreshold = Math.max(1, Number(pdfCfg.workerPageThreshold) || PDF_WORKER_PAGE_THRESHOLD);
  const desiredWorkers = resolveRecommendedWorkerCount(Math.max(0, Number(pdfCfg.workerCount) || 0), 'auto');
  const configuredBatchSize = Math.max(0, Number(pdfCfg.workerBatchSize) || 0);
  const partialMergeEnabled = pdfCfg.partialMergeEnabled !== false;
  const workerCount = Math.max(1, Math.min(partialMergeEnabled ? PDF_WORKER_MAX_COUNT : 1, desiredWorkers));
  return {
    enabled: pdfCfg.workerEnabled !== false && pageCount >= pageThreshold,
    workerCount,
    desiredWorkerCount: desiredWorkers,
    batchSize: configuredBatchSize || resolveAutoPdfWorkerBatchSize(pageCount, workerCount),
    pageThreshold,
    imageLoadConcurrency: resolvePdfImageLoadConcurrency(pdfCfg),
    partialMergeEnabled,
    mergeMode: String(pdfCfg.mergeMode || 'auto').trim().toLowerCase() || 'auto',
  };
}

/**
 * @param {PdfPrintOptions} options
 * @param {number} index Position in the PDF.
 * @returns {string}
 */
function getUnavailableTextAt(options, index) {
  const pageNumber = resolvePrintedPageNumber(options.pageContexts, options.pageNumbers, index);
  return options.printLanguage.unavailablePageText.replace(PAGE_NUMBER_TOKEN, String(pageNumber));
}

/**
 * @param {PdfPrintOptions} options
 * @param {Array<(string|null)>} urls
 * @returns {Array<Object>}
 */
function buildPdfPagePlans(options, urls) {
  const bundle = options.bundle || null;
  const baseContext = makeTokenContext(options);
  const total = urls.length;
  return urls.map((url, index) => {
    const pageInfo = Array.isArray(options.pageContexts) ? options.pageContexts[index] : null;
    const pageContext = makePageTokenContext(baseContext, pageInfo, bundle);
    return {
      headerLines: renderOverlayRichLines(options.printHeaderCfg || {}, pageContext, index + 1, total, options.printLanguage),
      footerLines: renderOverlayRichLines(options.printFooterCfg || {}, pageContext, index + 1, total, options.printLanguage),
      copyText: resolveCopyMarkerText(pageContext),
      ...(url ? {} : { unavailableText: getUnavailableTextAt(options, index) }),
    };
  });
}

/**
 * @param {Array<(string|null)>} urls
 * @param {PdfPrintOptions} options
 * @param {{enabled:boolean, workerCount:number, desiredWorkerCount:number, batchSize:number, pageThreshold:number, imageLoadConcurrency:number, partialMergeEnabled:boolean, mergeMode:string}} workerPlan
 * @param {string|null} watermarkAssetSrc
 * @returns {Promise<Blob>}
 */
function createPrintPdfBlobInWorker(urls, options, workerPlan, watermarkAssetSrc) {
  const pdfCfg = {
    ...(options.pdfCfg || {}),
    orientationMode: resolvePdfOrientationMode(options),
  };
  return createPdfWithWorkerDispatcher({
    urls,
    sourceFormats: urls.map((url) => (url ? getTrackedObjectUrlSourceFormat(url) : '')),
    pagePlans: buildPdfPagePlans(options, urls),
    pdfCfg,
    headerMarkerEnabled: options.printFormatCfg?.headerMarker?.enabled === true,
    watermarkEnabled: options.printFormatCfg?.watermark?.enabled !== false,
    watermarkAssetSrc: watermarkAssetSrc || '',
    workerPlan,
    signal: options.signal,
    onProgress: (event) => reportProgress(options, event),
  });
}

/**
 * @param {boolean} hasOverlay
 * @param {number} reservePt
 * @param {number} lineCount
 * @param {number} fontSize
 * @returns {number}
 */
function calculateOverlayReserve(hasOverlay, reservePt, lineCount, fontSize) {
  if (!hasOverlay) return 0;
  const contentReserve = (Math.max(0, lineCount) * Math.max(0, fontSize) * HEADER_FOOTER_LINE_HEIGHT)
    + HEADER_FOOTER_RESERVE_PADDING_PT;
  return Math.max(Math.max(0, reservePt), contentReserve);
}

/**
 * Resolve jsPDF from common ESM/CJS export shapes used by bundlers.
 * @param {*} module
 * @returns {Function|null}
 */
function resolveJsPdfConstructor(module) {
  const candidates = [
    module?.jsPDF,
    module?.default?.jsPDF,
    module?.default,
  ];
  return candidates.find((candidate) => typeof candidate === 'function') || null;
}

/**
 * @param {*} module
 * @returns {string}
 */
function describeModuleExports(module) {
  if (!module || typeof module !== 'object') return describeValueType(module);
  const keys = Object.keys(module).slice(0, 8);
  return keys.length ? `object exports: ${keys.join(', ')}` : 'object with no enumerable exports';
}

/**
 * Dynamically load the jsPDF constructor used by generated PDF output.
 * @returns {Promise<Function>} Resolves to the jsPDF constructor function.
 * @throws {Error} Throws with the code PDF_LIBRARY_LOAD_FAILED when the module cannot be fetched, and
 * without it when the module does not expose the expected jsPDF export.
 * Generated PDF output is tested with the jsPDF package version locked by package-lock.json
 * for constructor options, GState opacity, addImage handling, and compression hints.
 */
async function loadJsPdf() {
  let module;
  try {
    module = await import('jspdf');
  } catch (error) {
    // In a built viewer this is a missing or unreachable file, for example after an upgrade.
    logger.warn('PDF generation library could not be fetched', {
      error: String(error?.message || error),
      hint: JSPDF_LOAD_ERROR_HINT,
    });
    throw Object.assign(new Error('The PDF library could not be fetched.', { cause: error }), { code: PDF_LIBRARY_LOAD_FAILED });
  }
  try {
    const jsPDF = resolveJsPdfConstructor(module);
    if (typeof jsPDF !== 'function') {
      throw new Error(`Expected the jsPDF module to export a constructor as named jsPDF, default.jsPDF, or default. Received ${describeModuleExports(module)}. Verify package.json includes jspdf, package-lock.json has a compatible resolved version, and the build can resolve dynamic npm imports.`);
    }
    return jsPDF;
  } catch (error) {
    logger.warn('PDF generation library failed to load', { error: String(error?.message || error) });
    throw new Error(`Failed to load PDF generation library. ${JSPDF_LOAD_ERROR_HINT} Details: ${String(error?.message || error)}`, { cause: error });
  }
}

/**
 * Build a PDF blob from page image URLs and print metadata.
 *
 * Every entry becomes one page, in order, with the page context at the same index. An entry without
 * a usable URL becomes a sheet that says which page could not be loaded.
 * @param {Array<(string|null)>} dataUrls One entry per page; null for a page that could not be loaded.
 * @param {PdfPrintOptions=} requestedOptions
 * @returns {Promise<Blob>}
 */
export async function createPrintPdfBlob(dataUrls, requestedOptions = {}) {
  const options = withPrintLanguage(requestedOptions);
  throwIfAborted(options.signal);
  const providedUrls = Array.isArray(dataUrls) ? dataUrls : [];
  const urls = providedUrls.map((url) => (typeof url === 'string' && url && isSafeImageSrc(url) ? url : null));
  if (!urls.some(Boolean) && !providedUrls.includes(null)) {
    throw new Error(`No printable image URLs were available for PDF generation. Received ${providedUrls.length} URL value(s); 0 passed safety checks. Provided values were empty, invalid, or rejected by image source safety checks. ${SAFE_IMAGE_SOURCE_HINT}`);
  }
  const unavailableCount = urls.filter((url) => !url).length;
  if (unavailableCount > 0) {
    logger.warn('Pages without an image are printed as stand-in sheets', { count: unavailableCount, total: urls.length });
    urls.forEach((url, index) => {
      if (!url) options.onUnavailablePage?.(resolvePrintedPageNumber(options.pageContexts, options.pageNumbers, index));
    });
  }

  const pdfCfg = options.pdfCfg || {};
  const pdfOrientationMode = resolvePdfOrientationMode(options);
  const marginPt = normalizePdfLayoutValue(pdfCfg.marginPt, 8);
  const headerReservePt = normalizePdfLayoutValue(pdfCfg.headerReservePt, 18);
  const footerReservePt = normalizePdfLayoutValue(pdfCfg.footerReservePt, 14);
  const textFontSize = Math.max(5, asNumber(pdfCfg.textFontSize) || 7);
  const imageFallbackQuality = normalizeQuality(pdfCfg.imageFallbackQuality, JPEG_FALLBACK_DEFAULT_QUALITY);
  const bundle = options.bundle || null;
  const baseContext = makeTokenContext(options);
  const total = urls.length;
  const workerPlan = resolvePdfWorkerPlan(pdfCfg, total);
  // The image is asked for only when it will be drawn. The marker text belongs to the job, not to a page.
  const drawsWatermark = options.printFormatCfg?.watermark?.enabled !== false && !!resolveCopyMarkerText(baseContext);
  const watermarkAssetSrc = drawsWatermark
    ? resolveWatermarkAssetSrc(options.printFormatCfg?.watermark || {}, options.printLanguage)
    : '';
  if (workerPlan.enabled && typeof Worker !== 'undefined') {
    try {
      return await createPrintPdfBlobInWorker(urls, options, workerPlan, watermarkAssetSrc);
    } catch (error) {
      throwIfAborted(options.signal);
      logger.warn('PDF worker generation failed; falling back to main-thread PDF generation', {
        error: String(error?.message || error),
        workerPlan,
      });
    }
  }

  let watermarkImage = null;
  if (watermarkAssetSrc) {
    try {
      watermarkImage = await loadImage(watermarkAssetSrc, options.signal);
    } catch (error) {
      throwIfAborted(options.signal);
      logger.warn('PDF watermark image could not be loaded; falling back to text watermark', { error: String(error?.message || error) });
    }
  }

  reportProgress(options, { phase: 'loading-library', current: 0, total });
  throwIfAborted(options.signal);
  const jsPDF = await waitUnlessAborted(loadJsPdf(), options.signal);
  throwIfAborted(options.signal);
  reportProgress(options, { phase: 'loading-images', current: 0, total });
  const images = await loadImagesConcurrently(urls, options.signal, (current) => {
    reportProgress(options, { phase: 'loading-images', current, total });
  }, workerPlan.imageLoadConcurrency);
  throwIfAborted(options.signal);
  images.forEach((image, index) => {
    if (urls[index] && !image) options.onUnavailablePage?.(resolvePrintedPageNumber(options.pageContexts, options.pageNumbers, index));
  });
  reportProgress(options, { phase: 'generating', current: 0, total });
  await yieldToBrowser(options.signal);
  /** @type {*|null} */
  let pdf = null;

  for (let i = 0; i < images.length; i += 1) {
    throwIfAborted(options.signal);
    reportProgress(options, {
      phase: 'generating-page',
      current: i,
      progressValue: Math.min(total, i + PDF_PROGRESS_PAGE_START_FRACTION),
      page: i + 1,
      total,
    });
    await yieldToBrowser(options.signal);
    const img = images[i];
    throwIfAborted(options.signal);
    const naturalWidth = Math.max(1, img?.naturalWidth || img?.width || 1);
    const naturalHeight = Math.max(1, img?.naturalHeight || img?.height || 1);
    const [pdfPageWidth, pdfPageHeight] = pageFormatForImage(naturalWidth, naturalHeight, pdfOrientationMode);
    const orientation = pdfPageWidth > pdfPageHeight ? 'landscape' : 'portrait';

    if (!pdf) {
      // ODV tests this object constructor shape, custom page format, point units,
      // and compression with the jsPDF package version locked by package-lock.json.
      try {
        pdf = new jsPDF(createJsPdfOptions(pdfPageWidth, pdfPageHeight, orientation));
      } catch (error) {
        throw new Error(`PDF initialization failed with ODV's tested jsPDF options. Verify that the installed jsPDF package matches package-lock.json and that the generated build includes jsPDF correctly. Details: ${String(error?.message || error)}`, { cause: error });
      }
    } else {
      pdf.addPage([pdfPageWidth, pdfPageHeight], orientation);
    }

    const pageInfo = Array.isArray(options.pageContexts) ? options.pageContexts[i] ?? null : null;
    const pageContext = makePageTokenContext(baseContext, pageInfo, bundle);
    const headerLines = renderOverlayRichLines(options.printHeaderCfg || {}, pageContext, i + 1, total, options.printLanguage);
    const footerLines = renderOverlayRichLines(options.printFooterCfg || {}, pageContext, i + 1, total, options.printLanguage);
    const headerDrawLines = wrapRichLines(pdf, headerLines, pdfPageWidth - (marginPt * 2), textFontSize, MAX_HEADER_FOOTER_LINES);
    const footerFontSize = Math.max(5, textFontSize - FOOTER_FONT_SIZE_REDUCTION);
    const footerDrawLines = wrapRichLines(pdf, footerLines, pdfPageWidth - (marginPt * 2), footerFontSize, MAX_FOOTER_LINES);
    const hasHeader = headerDrawLines.length > 0;
    const hasFooter = footerDrawLines.length > 0;
    const copyText = resolveCopyMarkerText(pageContext);
    const headerReserve = calculateOverlayReserve(hasHeader, headerReservePt, headerDrawLines.length, textFontSize);
    const footerReserve = calculateOverlayReserve(hasFooter, footerReservePt, footerDrawLines.length, footerFontSize);

    if (hasHeader) {
      await drawRichTextBlock(pdf, headerDrawLines, marginPt, marginPt + textFontSize, pdfPageWidth - (marginPt * 2), textFontSize, HEADER_FOOTER_COLOR, MAX_HEADER_FOOTER_LINES);
    }
    if (hasFooter) {
      const lineHeight = Math.max(5, footerFontSize * HEADER_FOOTER_LINE_HEIGHT);
      const firstY = pdfPageHeight - marginPt - footerFontSize - ((footerDrawLines.length - 1) * lineHeight);
      await drawRichTextBlock(pdf, footerDrawLines, marginPt, firstY, pdfPageWidth - (marginPt * 2), footerFontSize, FOOTER_COLOR, MAX_FOOTER_LINES);
    }

    const imageBoxX = marginPt;
    const imageBoxY = marginPt + headerReserve;
    const imageBoxWidth = pdfPageWidth - (marginPt * 2);
    const imageBoxHeight = Math.max(1, pdfPageHeight - (marginPt * 2) - headerReserve - footerReserve);
    if (img) {
      const scale = Math.min(imageBoxWidth / naturalWidth, imageBoxHeight / naturalHeight);
      const drawWidth = naturalWidth * scale;
      const drawHeight = naturalHeight * scale;
      const drawX = imageBoxX + ((imageBoxWidth - drawWidth) / 2);
      const drawY = imageBoxY + ((imageBoxHeight - drawHeight) / 2);
      const uprightJpeg = await createUprightJpegDataUrl(img, options.signal);
      throwIfAborted(options.signal);
      if (uprightJpeg) {
        pdf.addImage(uprightJpeg, 'JPEG', drawX, drawY, drawWidth, drawHeight, undefined, 'FAST');
      } else {
        addImageWithFallback(pdf, img, drawX, drawY, drawWidth, drawHeight, imageFallbackQuality);
      }
    } else {
      await drawUnavailablePdfPage(
        pdf,
        getUnavailableTextAt(options, i),
        { x: imageBoxX, y: imageBoxY, width: imageBoxWidth, height: imageBoxHeight },
        warnPdfText
      );
    }

    if (copyText && options.printFormatCfg?.headerMarker?.enabled === true) {
      await drawPdfHeaderMarker(pdf, copyText, { x: imageBoxX, y: imageBoxY, width: imageBoxWidth }, warnPdfText);
    }
    if (copyText && options.printFormatCfg?.watermark?.enabled !== false) {
      if (watermarkImage && drawWatermarkImage(pdf, watermarkImage, pdfPageWidth, pdfPageHeight)) {
        reportProgress(options, { phase: 'generating', current: i + 1, total });
        continue;
      }
      await drawWatermark(pdf, copyText, pdfPageWidth, pdfPageHeight);
    }
    reportProgress(options, { phase: 'generating', current: i + 1, total });
  }

  if (!pdf) throw new Error('PDF generation produced no document.');
  reportProgress(options, { phase: 'finalizing', current: total, total });
  await yieldToBrowser(options.signal);
  throwIfAborted(options.signal);
  const blob = pdf.output('blob');
  throwIfAborted(options.signal);
  reportProgress(options, { phase: 'done', current: total, total });
  return blob;
}

/**
 * @param {Blob} blob
 * @param {string=} filename
 * @returns {void}
 */
export function downloadPdfBlob(blob, filename = DEFAULT_PDF_FILENAME) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || DEFAULT_PDF_FILENAME;
  document.body.appendChild(a);
  a.click();
  try {
    a.remove();
  } catch (error) {
    logger.debug('PDF download anchor cleanup failed', { error: String(error?.message || error) });
  }
  window.setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_OBJECT_URL_REVOKE_DELAY_MS);
}

/**
 * Print a generated PDF through a hidden iframe. The caller should invoke this from a user action.
 * @param {Blob} blob
 * @param {{ signal: (AbortSignal|undefined) }=} options Aborting the signal before the print has been
 *   invoked removes the iframe and rejects with an AbortError; later it has no effect.
 * @returns {Promise<void>}
 */
export function printPdfBlob(blob, { signal } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }
    let url = '';
    try {
      url = URL.createObjectURL(blob);
    } catch (error) {
      reject(new Error(`Failed to prepare the generated PDF for printing. Details: ${String(error?.message || error)}`, { cause: error }));
      return;
    }

    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    Object.assign(frame.style, {
      position: 'fixed',
      right: '0',
      bottom: '0',
      width: '0',
      height: '0',
      border: '0',
      visibility: 'hidden',
    });

    let printed = false;
    let cleaned = false;
    let settled = false;
    const cleanupRemovers = [];
    const addCleanupListener = (target, eventName, delayMs = 0, logLabel = eventName) => {
      if (!target || typeof target.addEventListener !== 'function') return;
      const handler = () => cleanup(delayMs);
      try {
        target.addEventListener(eventName, handler, { once: true });
        cleanupRemovers.push(() => {
          try {
            target.removeEventListener(eventName, handler);
          } catch (error) {
            logger.debug(`Generated PDF cleanup listener removal failed for ${logLabel}`, {
              error: String(error?.message || error),
            });
          }
        });
      } catch (error) {
        logger.debug(`Generated PDF cleanup listener setup failed for ${logLabel}`, {
          error: String(error?.message || error),
        });
      }
    };
    const cleanup = (delayMs = 0) => {
      if (cleaned) return;
      cleaned = true;
      while (cleanupRemovers.length > 0) {
        const removeListener = cleanupRemovers.pop();
        try {
          removeListener?.();
        } catch (error) {
          logger.debug('Generated PDF cleanup listener teardown failed', {
            error: String(error?.message || error),
          });
        }
      }
      window.setTimeout(() => {
        try {
          frame.remove();
        } catch (error) {
          logger.debug('PDF print iframe cleanup failed', { error: String(error?.message || error) });
        }
        try {
          URL.revokeObjectURL(url);
        } catch (error) {
          logger.debug('PDF print object URL cleanup failed', { error: String(error?.message || error) });
        }
      }, Math.max(0, delayMs));
    };
    const settleResolve = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const settleReject = (error) => {
      if (settled) return;
      settled = true;
      cleanup(0);
      reject(error);
    };
    const tryWindowFallback = (reason, originalError = null) => {
      try {
        const fallbackWindow = window.open('about:blank', '_blank');
        if (fallbackWindow) {
          try {
            fallbackWindow.opener = null;
          } catch (openerError) {
            logger.debug('Generated PDF fallback window opener cleanup failed', {
              error: String(openerError?.message || openerError),
            });
          }
          addCleanupListener(fallbackWindow, 'afterprint', PRINT_IFRAME_AFTERPRINT_CLEANUP_DELAY_MS, 'fallbackWindow.afterprint');
          addCleanupListener(fallbackWindow, 'beforeunload', 0, 'fallbackWindow.beforeunload');
          addCleanupListener(fallbackWindow, 'pagehide', 0, 'fallbackWindow.pagehide');
          try {
            fallbackWindow.location.replace(url);
          } catch (navigationError) {
            try {
              fallbackWindow.location.href = url;
            } catch (hrefError) {
              throw new Error(
                `Fallback window navigation failed. replace(): ${String(navigationError?.message || navigationError)}; href: ${String(hrefError?.message || hrefError)}`,
                { cause: hrefError }
              );
            }
          }
          logger.warn(reason, {
            error: originalError ? String(originalError?.message || originalError) : '',
            fallback: 'window.open',
          });
          settleResolve();
          return true;
        }
      } catch (fallbackError) {
        logger.warn('Generated PDF print fallback window failed', {
          error: String(fallbackError?.message || fallbackError),
        });
        settleReject(new Error(`${GENERATED_PDF_PREVIEW_FAILURE_HINT} Details: ${String(fallbackError?.message || fallbackError)}`, { cause: fallbackError }));
        return true;
      }

      settleReject(new Error(GENERATED_PDF_PREVIEW_FAILURE_HINT, originalError ? { cause: originalError } : undefined));
      return false;
    };
    const invokePrint = () => {
      if (printed || settled) return;
      printed = true;
      window.setTimeout(() => {
        // Cancelled, or handed to the fallback window, during the delay.
        if (settled) return;
        // Probing a frame the CSP refused to load (frame-src/default-src without
        // blob:) throws a cross-origin SecurityError on the property read itself,
        // not just on the print() call — an uncaught throw here left the print
        // flow hung at "Förbereder utskrift 100 %" with no fallback and no error
        // (measured against ODVGateway's default CSP, 2026-09-15).
        let contentWindow;
        try {
          contentWindow = frame.contentWindow;
          if (!contentWindow || typeof contentWindow.print !== 'function') {
            tryWindowFallback('Generated PDF iframe was not ready for printing');
            return;
          }
        } catch (error) {
          tryWindowFallback('Generated PDF iframe is cross-origin — blocked by CSP?', error);
          return;
        }

        addCleanupListener(contentWindow, 'afterprint', PRINT_IFRAME_AFTERPRINT_CLEANUP_DELAY_MS, 'iframe.afterprint');
        addCleanupListener(contentWindow, 'beforeunload', 0, 'iframe.beforeunload');
        addCleanupListener(contentWindow, 'pagehide', 0, 'iframe.pagehide');
        addCleanupListener(window, 'afterprint', PRINT_IFRAME_AFTERPRINT_CLEANUP_DELAY_MS, 'window.afterprint');
        addCleanupListener(window, 'beforeunload', 0, 'window.beforeunload');
        addCleanupListener(window, 'pagehide', 0, 'window.pagehide');

        try {
          contentWindow.focus?.();
          contentWindow.print();
          settleResolve();
        } catch (error) {
          tryWindowFallback('Generated PDF print invocation failed', error);
        }
      }, PRINT_IFRAME_FOCUS_DELAY_MS);
    };

    // A frame that cannot be read has left its empty first document.
    const isFrameStillEmpty = () => {
      try {
        return frame.contentWindow?.location?.href === 'about:blank';
      } catch {
        return false;
      }
    };
    const printWithoutLoadEvent = () => {
      if (printed || settled) return;
      if (!isFrameStillEmpty()) {
        invokePrint();
        return;
      }
      // Printing now would print the empty document. The load event still prints when it comes.
      window.setTimeout(() => {
        if (printed || settled) return;
        if (isFrameStillEmpty()) tryWindowFallback('Generated PDF iframe did not load in time');
        else invokePrint();
      }, PRINT_IFRAME_LOAD_DEADLINE_MS);
    };

    signal?.addEventListener('abort', () => settleReject(createAbortError()), { once: true });
    frame.addEventListener('load', invokePrint, { once: true });
    frame.addEventListener('error', () => {
      tryWindowFallback('Generated PDF iframe failed to load');
    }, { once: true });

    try {
      frame.src = url;
      const body = document.body;
      if (!body) {
        throw new Error('document.body is not available.');
      }
      body.appendChild(frame);
    } catch (error) {
      settleReject(new Error(`Failed to attach the generated PDF print preview frame. Details: ${String(error?.message || error)}`, { cause: error }));
      return;
    }

    window.setTimeout(printWithoutLoadEvent, PRINT_IFRAME_LOAD_FALLBACK_TIMEOUT_MS);
  });
}

/**
 * @param {Array<*>=} pageContexts
 * @param {number} count
 * @returns {Array<*>}
 */
function selectPageContexts(pageContexts, count) {
  return Array.isArray(pageContexts) ? pageContexts.slice(0, Math.max(0, count)) : [];
}

/**
 * @param {Blob} blob
 * @param {PdfPrintOptions} options
 * @param {number} count
 * @returns {Promise<void>}
 */
async function executeOutputAction(blob, options, count) {
  const total = Math.max(0, count);
  if (options.action === 'download') {
    reportProgress(options, { phase: 'downloading', current: total, total });
    downloadPdfBlob(blob, options.filename || DEFAULT_PDF_FILENAME);
    return;
  }

  reportProgress(options, { phase: 'opening-preview', current: total, total });
  await printPdfBlob(blob, { signal: options.signal });
}

/**
 * @param {*} handle
 * @returns {void}
 */
function warnDeprecatedPrintableUrlExportAlias(handle) {
  if (!handle || (typeof handle !== 'object' && typeof handle !== 'function')) {
    logger.warn('Document renderer uses deprecated exportAllPagesAsDataUrls(); migrate to getAllPrintableDataUrls().');
    return;
  }
  if (DEPRECATED_PRINTABLE_URL_EXPORT_HANDLES.has(handle)) return;
  DEPRECATED_PRINTABLE_URL_EXPORT_HANDLES.add(handle);
  logger.warn('Document renderer uses deprecated exportAllPagesAsDataUrls(); migrate to getAllPrintableDataUrls().');
}

/**
 * Only blob URLs can be revoked mid-print by the provider; data: and remote URLs
 * need no lease (releasing them is a no-op).
 *
 * @param {*} url
 * @returns {boolean}
 */
function isLeasableSurfaceUrl(url) {
  return typeof url === 'string' && /^blob:/i.test(url);
}

/**
 * Lease the live blob URL behind an already-rendered <img> surface for the
 * duration of a PDF flow. Canvas surfaces snapshot to a data URL and need no
 * lease. Foreign handles without a lease function are ignored.
 *
 * @param {{ current: * }} documentRenderRef
 * @param {*} node The rendered surface the URL was extracted from.
 * @param {string|null} url The extracted printable source URL.
 * @returns {Array<string>} The leased URLs (empty when nothing needed leasing).
 */
function leaseSurfaceBlobUrls(documentRenderRef, node, url) {
  if (String(node?.tagName || '').toLowerCase() !== 'img' || !isLeasableSurfaceUrl(url)) return [];
  try {
    const lease = documentRenderRef?.current?.leasePrintablePageUrl;
    if (typeof lease !== 'function') return [];
    lease.call(documentRenderRef.current, url);
    return [url];
  } catch (error) {
    logger.warn('leasePrintablePageUrl() failed', { error: String(error?.message || error) });
    return [];
  }
}

/**
 * Get the function that releases print URL leases held through the document renderer. Call it when
 * the leases are taken: the page view can be gone, and its ref empty, before the PDF is done.
 *
 * The provider revokes a released URL once no live page state references it; DOM-derived URLs and
 * foreign handles without a release function are ignored. A page that could not be loaded has no URL
 * and no lease.
 *
 * @param {{ current: * }} documentRenderRef
 * @returns {function(Array<(string|null)>): void}
 */
function getLeaseRelease(documentRenderRef) {
  const handle = documentRenderRef?.current;
  return (urls) => {
    try {
      const release = handle?.releasePrintableDataUrls;
      const leased = Array.isArray(urls) ? urls.filter(Boolean) : [];
      if (typeof release === 'function' && leased.length > 0) release.call(handle, leased);
    } catch (error) {
      logger.warn('releasePrintableDataUrls() failed', { error: String(error?.message || error) });
    }
  };
}

/**
 * Read printable page image URLs from the document renderer. getAllPrintableDataUrls()
 * is the preferred API; exportAllPagesAsDataUrls() remains a backward-compatible alias
 * for older integrations, with no removal date currently scheduled.
 * @param {{ current: * }} documentRenderRef
 * @param {Array<number>=} pageNumbers 1-based page numbers in desired PDF order.
 * @param {AbortSignal=} signal
 * @param {boolean} [includePageEdits=true] False asks the renderer for the source pages, without
 *   the user's session edits (utils/pageEdits.js). The renderer gets a second argument only when
 *   there is something in it: this choice, or the signal, which lets it stop between pages by
 *   releasing the leases it has taken and rejecting with an AbortError.
 * @returns {Promise<{ urls: Array<(string|null)>, leased: Array<(string|null)>, release: function(Array<(string|null)>): void }>}
 *   `urls` with one entry per requested page in PDF order (null for a page that could not be loaded),
 *   `leased`, the exact lease entries the flow now holds, and `release`, which takes `leased` (not
 *   `urls`) when the flow is done.
 */
async function getSelectedPrintableDataUrls(documentRenderRef, pageNumbers, signal, includePageEdits = true) {
  throwIfAborted(signal);
  const handle = documentRenderRef?.current;
  const release = getLeaseRelease(documentRenderRef);
  const preferredGetUrls = handle?.getAllPrintableDataUrls;
  const aliasGetUrls = handle?.exportAllPagesAsDataUrls;
  const getUrls = preferredGetUrls || aliasGetUrls;
  if (typeof getUrls !== 'function') {
    throw new Error(`Document handle object must implement getAllPrintableDataUrls() to provide printable page URLs. exportAllPagesAsDataUrls() is still supported as a backward-compatible alias. Received ${describeValueType(handle)}; verify documentRenderRef.current is initialized before PDF export.`);
  }
  if (typeof preferredGetUrls !== 'function' && typeof aliasGetUrls === 'function') {
    warnDeprecatedPrintableUrlExportAlias(handle);
  }
  let allUrls;
  const requestedIndexes = Array.isArray(pageNumbers) && pageNumbers.length
    ? pageNumbers
        .map((pageNumber) => {
          const numeric = Number(pageNumber);
          return Number.isFinite(numeric) ? Math.floor(numeric) - 1 : null;
        })
        .filter((index) => index !== null && index >= 0)
    : null;
  // Leaving out an invalid number would pair the pages after it with the wrong page details.
  if (requestedIndexes && requestedIndexes.length !== pageNumbers.length) {
    throw new Error('The page selection contains an invalid page number.');
  }
  const shouldRequestSelectedUrls = !!requestedIndexes && getUrls.length >= 1;
  const urlOptions = {
    ...(includePageEdits === false ? { includePageEdits: false } : {}),
    ...(signal ? { signal } : {}),
  };
  try {
    allUrls = Object.keys(urlOptions).length > 0
      ? await getUrls.call(handle, shouldRequestSelectedUrls ? requestedIndexes : undefined, urlOptions)
      : await getUrls.call(handle, shouldRequestSelectedUrls ? requestedIndexes : undefined);
  } catch (error) {
    // A cancelled collection is not a failed one.
    throwIfAborted(signal);
    const methodName = typeof preferredGetUrls === 'function'
      ? 'getAllPrintableDataUrls'
      : 'exportAllPagesAsDataUrls';
    throw new Error(`Document handle method ${methodName}() failed while collecting printable page URLs. Details: ${String(error?.message || error)}`, { cause: error });
  }
  try {
    throwIfAborted(signal);
    if (!Array.isArray(allUrls) || !allUrls.length) throw new Error('No printable page URLs were returned.');
    // The handle leased once per returned entry: a request-selected handle leases
    // every occurrence of a duplicated index, so the lease list is allUrls as-is.
    if (!Array.isArray(pageNumbers) || !pageNumbers.length) return { urls: allUrls, leased: allUrls, release };
    if (shouldRequestSelectedUrls) {
      if (allUrls.length !== requestedIndexes.length) {
        throw new Error(`Expected ${requestedIndexes.length} printable page URLs, got ${allUrls.length}.`);
      }
      return { urls: allUrls, leased: allUrls, release };
    }

    const selected = pageNumbers.map((pageNumber) => {
      const index = pageNumberToIndex(pageNumber, allUrls.length);
      if (index === null) throw new Error(`Page ${pageNumber} is not available for printing.`);
      return allUrls[index];
    });
    // A legacy handle returns (and leases) every URL once while the caller asked for a
    // subset: release the leases this flow does not hand out. A duplicated selection
    // still holds only the one lease its URL got, so `leased` keeps one entry per lease.
    const selectedSet = new Set(selected);
    release(allUrls.filter((url) => !selectedSet.has(url)));
    return { urls: selected, leased: allUrls.filter((url) => selectedSet.has(url)), release };
  } catch (error) {
    // The URLs were already leased above; a throw here must not leave them pinned.
    release(allUrls);
    throw error;
  }
}

/**
 * Exact lease entries behind each array returned by collectPrintablePdfSources and the function that
 * releases them, so releasePrintablePdfSources releases what was leased rather than one per
 * occurrence, also when the page view is gone by then.
 * @type {WeakMap<Array<(string|null)>, { leased: Array<(string|null)>, release: function(Array<(string|null)>): void }>}
 */
const collectedSourceLeases = new WeakMap();

/**
 * Collect printable page image URLs without creating or opening a PDF. This is
 * used by diagnostics/benchmark tooling so it exercises the same source path as
 * generated PDF print while keeping output handling separate.
 * @param {{ current: * }} documentRenderRef
 * @param {Array<number>=} pageNumbers 1-based page numbers in desired PDF order.
 * @param {AbortSignal=} signal
 * @returns {Promise<Array<(string|null)>>} One entry per page; null for a page that could not be loaded.
 */
export async function collectPrintablePdfSources(documentRenderRef, pageNumbers, signal) {
  const { urls, leased, release } = await getSelectedPrintableDataUrls(documentRenderRef, pageNumbers, signal);
  collectedSourceLeases.set(urls, { leased, release });
  return urls;
}

/**
 * Release URL leases previously acquired through collectPrintablePdfSources when the
 * consumer is done with them (prebuild/benchmark keep the URLs only while rendering).
 * Unknown URLs and foreign handles without a release function are ignored.
 * @param {{ current: * }} documentRenderRef
 * @param {Array<(string|null)>} urls The array returned by collectPrintablePdfSources.
 * @returns {void}
 */
export function releasePrintablePdfSources(documentRenderRef, urls) {
  const collected = urls && collectedSourceLeases.get(urls);
  if (!collected) {
    getLeaseRelease(documentRenderRef)(urls);
    return;
  }
  collectedSourceLeases.delete(urls);
  collected.release(collected.leased);
}

/**
 * Convert a 1-based printable page number into the matching 0-based data URL index.
 * Invalid, fractional, zero, negative, and out-of-range values return null.
 * @param {*} pageNumber 1-based page number.
 * @param {number} pageCount Total number of printable page URLs available.
 * @returns {number|null} 0-based page index, or null when pageNumber is invalid.
 */
function pageNumberToIndex(pageNumber, pageCount) {
  const numeric = Number(pageNumber);
  if (!Number.isFinite(numeric)) return null;
  const index = Math.floor(numeric) - 1;
  return index >= 0 && index < pageCount ? index : null;
}

/**
 * @param {{ current: * }} documentRenderRef
 * @param {Array<number>=} pageNumbers 1-based page numbers in desired PDF order.
 * @param {PdfPrintOptions=} requestedOptions
 * @returns {Promise<Blob>}
 */
export async function createPdfFromDocumentHandle(documentRenderRef, pageNumbers, requestedOptions = {}) {
  const options = withPrintLanguage(requestedOptions);
  const { urls: selected, leased, release } = await getSelectedPrintableDataUrls(documentRenderRef, pageNumbers, options.signal, options.includePageEdits);
  try {
    return await createPrintPdfBlob(selected, { ...options, pageNumbers });
  } finally {
    // Release exactly the leases taken: a legacy zero-arg handle leases a duplicated
    // page once, a request-selected handle once per occurrence.
    release(leased);
  }
}

/**
 * @param {{ current: * }} documentRenderRef
 * @param {Array<number>=} pageNumbers
 * @param {Object=} requestedOptions
 * @returns {Promise<Blob|void>}
 */
export async function handlePdfOutput(documentRenderRef, pageNumbers, requestedOptions = {}) {
  const options = withPrintLanguage(requestedOptions);
  throwIfAborted(options.signal);
  const { urls: selected, leased, release } = await getSelectedPrintableDataUrls(documentRenderRef, pageNumbers, options.signal, options.includePageEdits);
  const selectedCount = selected.length;
  try {
    const blob = await createPrintPdfBlob(selected, { ...options, pageNumbers });
    throwIfAborted(options.signal);
    if (options.deferOutput === true) return blob;
    await executeOutputAction(blob, options, selectedCount);
  } finally {
    // Release exactly the leases taken (see createPdfFromDocumentHandle).
    release(leased);
  }
}


/**
 * Extract a safe printable image source from an already-rendered canvas or image element.
 * @param {*} el Candidate canvas/img element from the document renderer.
 * @returns {Promise<string|null>} A safe data/blob/http(s) image URL, or null when no printable source is available.
 */
async function printableSourceFromElement(el) {
  const tag = String(el?.tagName || '').toLowerCase();
  if (tag === 'canvas') {
    try {
      const url = await canvasToPngDataUrl(el);
      return url;
    } catch (error) {
      logger.warn(
        'Unable to export active canvas to PDF image; the canvas may be tainted by cross-origin content or blocked by browser security restrictions. Ensure embedded images are served from the same origin or from CORS-enabled sources before rendering them to canvas.',
        { error: String(error?.message || error) }
      );
      return null;
    }
  }
  if (tag === 'img') {
    const url = imageElementUrl(el);
    return isSafeImageSrc(url) ? url : null;
  }
  return null;
}

/**
 * Read the URL an <img> surface currently displays (empty for any other element).
 * @param {*} el
 * @returns {string}
 */
function imageElementUrl(el) {
  if (String(el?.tagName || '').toLowerCase() !== 'img') return '';
  return el.currentSrc || el.src || '';
}

/**
 * Convert a canvas to a PNG data URL without using synchronous toDataURL when
 * browser support for async toBlob is available.
 * @param {*} canvas
 * @returns {Promise<string|null>}
 */
async function canvasToPngDataUrl(canvas) {
  if (typeof canvas?.toBlob === 'function') {
    const blob = await canvasToBlob(canvas, 'image/png');
    return blob ? blobToDataUrl(blob) : null;
  }
  const url = canvas?.toDataURL?.('image/png');
  return typeof url === 'string' ? url : null;
}

/**
 * @param {*} canvas
 * @param {string} type
 * @returns {Promise<Blob|null>}
 */
function canvasToBlob(canvas, type) {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob || null), type);
    } catch (error) {
      logger.warn('Canvas toBlob failed during PDF source extraction', { error: String(error?.message || error) });
      resolve(null);
    }
  });
}

/**
 * @param {Blob} blob
 * @returns {Promise<string|null>}
 */
function blobToDataUrl(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => {
      logger.warn('Canvas Blob to data URL conversion failed during PDF source extraction', {
        error: String(reader.error?.message || reader.error || 'unknown FileReader error'),
      });
      resolve(null);
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Generate/print/download a PDF from the currently rendered active page surface. This path preserves
 * active-page visual edits because it uses the visible canvas/img rather than the original page blob.
 * @param {{ current: * }} documentRenderRef
 * @param {Object=} requestedOptions
 * @returns {Promise<Blob|void>}
 */
export async function handlePdfCurrent(documentRenderRef, requestedOptions = {}) {
  const options = withPrintLanguage(requestedOptions);
  throwIfAborted(options.signal);
  const failed = isPageUnavailable(documentRenderRef);
  const node = failed ? null : resolvePrintableSurface(documentRenderRef);
  if (!node && !failed) {
    throw new Error('Unable to generate PDF from the active surface: the document handle did not return an active canvas/image element.');
  }
  // Pin the live surface URL before the first await, in the same task that reads
  // it, so a supersession cannot revoke it in between; released on completion,
  // cancel and failure alike.
  const releaseLeases = getLeaseRelease(documentRenderRef);
  const leasedUrls = leaseSurfaceBlobUrls(documentRenderRef, node, imageElementUrl(node));
  try {
    const src = failed ? null : await printableSourceFromElement(node);
    if (!src && !failed) {
      throw new Error(`Unable to generate PDF from the active surface: active ${String(node?.tagName || 'element').toLowerCase()} could not be converted to a safe printable source. ${SAFE_IMAGE_SOURCE_HINT}`);
    }
    const blob = await createPrintPdfBlob([src], { ...options, pageContexts: selectPageContexts(options.pageContexts, 1) });
    throwIfAborted(options.signal);
    if (options.deferOutput === true) return blob;
    await executeOutputAction(blob, options, 1);
  } finally {
    releaseLeases(leasedUrls);
  }
}

/**
 * Generate/print/download a two-page PDF from the currently rendered comparison surfaces.
 * @param {{ current: * }} primaryRenderRef
 * @param {{ current: * }} compareRenderRef
 * @param {Object=} requestedOptions
 * @returns {Promise<Blob|void>}
 */
export async function handlePdfCurrentComparison(primaryRenderRef, compareRenderRef, requestedOptions = {}) {
  const options = withPrintLanguage(requestedOptions);
  throwIfAborted(options.signal);
  // A page that failed to load keeps its position as null, which gives a stand-in sheet.
  const primaryFailed = isPageUnavailable(primaryRenderRef);
  const compareFailed = isPageUnavailable(compareRenderRef);
  const primaryNode = primaryFailed ? null : resolvePrintableSurface(primaryRenderRef);
  const compareNode = compareFailed ? null : resolvePrintableSurface(compareRenderRef);
  // Pin each live pane URL through its own handle before the first await (see
  // handlePdfCurrent); released on completion, cancel and failure alike.
  const releasePrimaryLeases = getLeaseRelease(primaryRenderRef);
  const releaseCompareLeases = getLeaseRelease(compareRenderRef);
  const leasedPrimaryUrls = leaseSurfaceBlobUrls(primaryRenderRef, primaryNode, imageElementUrl(primaryNode));
  const leasedCompareUrls = leaseSurfaceBlobUrls(compareRenderRef, compareNode, imageElementUrl(compareNode));
  try {
    const [primary, compare] = await Promise.all([
      primaryFailed ? null : printableSourceFromElement(primaryNode),
      compareFailed ? null : printableSourceFromElement(compareNode),
    ]);
    const urls = [primary || null, compare || null];
    const missing = [];
    if (!primary && !primaryFailed) missing.push('primary');
    if (!compare && !compareFailed) missing.push('compare');
    if (missing.length) {
      throw new Error(`Both comparison surfaces are required for generated PDF output. Missing surface(s): ${missing.join(', ')}.`);
    }
    const blob = await createPrintPdfBlob(urls, { ...options, pageContexts: selectPageContexts(options.pageContexts, urls.length) });
    throwIfAborted(options.signal);
    if (options.deferOutput === true) return blob;
    await executeOutputAction(blob, options, urls.length);
  } finally {
    releasePrimaryLeases(leasedPrimaryUrls);
    releaseCompareLeases(leasedCompareUrls);
  }
}

/**
 * Shared body of the overlay and curtain PDF output: the compared pages composed onto ONE page, then
 * generated/printed/downloaded like the single active page.
 * @param {string} viewName `overlay` or `curtain`, for the error messages.
 * @param {function(*, *, Object):(HTMLCanvasElement|null)} compose
 * @param {{ current: * }} primaryRenderRef
 * @param {{ current: * }} compareRenderRef
 * @param {Object} view
 * @param {Object} requestedOptions
 * @returns {Promise<Blob|void>}
 */
async function pdfComposedComparison(viewName, compose, primaryRenderRef, compareRenderRef, view, requestedOptions) {
  const options = withPrintLanguage(requestedOptions);
  throwIfAborted(options.signal);
  const primaryNode = primaryRenderRef?.current?.getActiveCanvas?.();
  const compareNode = compareRenderRef?.current?.getActiveCanvas?.();
  if (!primaryNode || !compareNode) {
    const missing = [];
    if (!primaryNode) missing.push('primary');
    if (!compareNode) missing.push('compare');
    throw new Error(`Both compared pages are required for the generated PDF of the ${viewName} view. Missing surface(s): ${missing.join(', ')}.`);
  }
  const composed = compose(primaryNode, compareNode, view);
  const src = composed ? await printableSourceFromElement(composed) : null;
  if (!src) {
    throw new Error(`Unable to compose the compared pages of the ${viewName} view into one printable page. ${SAFE_IMAGE_SOURCE_HINT}`);
  }
  const blob = await createPrintPdfBlob([src], { ...options, pageContexts: selectPageContexts(options.pageContexts, 1) });
  throwIfAborted(options.signal);
  if (options.deferOutput === true) return blob;
  await executeOutputAction(blob, options, 1);
}

/**
 * Generate/print/download a ONE-page PDF of the overlay view: page B over page A (or swapped) at the
 * current opacity, each page with its own compare transform. Generated-PDF sibling of
 * `handlePrintCompareOverlay` (printCore.js).
 * @param {{ current: * }} primaryRenderRef Page A (left) render handle.
 * @param {{ current: * }} compareRenderRef Page B (right) render handle.
 * @param {Object} view `{ opacity, transforms, zoom?, stage? }` (see CompareOverlayPrintView).
 * @param {Object=} options
 * @returns {Promise<Blob|void>}
 */
export async function handlePdfCompareOverlay(primaryRenderRef, compareRenderRef, view, options = {}) {
  return pdfComposedComparison('overlay', composeCompareOverlayCanvas, primaryRenderRef, compareRenderRef, view, options);
}

/**
 * Generate/print/download a ONE-page PDF of the curtain view: page A with page B clipped at the
 * current border, each page with its own compare transform. Generated-PDF sibling of
 * `handlePrintCompareCurtain` (printCore.js).
 * @param {{ current: * }} primaryRenderRef Page A (left) render handle.
 * @param {{ current: * }} compareRenderRef Page B (right) render handle.
 * @param {Object} view `{ mode, position, transforms, zoom?, stage? }` (see CompareCurtainPrintView).
 * @param {Object=} options
 * @returns {Promise<Blob|void>}
 */
export async function handlePdfCompareCurtain(primaryRenderRef, compareRenderRef, view, options = {}) {
  return pdfComposedComparison('curtain', composeCompareCurtainCanvas, primaryRenderRef, compareRenderRef, view, options);
}
