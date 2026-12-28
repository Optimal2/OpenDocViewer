// File: src/utils/printDom.js
/**
 * File: src/utils/printDom.js
 *
 * OpenDocViewer — Print DOM Builder
 *
 * PURPOSE
 *   Safely construct the print iframe’s DOM using DOM APIs (no doc.write), wait until images reach
 *   a terminal state, then trigger window.print(). Header/footer templates are expanded per printed
 *   page so document-specific metadata can follow the actual printed page sequence. A page without
 *   an image keeps its place as a sheet that says which page could not be loaded.
 */

import i18next from 'i18next';
import DOMPurify from 'dompurify';
import logger from '../logging/systemLogger.js';
import { applyTemplateTokensEscaped, makePageTokenContext, resolveCopyMarkerText } from './printTemplate.js';
import { isSafeImageSrc } from './printSanitize.js';
import { resolveLocalizedValue } from './localizedValue.js';
import { resolveWatermarkAssetSrc } from './printWatermark.js';
import { getUnavailablePageText, resolvePrintedPageNumber } from './printUnavailablePage.js';

const PRINT_TEMPLATE_ALLOWED_TAGS = ['b', 'br', 'div', 'em', 'i', 'p', 'small', 'span', 'strong', 'u'];
const PRINT_TEMPLATE_ALLOWED_ATTR = ['class', 'style'];

/**
 * Print overlay config (runtime) consumed by the print overlay logic.
 * @typedef {Object} PrintOverlayCfg
 * @property {boolean=} enabled
 * @property {"top"|"bottom"=} position
 * @property {"all"|"first"|"last"=} applyTo
 * @property {number=} heightPx
 * @property {(string|Object.<string,string>)=} template
 * @property {string=} css
 * @property {"flow"|"overlay"=} layout Flow reserves page space; overlay preserves legacy absolute positioning.
 */

/**
 * Token context used by templates.
 * @typedef {Object} TokenContext
 * @property {string} now
 * @property {string} date
 * @property {string} time
 * @property {string} reason
 * @property {string} forWhom
 * @property {string} printFormat
 * @property {string} printFormatOutput
 * @property {string} copyMarkerText
 * @property {string} isCopy Backward-compatible alias for copyMarkerText; contains text, not a boolean.
 * @property {Object} user
 * @property {Object} session
 * @property {Object} doc
 * @property {Object} metadata
 * @property {Object} viewer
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
 * Normalize an unknown configuration value to a non-negative number.
 * @param {*} value
 * @returns {number}
 */
function normalizeNonNegativeNumber(value) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? Math.max(0, numericValue) : 0;
}

/**
 * Normalize runtime overlay application mode.
 * @param {unknown} applyTo
 * @returns {('all'|'first'|'last')}
 */
function normalizeApplyTo(applyTo) {
  if (applyTo === 'first' || applyTo === 'last' || applyTo === 'all') return applyTo;
  return 'all';
}

/**
 * @param {"all"|"first"|"last"} applyTo
 * @param {number} index1
 * @param {number} total
 * @returns {boolean}
 */
function shouldApplyOverlay(applyTo, index1, total) {
  if (applyTo === 'first') return index1 === 1;
  if (applyTo === 'last') return index1 === total;
  return true;
}

/**
 * @param {unknown} pageOrientation
 * @returns {('portrait'|'landscape'|undefined)}
 */
function normalizePageOrientation(pageOrientation) {
  if (pageOrientation === 'portrait' || pageOrientation === 'landscape') return pageOrientation;
  return undefined;
}

/**
 * @param {unknown} extraCss
 * @returns {string}
 */
function normalizeTrustedExtraCss(extraCss) {
  return typeof extraCss === 'string' && extraCss ? extraCss : '';
}

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function enabled(value) {
  return value !== false;
}

/**
 * Build the print-only CSS string (inlined within the print iframe).
 * @param {string} extraCss
 * @param {('portrait'|'landscape'|undefined)} pageOrientation
 * @param {*} printFormatCfg
 * @returns {string}
 */
function buildPrintCss(extraCss, pageOrientation, printFormatCfg) {
  const safeOrientation = normalizePageOrientation(pageOrientation);
  const trustedExtraCss = normalizeTrustedExtraCss(extraCss);
  const pageRule = `@page{margin:0;${safeOrientation ? `size:${safeOrientation};` : ''}}`;
  const watermarkExtraCss = normalizeTrustedExtraCss(printFormatCfg?.watermark?.css || '');
  const headerMarkerExtraCss = normalizeTrustedExtraCss(printFormatCfg?.headerMarker?.css || '');

  const base =
    `@media print{${pageRule}html,body{height:100%;}.odv-print-excluded{display:none!important;}}` +
    'html,body{margin:0;padding:0;background:#fff;height:100%;}' +
    '.page{break-after:page;-webkit-break-after:page;page-break-after:always;' +
      'display:flex;flex-direction:column;align-items:stretch;justify-content:stretch;' +
      'height:100vh;box-sizing:border-box;overflow:hidden;position:relative;}' +
    '.page.last{break-after:auto;-webkit-break-after:auto;page-break-after:auto;}' +
    '.page-content{flex:1 1 auto;min-height:0;display:flex;align-items:center;justify-content:center;' +
      'box-sizing:border-box;overflow:hidden;}' +
    '.page-content img{display:block;width:auto;height:auto;max-width:100vw;max-height:100%;object-fit:contain;' +
      'page-break-inside:avoid;break-inside:avoid;}' +
    '.odv-print-unavailable{padding:20mm;text-align:center;font:16pt/1.4 Arial,Helvetica,sans-serif;color:#000;}' +
    '.odv-print-header,.odv-print-footer{flex:0 0 auto;pointer-events:none;z-index:2147483647;box-sizing:border-box;}' +
    '.odv-print-format-header{position:absolute;top:0;left:0;right:0;text-align:center;' +
      'font:bold 24px/1.2 Arial,Helvetica,sans-serif;letter-spacing:.18em;color:#000;' +
      'background:rgba(255,255,255,.88);padding:4mm 0;pointer-events:none;z-index:2147483646;}' +
    '.odv-print-watermark{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(0deg);' +
      'font:bold 19vmin/1 Arial,Helvetica,sans-serif;letter-spacing:.16em;color:rgba(255,255,255,.09);' +
      'paint-order:stroke fill;-webkit-text-stroke:1px rgba(0,0,0,.12);' +
      'text-shadow:0 0 .4px rgba(0,0,0,.16),0 0 2px rgba(0,0,0,.10),0 0 12px rgba(255,255,255,.14);' +
      'white-space:nowrap;pointer-events:none;user-select:none;z-index:2147483645;}' +
    '.odv-print-watermark::after{content:attr(data-text);position:absolute;left:0;top:0;' +
      'color:rgba(0,0,0,.055);text-shadow:0 0 1px rgba(255,255,255,.22),0 0 6px rgba(255,255,255,.14);' +
      'pointer-events:none;z-index:-1;}' +
    '.odv-print-watermark-image{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);' +
      'display:block;width:82vw;max-width:96vw;max-height:42vh;height:auto;object-fit:contain;' +
      'pointer-events:none;user-select:none;z-index:2147483645;}';

  return base + trustedExtraCss + headerMarkerExtraCss + watermarkExtraCss;
}

/**
 * @param {Document} doc
 * @param {string} cssText
 * @returns {void}
 */
function ensureHead(doc, cssText) {
  const html = doc.documentElement || doc.createElement('html');
  if (!doc.documentElement) doc.appendChild(html);

  let head = doc.head;
  if (!head) {
    head = doc.createElement('head');
    html.appendChild(head);
  }

  while (head.firstChild) head.removeChild(head.firstChild);

  const meta = doc.createElement('meta');
  meta.setAttribute('charset', 'utf-8');
  head.appendChild(meta);

  const style = doc.createElement('style');
  style.setAttribute('media', 'print');
  style.textContent = cssText;
  head.appendChild(style);
}

/**
 * @param {Document} doc
 * @returns {HTMLBodyElement}
 */
function ensureBody(doc) {
  const html = doc.documentElement || doc.createElement('html');
  if (!doc.documentElement) doc.appendChild(html);

  let body = doc.body;
  if (!body) {
    body = doc.createElement('body');
    html.appendChild(body);
  }

  while (body.firstChild) body.removeChild(body.firstChild);
  return body;
}

/**
 * Build a header/footer DIV element for a page using config + tokens.
 *
 * @param {Document} doc
 * @param {PrintOverlayCfg} cfg
 * @param {TokenContext} tokenContext
 * @param {number} page
 * @param {number} total
 * @param {'header'|'footer'} kind
 * @returns {HTMLElement|null}
 */
function buildOverlayElement(doc, cfg, tokenContext, page, total, kind) {
  if (!cfg || !cfg.enabled) return null;

  const applyTo = normalizeApplyTo(cfg.applyTo);
  if (!shouldApplyOverlay(applyTo, page, total)) return null;

  const defaultPosition = kind === 'footer' ? 'bottom' : 'top';
  const posBottom = (cfg.position || defaultPosition) === 'bottom';
  const layout = cfg.layout === 'overlay' ? 'overlay' : 'flow';
  const tpl = resolveLocalizedValue(cfg.template || '', i18next);
  const content = applyTemplateTokensEscaped(tpl, {
    ...tokenContext,
    page,
    totalPages: total,
  });
  if (!content) return null;
  const safeContent = DOMPurify.sanitize(content, {
    ALLOW_UNKNOWN_PROTOCOLS: false,
    ALLOWED_TAGS: PRINT_TEMPLATE_ALLOWED_TAGS,
    ALLOWED_ATTR: PRINT_TEMPLATE_ALLOWED_ATTR,
  });
  if (!safeContent) return null;

  const heightPx = normalizeNonNegativeNumber(cfg.heightPx);
  const div = doc.createElement('div');
  div.className = kind === 'footer' ? 'odv-print-footer' : 'odv-print-header';
  const style = layout === 'overlay'
    ? 'position:absolute;' +
      (posBottom ? 'bottom:0;' : 'top:0;') +
      'left:0;right:0;' +
      (heightPx > 0 ? `min-height:${heightPx}px;box-sizing:border-box;` : '')
    : 'position:relative;' +
      (heightPx > 0 ? `min-height:${heightPx}px;box-sizing:border-box;` : '');
  div.setAttribute('style', style);

  // Token values are escaped in applyTemplateTokensEscaped; admin-authored markup is preserved
  // and then constrained to a small rich-text subset here.
  div.innerHTML = safeContent;
  return div;
}

/**
 * Build configured print-format header/watermark elements for a page.
 * @param {Document} doc
 * @param {TokenContext} tokenContext
 * @param {*} printFormatCfg
 * @returns {{ header: HTMLElement|null, watermark: HTMLElement|null }}
 */
function buildPrintFormatElements(doc, tokenContext, printFormatCfg) {
  const text = resolveCopyMarkerText(tokenContext);
  if (!text) return { header: null, watermark: null };

  let header = null;
  // Off by default, unlike the watermark: only an explicit true turns it on, as in generated PDFs.
  if (printFormatCfg?.headerMarker?.enabled === true) {
    header = doc.createElement('div');
    header.className = 'odv-print-format-header';
    header.textContent = text;
  }

  let watermark = null;
  if (enabled(printFormatCfg?.watermark?.enabled)) {
    const assetSrc = resolveWatermarkAssetSrc(printFormatCfg?.watermark || {}, i18next);
    if (assetSrc && isSafeImageSrc(assetSrc)) {
      watermark = doc.createElement('img');
      watermark.className = 'odv-print-watermark-image';
      watermark.setAttribute('alt', '');
      watermark.setAttribute('aria-hidden', 'true');
      watermark.dataset.text = text;
      watermark.src = assetSrc;
    } else {
      watermark = textWatermark(doc, text);
    }
  }

  return { header, watermark };
}

function textWatermark(doc, text) {
  const marker = doc.createElement('div');
  marker.className = 'odv-print-watermark';
  marker.textContent = text;
  marker.setAttribute('data-text', text);
  return marker;
}

/**
 * @param {Array<HTMLImageElement>} list
 * @param {function(): void} cb
 * @returns {void}
 */
function waitForImagesToLoad(list, cb) {
  if (!Array.isArray(list) || list.length === 0) {
    cb();
    return;
  }

  const promises = list.map((im) => new Promise((resolve) => {
    let settled = false;

    const onDone = (event) => {
      if (settled) return;
      settled = true;
      if (im.className === 'odv-print-watermark-image' &&
          (event?.type === 'error' || (!event && !im.naturalWidth))) {
        im.replaceWith(textWatermark(im.ownerDocument, im.dataset.text));
      }
      im.removeEventListener('load', onDone);
      im.removeEventListener('error', onDone);
      resolve();
    };

    im.addEventListener('load', onDone);
    im.addEventListener('error', onDone);
    if (im.complete) onDone();
  }));

  Promise.all(promises).then(() => cb());
}

/**
 * Content of the sheet that stands in for a page without an image.
 * @param {Document} doc
 * @param {number} pageNumber
 * @returns {HTMLElement}
 */
function buildUnavailablePageElement(doc, pageNumber) {
  const element = doc.createElement('div');
  element.className = 'odv-print-unavailable';
  element.textContent = getUnavailablePageText(pageNumber);
  return element;
}

/**
 * Attach pages and images into the (cleared) body, wait for image terminal states, then print.
 *
 * @param {Document} doc
 * @param {Array.<{src: (string|null), alt: string, pageNumber: number}>} pages
 * @param {number} printDelayMs
 * @param {PrintOverlayCfg} printHeaderCfg
 * @param {PrintOverlayCfg} printFooterCfg
 * @param {*} printFormatCfg
 * @param {TokenContext} tokenContext
 * @param {Array<*>} pageContexts
 * @param {(function((Error|null)): void)=} onPrinted Called once print() has returned, with the error if it failed.
 * @param {(function(number): void)=} onUnavailablePage Called with the page number of each stand-in sheet.
 * @returns {void}
 */
function populateBodyAndPrint(doc, pages, printDelayMs, printHeaderCfg, printFooterCfg, printFormatCfg, tokenContext, pageContexts, onPrinted, onUnavailablePage) {
  const body = ensureBody(doc);
  const total = pages.length;
  const imgs = [];
  const bundle = tokenContext?.bundle || {};

  for (let i = 0; i < pages.length; i += 1) {
    const pageWrapper = doc.createElement('div');
    pageWrapper.className = 'page' + (i === total - 1 ? ' last' : '');

    const pageTokenContext = makePageTokenContext(tokenContext || {}, Array.isArray(pageContexts) ? pageContexts[i] : null, bundle);
    const printFormatElements = buildPrintFormatElements(doc, pageTokenContext, printFormatCfg || {});
    const { watermark } = printFormatElements;
    if (watermark) {
      pageWrapper.appendChild(watermark);
      if (watermark.tagName === 'IMG') imgs.push(watermark);
    }

    const header = buildOverlayElement(doc, printHeaderCfg, pageTokenContext, i + 1, total, 'header');
    if (header) pageWrapper.appendChild(header);
    if (printFormatElements.header) pageWrapper.appendChild(printFormatElements.header);

    const contentWrapper = doc.createElement('div');
    contentWrapper.className = 'page-content';

    const { src, pageNumber } = pages[i];
    if (src && isSafeImageSrc(src)) {
      const img = doc.createElement('img');
      img.setAttribute('alt', pages[i].alt || tr('viewer.pageAlt', 'Page {page}', { page: i + 1 }));
      img.addEventListener('error', () => {
        logger.warn('A page image could not be loaded for printing', { page: pageNumber });
        img.replaceWith(buildUnavailablePageElement(doc, pageNumber));
        onUnavailablePage?.(pageNumber);
      }, { once: true });
      img.src = src;
      contentWrapper.appendChild(img);
      imgs.push(img);
    } else {
      logger.warn('A page without an image is printed as a stand-in sheet', { page: pageNumber });
      contentWrapper.appendChild(buildUnavailablePageElement(doc, pageNumber));
      onUnavailablePage?.(pageNumber);
    }
    pageWrapper.appendChild(contentWrapper);

    const footer = buildOverlayElement(doc, printFooterCfg, pageTokenContext, i + 1, total, 'footer');
    if (footer) pageWrapper.appendChild(footer);

    body.appendChild(pageWrapper);
  }

  const delay = normalizeNonNegativeNumber(printDelayMs);
  waitForImagesToLoad(imgs, () => {
    setTimeout(() => {
      let failure = null;
      try {
        // Without a window the iframe is gone and nothing can be printed.
        if (!doc.defaultView) throw new Error('The print document is no longer open');
        doc.defaultView.print();
      } catch (error) {
        failure = error instanceof Error ? error : new Error(String(error?.message || error));
        logger.warn('Print invocation failed', { error: failure.message });
      }
      onPrinted?.(failure);
    }, delay);
  });
}


/**
 * @param {*} printHeaderCfg
 * @param {*} printFooterCfg
 * @returns {string}
 */
function mergeOverlayCss(printHeaderCfg, printFooterCfg) {
  return [printHeaderCfg?.css, printFooterCfg?.css]
    .filter((entry) => typeof entry === 'string' && entry)
    .join('\n');
}

/**
 * Render a single-page print document in the given print iframe document.
 * @param {Document} doc
 * @param {Object} opts
 * @param {string} opts.dataUrl
 * @param {('portrait'|'landscape')} opts.orientation
 * @param {number} opts.printDelayMs
 * @param {PrintOverlayCfg} opts.printHeaderCfg
 * @param {PrintOverlayCfg=} opts.printFooterCfg
 * @param {*=} opts.printFormatCfg
 * @param {TokenContext} opts.tokenContext
 * @param {Array<*>=} opts.pageContexts
 * @param {(function(number): void)=} opts.onUnavailablePage Called with the page number of each stand-in sheet.
 * @param {(function((Error|null)): void)=} onPrinted Called once print() has returned, with the error if it failed.
 * @returns {void}
 */
export function renderSingleDocument(doc, opts, onPrinted) {
  const cssText = buildPrintCss(mergeOverlayCss(opts.printHeaderCfg, opts.printFooterCfg), opts.orientation, opts.printFormatCfg || {});
  ensureHead(doc, cssText);

  populateBodyAndPrint(
    doc,
    [{
      src: opts.dataUrl,
      alt: tr('print.alt.printableDocument', 'Printable Document'),
      pageNumber: resolvePrintedPageNumber(opts.pageContexts, undefined, 0),
    }],
    opts.printDelayMs,
    opts.printHeaderCfg || {},
    opts.printFooterCfg || {},
    opts.printFormatCfg || {},
    opts.tokenContext,
    opts.pageContexts || [],
    onPrinted,
    opts.onUnavailablePage
  );
}

/**
 * Render a multi-page print document in the given print iframe document.
 * @param {Document} doc
 * @param {Object} opts
 * @param {Array.<(string|null)>} opts.dataUrls One entry per printed page; null prints a stand-in sheet.
 * @param {Array.<number>=} opts.pageNumbers Page numbers aligned with `dataUrls`, for the stand-in sheets.
 * @param {number} opts.printDelayMs
 * @param {PrintOverlayCfg} opts.printHeaderCfg
 * @param {PrintOverlayCfg=} opts.printFooterCfg
 * @param {*=} opts.printFormatCfg
 * @param {TokenContext} opts.tokenContext
 * @param {Array<*>=} opts.pageContexts
 * @param {(function(number): void)=} opts.onUnavailablePage Called with the page number of each stand-in sheet.
 * @param {(function((Error|null)): void)=} onPrinted Called once print() has returned, with the error if it failed.
 * @returns {void}
 */
export function renderMultiDocument(doc, opts, onPrinted) {
  const cssText = buildPrintCss(mergeOverlayCss(opts.printHeaderCfg, opts.printFooterCfg), undefined, opts.printFormatCfg || {});
  ensureHead(doc, cssText);

  const pages = (opts.dataUrls || []).map((src, i) => ({
    src,
    alt: tr('viewer.pageAlt', 'Page {page}', { page: i + 1 }),
    pageNumber: resolvePrintedPageNumber(opts.pageContexts, opts.pageNumbers, i),
  }));

  populateBodyAndPrint(
    doc,
    pages,
    opts.printDelayMs,
    opts.printHeaderCfg || {},
    opts.printFooterCfg || {},
    opts.printFormatCfg || {},
    opts.tokenContext,
    opts.pageContexts || [],
    onPrinted,
    opts.onUnavailablePage
  );
}
