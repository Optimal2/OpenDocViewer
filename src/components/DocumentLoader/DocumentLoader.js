// File: src/components/DocumentLoader/DocumentLoader.js
/**
 * OpenDocViewer — Document loader orchestrator.
 *
 * WHAT CHANGED
 *   The legacy pipeline fetched, decoded, and rasterized everything up front. That works for small
 *   batches but becomes very expensive when users open thousands of pages at once.
 *
 *   The new loader now:
 *     1. resolves the ordered list of source URLs,
 *     2. optionally warns when the run looks too large,
 *     3. prefetches original source files into a temp store (memory or IndexedDB),
 *     4. analyzes page counts while prefetch work is still running,
 *     5. inserts lightweight page placeholders, and
 *     6. lets the viewer lazily render full pages / thumbnails on demand.
 */

import React, { useEffect, useContext, useRef, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { fileTypeFromBlob } from 'file-type';
import { hasJxlSignature, hasAvifSignature } from '../../utils/modernImageSignatures.js';
import ViewerContext from '../../contexts/viewerContext.js';
import logger from '../../logging/systemLogger.js';
import { fetchAndArrayBuffer, generateDocumentList, generateDemoList, getTotalPages } from './documentLoaderUtils.js';
import {
  getDocumentLoadingConfig,
  shouldRecommendStopping,
} from '../../utils/documentLoadingConfig.js';
import LoadPressureDialog from './LoadPressureDialog.jsx';
import { getPublicAssetUrl } from '../../utils/publicAssetUrl.js';
import {
  createReloadCacheSessionId,
  describeDocumentSourceKey,
} from '../../utils/reloadCacheIdentity.js';

/**
 * @typedef {Object} DocumentSourceItem
 * @property {string} url
 * @property {string=} ext
 * @property {number=} fileIndex
 * @property {string=} documentId
 * @property {string=} documentVersion
 * @property {string=} fileId
 * @property {number=} documentNumber
 * @property {number=} totalDocuments
 * @property {number=} documentFileNumber
 * @property {number=} documentFileCount
 * @property {string=} inlineBase64
 * @property {string=} inlineMimeType
 * @property {number=} inlineSizeBytes
 * @property {string=} sourcePackUrl
 * @property {string=} sourcePackFormat
 * @property {number=} pageCountHint
 * @property {string=} pageCountHintSource
 * @property {string=} sourceKind
 * @property {number=} sourceSizeBytes
 * @property {boolean=} missingSource
 */

/**
 * @typedef {Object} DocumentLoaderProps
 * @property {string=} folder
 * @property {string=} extension
 * @property {number=} endNumber
 * @property {Array.<DocumentSourceItem>=} sourceList
 * @property {string=} reloadCacheSeed
 * @property {boolean=} demoMode
 * @property {'repeat'|'mix'=} demoStrategy
 * @property {number=} demoCount
 * @property {Array.<string>=} demoFormats
 * @property {*} children
 */


/**
 * @typedef {Object} PagePlaceholderInput
 * @property {number} fileIndex
 * @property {string} sourceKey
 * @property {string} fileExtension
 * @property {number} pageCount
 * @property {string} mimeType
 * @property {number} sizeBytes
 * @property {number} startIndex
 * @property {string=} documentId
 * @property {string=} documentVersion
 * @property {string=} fileId
 * @property {number=} documentNumber
 * @property {number=} totalDocuments
 * @property {number=} documentPageStart
 * @property {number=} documentPageCount
 */

/**
 * @typedef {Object} FailedPlaceholderInput
 * @property {number} fileIndex
 * @property {number} startIndex
 * @property {string=} documentId
 * @property {number=} documentNumber
 * @property {number=} totalDocuments
 * @property {number=} documentPageStart
 * @property {number=} documentPageCount
 */

/**
 * @typedef {Object} ResolvedEntry
 * @property {string} url  Empty when the host gave no URL; the entry then has inline bytes or fails.
 * @property {number} fileIndex
 * @property {string} ext
 * @property {string=} documentId
 * @property {number=} documentNumber
 * @property {number=} totalDocuments
 * @property {number=} documentFileNumber
 * @property {number=} documentFileCount
 * @property {string=} inlineBase64
 * @property {string=} inlineMimeType
 * @property {number=} inlineSizeBytes
 * @property {number=} pageCountHint
 * @property {string=} pageCountHintSource
 * @property {string=} sourceKind
 * @property {number=} sourceSizeBytes
 * @property {boolean=} missingSource
 */

/**
 * @typedef {Object} LoadPressureSummary
 * @property {'preload'|'analysis'} phase
 * @property {number} sourceCount
 * @property {number} discoveredPageCount
 * @property {number} estimatedPageCount
 * @property {number} prefetchedBytes
 * @property {string} tempStoreMode
 * @property {boolean} tempStoreProtected
 * @property {boolean} recommendStop
 * @property {number=} prefetchConcurrency
 */

/**
 * @typedef {Object} PageEstimateStats
 * @property {number} sourceCount
 * @property {number} pageCount
 */

/**
 * @typedef {Object} PrefetchResult
 * @property {boolean} ok
 * @property {string=} sourceKey
 * @property {string=} fileExtension
 * @property {string=} mimeType
 * @property {number=} sizeBytes
 * @property {number} fileIndex
 * @property {string} url
 * @property {('document-version'|'document-url-fallback'|'url')=} cacheKeyMode
 * @property {*=} stats
 * @property {(Blob|undefined)} analysisBlob
 * @property {(number|undefined)} pageCountHint
 * @property {boolean=} aborted
 * @property {*=} error
 */

/**
 * @param {number} concurrency
 * @returns {function(function(): Promise<any>): Promise<any>}
 */
function createLimiter(concurrency) {
  const limit = Math.max(1, Number(concurrency) || 1);
  let activeCount = 0;
  /** @type {Array<{ task:function():Promise<any>, resolve:function(any):void, reject:function(*):void }>} */
  const queue = [];

  const pump = () => {
    while (activeCount < limit && queue.length > 0) {
      const next = queue.shift();
      if (!next) return;
      activeCount += 1;
      Promise.resolve()
        .then(next.task)
        .then(next.resolve, next.reject)
        .finally(() => {
          if (activeCount <= 0) {
            logger.warn('Document loader concurrency counter was already zero before task completion.');
            activeCount = 0;
          } else {
            activeCount -= 1;
          }
          pump();
        });
    }
  };

  return (task) => new Promise((resolve, reject) => {
    queue.push({ task, resolve, reject });
    pump();
  });
}

function nowMs() {
  try {
    const performanceRef = typeof globalThis !== 'undefined' ? globalThis.performance : null;
    return performanceRef && typeof performanceRef.now === 'function' ? performanceRef.now() : Date.now();
  } catch {
    return Date.now();
  }
}

/**
 * @param {string} url
 * @returns {string}
 */
function inferUrlExtension(url) {
  const match = String(url || '').toLowerCase().match(/\.([a-z0-9]+)(?:$|\?|#)/i);
  return match ? match[1].toLowerCase() : '';
}

/**
 * @param {string} value
 * @returns {string}
 */
function normalizeExtension(value) {
  const ext = String(value || '').toLowerCase().replace(/^\./, '');
  if (ext === 'jpeg') return 'jpg';
  if (ext === 'tif') return 'tiff';
  return ext;
}

const SUPPORTED_SOURCE_EXTENSIONS = Object.freeze(new Set([
  'avif',
  'bmp',
  'gif',
  'jpg',
  'jxl',
  'pdf',
  'png',
  'tiff',
  'webp',
]));

const TEXT_LIKE_SOURCE_MIME_RE = /^(?:text\/|application\/(?:html|json|javascript|xhtml\+xml|xml|[\w.-]+\+(?:json|xml))|image\/svg\+xml)(?:[;\s]|$)/i;

/**
 * @param {string} value
 * @returns {boolean}
 */
function isSupportedSourceExtension(value) {
  return SUPPORTED_SOURCE_EXTENSIONS.has(normalizeExtension(value));
}

/**
 * @param {string} mimeType
 * @returns {boolean}
 */
function isTextLikeSourceMime(mimeType) {
  return TEXT_LIKE_SOURCE_MIME_RE.test(String(mimeType || '').trim());
}

/**
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function asciiHead(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array();
  const chars = [];
  const limit = Math.min(view.length, 96);
  for (let index = 0; index < limit; index += 1) {
    const code = view[index];
    chars.push(code >= 32 && code <= 126 ? String.fromCharCode(code) : ' ');
  }
  return chars.join('').trimStart();
}

/**
 * @param {Uint8Array} bytes
 * @returns {boolean}
 */
function looksLikeTextPayload(bytes) {
  const head = asciiHead(bytes).toLowerCase();
  return head.startsWith('<!doctype')
    || head.startsWith('<html')
    || head.startsWith('<script')
    || head.startsWith('<?xml')
    || head.startsWith('{')
    || head.startsWith('[');
}

/**
 * @param {Uint8Array} bytes
 * @param {string} signature
 * @returns {boolean}
 */
function startsWithAscii(bytes, signature) {
  const text = String(signature || '');
  if (!bytes || bytes.length < text.length) return false;
  for (let index = 0; index < text.length; index += 1) {
    if (bytes[index] !== text.charCodeAt(index)) return false;
  }
  return true;
}

/**
 * @param {Uint8Array} bytes
 * @param {string} ext
 * @returns {boolean}
 */
function matchesKnownSourceSignature(bytes, ext) {
  const normalized = normalizeExtension(ext);
  if (normalized === 'jxl') return hasJxlSignature(bytes);
  if (normalized === 'avif') return hasAvifSignature(bytes);
  if (!bytes || bytes.length < 4) return false;

  switch (normalized) {
    case 'pdf':
      return startsWithAscii(bytes, '%PDF-');
    case 'png':
      return bytes.length >= 8
        && bytes[0] === 0x89
        && bytes[1] === 0x50
        && bytes[2] === 0x4e
        && bytes[3] === 0x47
        && bytes[4] === 0x0d
        && bytes[5] === 0x0a
        && bytes[6] === 0x1a
        && bytes[7] === 0x0a;
    case 'jpg':
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'gif':
      return startsWithAscii(bytes, 'GIF87a') || startsWithAscii(bytes, 'GIF89a');
    case 'bmp':
      return startsWithAscii(bytes, 'BM');
    case 'webp':
      return bytes.length >= 12 && startsWithAscii(bytes, 'RIFF') && startsWithAscii(bytes.slice(8), 'WEBP');
    case 'tiff':
      return (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00)
        || (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a);
    default:
      return false;
  }
}

/**
 * @param {Blob} blob
 * @returns {Promise<Uint8Array>}
 */
async function readBlobHeadBytes(blob) {
  if (!(blob instanceof Blob) || blob.size <= 0) return new Uint8Array();
  const buffer = await blob.slice(0, 512).arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Resolve source type information with a cheap signature-first path. Most ODV integrations already
 * send a reliable extension, so we can avoid the heavier `file-type` probe when the first bytes
 * confirm that extension. If the signature does not match, fall back to the full detector so
 * mislabeled or extensionless sources still load correctly.
 *
 * @param {Object} input
 * @param {*} input.entry
 * @param {Blob} input.blob
 * @param {string=} input.responseMimeType
 * @returns {Promise<{detectedType:(Object|null), mimeType:string, fileExtension:string, headBytes:Uint8Array}>}
 */
async function resolveFetchedSourcePayload({ entry, blob, responseMimeType = '' }) {
  const initialMimeType = String(
    responseMimeType
    || blob?.type
    || 'application/octet-stream'
  );
  const expectedExt = normalizeExtension(entry?.ext || inferUrlExtension(entry?.url || ''));
  const mimeExt = normalizeExtension(mimeToExtension(initialMimeType));
  const headBytes = await readBlobHeadBytes(blob);
  const signatureExt = [expectedExt, mimeExt, 'jxl', 'avif']
    .filter(Boolean)
    .find((ext) => isSupportedSourceExtension(ext) && matchesKnownSourceSignature(headBytes, ext)) || '';

  if (signatureExt) {
    return {
      detectedType: null,
      mimeType: initialMimeType,
      fileExtension: signatureExt,
      headBytes,
    };
  }

  let detectedType = null;
  try {
    detectedType = await fileTypeFromBlob(blob);
  } catch (error) {
    logger.debug('File type detector failed; falling back to MIME type and source extension.', {
      url: redactUrlForLog(entry?.url || ''),
      error: String(error?.message || error),
    });
  }

  const mimeType = String(
    detectedType?.mime
    || initialMimeType
    || 'application/octet-stream'
  );
  const fileExtension = normalizeExtension(
    detectedType?.ext
    || mimeToExtension(mimeType)
    || expectedExt
    || 'png'
  );

  return {
    detectedType,
    mimeType,
    fileExtension,
    headBytes,
  };
}

/**
 * Gateway source packs already carry verified file metadata from the prepared server-side session.
 * Keep validation cheap for that path: confirm that the payload does not look like an HTML/error
 * response, then use the gateway extension/content type instead of running a full magic detector for
 * every frame. That keeps large source packs from serializing transport behind per-file type probes.
 *
 * @param {Object} input
 * @param {*} input.entry
 * @param {Blob} input.blob
 * @param {*=} input.header
 * @param {Uint8Array=} input.headBytes
 * @returns {Promise<{detectedType:(Object|null), mimeType:string, fileExtension:string, headBytes:Uint8Array}>}
 */
async function resolveTrustedSourcePackPayload({ entry, blob, header = null, headBytes = undefined }) {
  const expectedExt = normalizeExtension(
    header?.ext
    || entry?.ext
    || inferUrlExtension(header?.displayName || entry?.url || '')
  );
  const headerMimeType = String(
    header?.contentType
    || blob?.type
    || mimeForExtension(expectedExt)
    || 'application/octet-stream'
  );
  const resolvedHeadBytes = headBytes instanceof Uint8Array ? headBytes : await readBlobHeadBytes(blob);
  const modernSignatureExt = ['jxl', 'avif']
    .find((ext) => matchesKnownSourceSignature(resolvedHeadBytes, ext)) || '';
  if (modernSignatureExt) {
    return {
      detectedType: null,
      mimeType: mimeForExtension(modernSignatureExt) || headerMimeType,
      fileExtension: modernSignatureExt,
      headBytes: resolvedHeadBytes,
    };
  }

  if (isSupportedSourceExtension(expectedExt)) {
    return {
      detectedType: null,
      mimeType: headerMimeType,
      fileExtension: expectedExt,
      headBytes: resolvedHeadBytes,
    };
  }

  return resolveFetchedSourcePayload({
    entry,
    blob,
    responseMimeType: headerMimeType,
  });
}

/**
 * @param {string} fileExtension
 * @returns {boolean}
 */
function needsPageCountAnalysis(fileExtension) {
  const normalized = normalizeExtension(fileExtension);
  return normalized === 'pdf' || normalized === 'tiff';
}

/**
 * @param {*} entry
 * @param {string} resolvedFileExtension
 * @returns {(number|undefined)}
 */
function resolveTrustedEntryPageCountHint(entry, resolvedFileExtension) {
  const hint = toPositiveIntOrUndefined(entry?.pageCountHint);
  if (!hint) return undefined;

  const entryExt = normalizeExtension(entry?.ext || inferUrlExtension(entry?.url || ''));
  const resolvedExt = normalizeExtension(resolvedFileExtension);
  if (entryExt && resolvedExt && entryExt !== resolvedExt) return undefined;

  return hint;
}

/**
 * @param {Array<ResolvedEntry>} entries
 * @returns {number}
 */
function resolveExactPlannedPageCount(entries) {
  if (!Array.isArray(entries) || entries.length <= 0) return 0;
  let total = 0;
  for (const entry of entries) {
    const hint = toPositiveIntOrUndefined(entry?.pageCountHint);
    if (!hint) return 0;
    total += hint;
  }
  return total;
}

/**
 * Large multi-page PDFs should not start their background render warm-up while the loader is still
 * discovering more sources. The automatic PDF worker policy depends on the final PDF page count; if
 * warm-up starts too early the worker pool can be rebuilt mid-run as the count grows.
 *
 * @param {Object} input
 * @param {string} input.fileExtension
 * @param {number} input.pageCount
 * @param {number} input.sourceCount
 * @returns {boolean}
 */
function shouldDeferSourceWarmup({ fileExtension, pageCount, sourceCount }) {
  return normalizeExtension(fileExtension) === 'pdf'
    && Math.max(1, Number(pageCount) || 1) >= 100
    && Math.max(0, Number(sourceCount) || 0) > 1;
}

/**
 * Resolve multi-page source page counts inside the prefetch worker queue so many small PDF/TIFF
 * files do not create a second sequential analysis phase after all sources have been fetched.
 * Returns undefined when the count fails; the load run then counts once more.
 *
 * @param {Object} input
 * @param {string} input.sourceKey
 * @param {string} input.url
 * @param {Blob} input.blob
 * @param {string} input.fileExtension
 * @param {(function(string, number):void)=} input.recordLoaderPhaseTiming
 * @returns {Promise<(number|undefined)>}
 */
async function resolvePrefetchedPageCountHint({
  sourceKey,
  url,
  blob,
  fileExtension,
  recordLoaderPhaseTiming,
}) {
  if (!needsPageCountAnalysis(fileExtension)) return 1;

  try {
    const arrayBuffer = blob instanceof Blob ? await blob.arrayBuffer() : null;
    if (!arrayBuffer) throw new Error(`Prefetched source is missing analysis bytes for ${sourceKey}`);

    const analysisStartedAt = nowMs();
    const pageCount = Math.max(1, Number(await getTotalPages(arrayBuffer, fileExtension)) || 1);
    recordLoaderPhaseTiming?.('analysis', nowMs() - analysisStartedAt);
    return pageCount;
  } catch (error) {
    logger.warn('Failed to determine page count during prefetch; counting once more later', {
      sourceKey,
      url: redactUrlForLog(url),
      error: describeErrorForLog(error, url),
    });
    return undefined;
  }
}

/**
 * @param {string} url
 * @returns {string}
 */
function redactUrlForLog(url) {
  try {
    const baseUrl = typeof globalThis !== 'undefined' && globalThis.location
      ? globalThis.location.href
      : 'http://localhost/';
    const parsed = new URL(String(url || ''), baseUrl || 'http://localhost/');
    parsed.search = parsed.search ? '?...' : '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return String(url || '').split('?')[0];
  }
}

/**
 * Error text for a log record, with the URL in its short form.
 *
 * @param {*} error
 * @param {string} url
 * @returns {string}
 */
function describeErrorForLog(error, url) {
  const text = String(error?.message || error);
  const rawUrl = String(url || '');
  return rawUrl ? text.split(rawUrl).join(redactUrlForLog(rawUrl)) : text;
}

/**
 * @param {string} mimeType
 * @returns {string}
 */
function mimeToExtension(mimeType) {
  const type = String(mimeType || '').toLowerCase();
  if (type.split(';')[0].trim() === 'image/jxl') return 'jxl';
  if (type.split(';')[0].trim() === 'image/avif') return 'avif';
  if (type.includes('pdf')) return 'pdf';
  if (type.includes('tif')) return 'tiff';
  if (type.includes('png')) return 'png';
  if (type.includes('jpeg') || type.includes('jpg')) return 'jpg';
  if (type.includes('gif')) return 'gif';
  if (type.includes('bmp')) return 'bmp';
  if (type.includes('webp')) return 'webp';
  return '';
}

/**
 * @param {*} config
 * @returns {boolean}
 */
function isReloadCacheEnabled(config) {
  return Math.max(0, Number(config?.sourceStore?.reloadCacheTtlMs) || 0) > 0
    || Math.max(0, Number(config?.assetStore?.reloadCacheTtlMs) || 0) > 0;
}

/**
 * @param {*} config
 * @returns {'memory'|'indexeddb'}
 */
function getInitialTempStoreMode(config) {
  if (isReloadCacheEnabled(config)) return 'indexeddb';
  return String(config?.sourceStore?.mode || '').toLowerCase() === 'indexeddb' ? 'indexeddb' : 'memory';
}

/**
 * Resolve the best-effort extension we can use for page-count estimation before every source has
 * been fetched. Unknown entries intentionally fall back to an empty string so the estimator can
 * remain conservative instead of assuming that all unfetched sources behave like the first PDF/TIFF.
 *
 * @param {ResolvedEntry} entry
 * @returns {string}
 */
function getEstimatedEntryExtension(entry) {
  // Keep the warning estimator conservative. Explicit source-list extension hints can be wrong in
  // upstream integrations that proxy mixed file types through ticket-style URLs, so only use an
  // extension that is visible in the URL itself.
  return normalizeExtension(inferUrlExtension(entry?.url || ''));
}

/**
 * Update per-extension page-count statistics used by the conservative warning estimator.
 *
 * @param {Map<string, PageEstimateStats>} statsMap
 * @param {string} extension
 * @param {number} pageCount
 * @returns {void}
 */
function updatePageEstimateStats(statsMap, extension, pageCount) {
  const key = normalizeExtension(extension);
  if (!key) return;
  const current = statsMap.get(key) || { sourceCount: 0, pageCount: 0 };
  current.sourceCount += 1;
  current.pageCount += Math.max(1, Number(pageCount) || 1);
  statsMap.set(key, current);
}

/**
 * Estimate the final page count conservatively.
 *
 * The previous estimator multiplied the average pages of the already processed sources by the total
 * number of sources. That badly overestimated mixed batches where the first few sources happened to
 * be multipage PDFs but the remaining hundreds of sources were single-page raster images.
 *
 * This estimator instead keeps per-extension averages and assumes 1 page for any unfetched source
 * whose extension is unknown or has not yet been sampled. That still catches genuinely large PDF/TIFF
 * runs but avoids alarming false positives for mixed batches.
 *
 * @param {ResolvedEntry[]} entries
 * @param {number} processedSourceCount
 * @param {number} discoveredPageCount
 * @param {Map<string, PageEstimateStats>} statsMap
 * @returns {number}
 */
function estimateTotalPagesConservatively(entries, processedSourceCount, discoveredPageCount, statsMap) {
  const processed = Math.max(0, Math.floor(Number(processedSourceCount) || 0));
  const discovered = Math.max(0, Math.floor(Number(discoveredPageCount) || 0));
  if (!Array.isArray(entries) || entries.length <= processed) return discovered;

  let estimate = discovered;
  for (let index = processed; index < entries.length; index += 1) {
    const extension = getEstimatedEntryExtension(entries[index]);
    const stats = extension ? statsMap.get(extension) : null;
    const averagePages = stats && stats.sourceCount > 0
      ? Math.max(1, Math.round(stats.pageCount / stats.sourceCount))
      : 1;
    estimate += averagePages;
  }

  return Math.max(discovered, estimate);
}

/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
function sleep(ms) {
  const delay = Math.max(0, Number(ms) || 0);
  if (delay <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    setTimeout(resolve, delay);
  });
}

/**
 * Build a consistent HTTP error so the retry classifier can inspect the status code.
 *
 * @param {string} url
 * @param {number} status
 * @returns {Error}
 */
function createPrefetchHttpError(url, status) {
  const error = new Error(`Failed to fetch ${redactUrlForLog(url)} (status ${status})`);
  error.status = Number(status) || 0;
  error.isHttpError = true;
  return error;
}

/**
 * Host integrations often expose short-lived file tickets. When those expire, every source URL in
 * the new ODV run can fail with 404/410 or an auth-style response. Those are not transient ODV
 * failures; they mean the host must issue a fresh document session.
 *
 * @param {*} error
 * @returns {boolean}
 */
function isSourceUnavailableError(error) {
  const status = Number(error?.status);
  if (status === 401 || status === 403 || status === 404 || status === 410) return true;
  if (error?.isInvalidSourcePayload && error?.isTransientSourcePayload) return true;
  return false;
}

/**
 * @param {Object} input
 * @param {number} input.failureCount
 * @param {number} input.sourceCount
 * @returns {Error}
 */
function createSourceUnavailableSessionError({ failureCount, sourceCount }) {
  const error = new Error(
    `Document source tickets could not be resolved (${failureCount} of ${sourceCount} initial sources failed). The host session may have expired and must issue fresh document links.`
  );
  error.isSourceUnavailableSession = true;
  return error;
}

/**
 * Build a timeout-flavoured prefetch error so the loader can fail fast without waiting for the
 * browser/network stack to decide when a stuck request should finally die.
 *
 * @param {string} url
 * @param {number} timeoutMs
 * @returns {Error}
 */
function createPrefetchTimeoutError(url, timeoutMs) {
  const error = new Error(`Prefetch timed out for ${redactUrlForLog(url)} after ${timeoutMs} ms`);
  error.isTimeoutError = true;
  error.timeoutMs = Number(timeoutMs) || 0;
  return error;
}

/**
 * Build a source-validation error. A common operational failure mode behind host iframe
 * integrations is an HTTP 200 response that contains an HTML login/error page instead of document
 * bytes. Such payloads must not be stored in ODV's temp caches as images/PDF files.
 *
 * @param {string} message
 * @param {Object=} details
 * @returns {Error}
 */
function createInvalidSourcePayloadError(message, details = {}) {
  const error = new Error(message);
  error.isInvalidSourcePayload = true;
  error.isTransientSourcePayload = !!details.retryable;
  error.details = details;
  return error;
}

/**
 * Validate that a fetched source looks like a renderable document before it is saved to ODV's
 * session temp store. This intentionally rejects text-like payloads even when the URL or host
 * metadata claims an image/PDF extension, because expired upstream sessions often return HTML.
 *
 * @param {Object} input
 * @param {ResolvedEntry} input.entry
 * @param {Blob} input.blob
 * @param {(Object|null)} input.detectedType
 * @param {string} input.mimeType
 * @param {string} input.fileExtension
 * @param {Uint8Array=} input.headBytes
 * @returns {Promise<void>}
 */
async function validateFetchedSourceBlob({ entry, blob, detectedType, mimeType, fileExtension, headBytes }) {
  const normalizedExt = normalizeExtension(fileExtension);
  const detectedExt = normalizeExtension(detectedType?.ext || '');
  const mimeExt = normalizeExtension(mimeToExtension(mimeType));
  const expectedExt = normalizeExtension(entry?.ext || inferUrlExtension(entry?.url || ''));
  const resolvedHeadBytes = headBytes instanceof Uint8Array ? headBytes : await readBlobHeadBytes(blob);
  const signatureExt = [detectedExt, normalizedExt, expectedExt]
    .filter(Boolean)
    .find((ext) => matchesKnownSourceSignature(resolvedHeadBytes, ext)) || '';

  const details = {
    url: redactUrlForLog(entry?.url || ''),
    fileIndex: Number(entry?.fileIndex || 0),
    expectedExt,
    detectedExt,
    mimeExt,
    resolvedExt: normalizedExt,
    mimeType: String(mimeType || ''),
    sizeBytes: Number(blob?.size || 0),
  };

  if ((normalizedExt === 'jxl' || normalizedExt === 'avif')
    && !matchesKnownSourceSignature(resolvedHeadBytes, normalizedExt)) {
    throw createInvalidSourcePayloadError('Modern image signature does not match its declared type.', details);
  }

  if (!isSupportedSourceExtension(normalizedExt)) {
    throw createInvalidSourcePayloadError(
      `Fetched source is not a supported ODV document type (${normalizedExt || 'unknown'}).`,
      details
    );
  }

  // A verified signature outranks the text check: arbitrary header bytes, such as the length bytes
  // after a JPEG marker, can look like the start of a JSON answer.
  if (!signatureExt && (looksLikeTextPayload(resolvedHeadBytes) || isTextLikeSourceMime(mimeType))) {
    throw createInvalidSourcePayloadError(
      'Fetched source looked like text/HTML/JSON instead of document bytes. The upstream session or document endpoint may have expired or returned an error page.',
      { ...details, retryable: true }
    );
  }

  if (detectedExt && isSupportedSourceExtension(detectedExt)) return;
  if (signatureExt) return;

  const mimeLooksRenderable = mimeExt && isSupportedSourceExtension(mimeExt);
  const imageMime = /^image\/(?!svg\+xml)/i.test(String(mimeType || ''));
  if (mimeLooksRenderable || imageMime) return;

  throw createInvalidSourcePayloadError(
    'Fetched source could not be verified as a supported PDF/image payload.',
    details
  );
}

/**
 * Retry only errors that are likely to be transient in real deployments: browser/network fetch
 * failures and gateway-style HTTP responses. Permanent input problems such as 404 are not retried.
 *
 * @param {*} error
 * @returns {boolean}
 */
function isTransientPrefetchError(error) {
  if (!error) return false;
  if (error?.isTransientSourcePayload === true) return true;
  const status = Number(error?.status);
  if (Number.isFinite(status)) {
    return status === 408 || status === 425 || status === 429 || status >= 500;
  }

  const name = String(error?.name || '').toLowerCase();
  if (name === 'typeerror') return true;

  const message = String(error?.message || '').toLowerCase();
  return message.includes('failed to fetch')
    || message.includes('networkerror')
    || message.includes('network error')
    || message.includes('load failed')
    || message.includes('timed out')
    || message.includes('timeout');
}

/**
 * Decode host-provided Base64 source bytes without routing through `fetch(data:...)`.
 * Gateway integrations use this for small raster batches where hundreds of per-file source
 * requests would otherwise dominate the initial load.
 *
 * @param {ResolvedEntry} entry
 * @returns {(Blob|null)}
 */
function buildInlineSourceBlob(entry) {
  const encoded = typeof entry?.inlineBase64 === 'string' ? entry.inlineBase64 : '';
  if (!encoded) return null;

  try {
    let normalized = encoded.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    const padding = normalized.length % 4;
    if (padding === 2) normalized += '==';
    if (padding === 3) normalized += '=';
    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    const mimeType = String(entry.inlineMimeType || mimeForExtension(entry.ext) || 'application/octet-stream');
    return new Blob([bytes], { type: mimeType });
  } catch (error) {
    logger.warn('Inline source bytes could not be decoded; falling back to source URL', {
      fileIndex: entry?.fileIndex,
      url: redactUrlForLog(entry?.url || ''),
      error: String(error?.message || error),
    });
    return null;
  }
}

const SOURCE_PACK_MAGIC = 'ODVSP1\n';
const SOURCE_PACK_HEADER_LIMIT_BYTES = 64 * 1024;
const SOURCE_PACK_MAX_PAYLOAD_BYTES = 64 * 1024 * 1024;
/** Longest silence accepted from a source pack. A server may prepare many files before it answers. */
const SOURCE_PACK_STALL_LIMIT_MS = 60 * 1000;

function getSourcePackUrl(entries) {
  if (!Array.isArray(entries) || entries.length <= 0) return '';
  const first = entries.find((entry) => typeof entry?.sourcePackUrl === 'string' && entry.sourcePackUrl.trim());
  if (!first) return '';
  // Frames are matched to entries by position. When the host left out a URL, its numbering of the
  // files is not known, and a frame could end up in the wrong document.
  if (entries.some((entry) => !entry?.url)) {
    logger.warn('Source pack is not used because a file entry has no URL; fetching each file instead');
    return '';
  }
  return String(first.sourcePackUrl).trim();
}

/**
 * @param {*} bytes
 * @returns {(number|undefined)}
 */
function readUint32LittleEndian(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) return undefined;
  return (bytes[0] | (bytes[1] << 8) | (bytes[2] << 16) | (bytes[3] << 24)) >>> 0;
}

async function readExactStreamBytes(reader, state, length) {
  const expectedLength = Math.max(0, Number(length) || 0);
  if (expectedLength <= 0) return new Uint8Array(0);

  const output = new Uint8Array(expectedLength);
  let written = 0;

  while (written < expectedLength) {
    if (!state.chunk || state.offset >= state.chunk.length) {
      const next = await reader.read();
      if (next.done) return null;
      state.chunk = next.value instanceof Uint8Array ? next.value : new Uint8Array(next.value || []);
      state.offset = 0;
      if (state.chunk.length <= 0) continue;
    }

    const available = state.chunk.length - state.offset;
    const take = Math.min(available, expectedLength - written);
    output.set(state.chunk.subarray(state.offset, state.offset + take), written);
    state.offset += take;
    written += take;
  }

  return output;
}

/**
 * @param {string} ext
 * @returns {string}
 */
function mimeForExtension(ext) {
  switch (normalizeExtension(ext)) {
    case 'jxl': return 'image/jxl';
    case 'avif': return 'image/avif';
    case 'pdf': return 'application/pdf';
    case 'tiff': return 'image/tiff';
    case 'png': return 'image/png';
    case 'jpg': return 'image/jpeg';
    case 'gif': return 'image/gif';
    case 'bmp': return 'image/bmp';
    case 'webp': return 'image/webp';
    default: return '';
  }
}

/**
 * @param {*} value
 * @returns {(number|undefined)}
 */
function toPositiveIntOrUndefined(value) {
  const numeric = Math.floor(Number(value) || 0);
  return numeric > 0 ? numeric : undefined;
}

/**
 * Extract multi-document source context from an entry or placeholder input.
 *
 * @param {*} value
 * @returns {{ documentId:(string|undefined), documentNumber:(number|undefined), totalDocuments:(number|undefined), documentFileNumber:(number|undefined), documentFileCount:(number|undefined), hasDocumentContext:boolean, hasMultipleDocuments:boolean }}
 */
function resolveDocumentSourceContext(value) {
  const documentNumber = toPositiveIntOrUndefined(value?.documentNumber);
  const totalDocuments = toPositiveIntOrUndefined(value?.totalDocuments);
  const documentFileNumber = toPositiveIntOrUndefined(value?.documentFileNumber);
  const documentFileCount = toPositiveIntOrUndefined(value?.documentFileCount);
  const rawDocumentId = value?.documentId;
  const documentId = rawDocumentId != null && String(rawDocumentId).trim()
    ? String(rawDocumentId)
    : undefined;
  const hasDocumentContext = !!documentId && !!documentNumber && !!totalDocuments;

  return {
    documentId,
    documentNumber,
    totalDocuments,
    documentFileNumber,
    documentFileCount,
    hasDocumentContext,
    hasMultipleDocuments: hasDocumentContext && totalDocuments > 1,
  };
}

/**
 * @param {*} entry
 * @returns {string}
 */
function getDocumentProgressKey(entry) {
  const context = resolveDocumentSourceContext(entry);
  if (!context.hasDocumentContext) return '';
  return context.documentId ? `doc:${context.documentId}` : `doc:${context.documentNumber}`;
}

/**
 * Patch the final page-count and boundary flags onto every page in a document once the loader knows
 * where that document ends.
 *
 * @param {Function} patchPageAtIndex
 * @param {number} startIndex
 * @param {number} endIndex
 * @param {number} documentPageCount
 * @returns {void}
 */
function finalizeDocumentPages(patchPageAtIndex, startIndex, endIndex, documentPageCount) {
  const start = Math.max(0, Number(startIndex) || 0);
  const end = Math.max(start, Number(endIndex) || 0);
  const total = Math.max(1, Number(documentPageCount) || 1);

  for (let index = start; index <= end; index += 1) {
    patchPageAtIndex(index, (current) => {
      if (!current) return {};
      const documentPageNumber = toPositiveIntOrUndefined(current.documentPageNumber)
        || (index - start + 1);
      return {
        documentPageNumber,
        documentPageCount: total,
        isDocumentStart: index === start,
        isDocumentEnd: index === end,
      };
    });
  }
}

/**
 * @param {PagePlaceholderInput} input
 * @returns {Array<Object>}
 */
function createPagePlaceholders(input) {
  const pages = [];
  const documentContext = resolveDocumentSourceContext(input);
  const documentPageStart = Math.max(0, Number(input.documentPageStart) || 0);
  const finalDocumentPageCount = toPositiveIntOrUndefined(input.documentPageCount);

  for (let pageIndex = 0; pageIndex < input.pageCount; pageIndex += 1) {
    const documentPageNumber = documentContext.hasDocumentContext
      ? documentPageStart + pageIndex + 1
      : undefined;

    pages.push({
      sourceKey: input.sourceKey,
      status: 1,
      fullSizeStatus: 0,
      thumbnailStatus: 0,
      fullSizeUrl: '',
      thumbnailUrl: '',
      thumbnailUsesFullAsset: false,
      loaded: false,
      fileExtension: input.fileExtension,
      fileIndex: input.fileIndex,
      pageIndex,
      allPagesIndex: input.startIndex + pageIndex,
      sourceMimeType: input.mimeType,
      sourceSizeBytes: input.sizeBytes,
      documentId: documentContext.documentId,
      documentNumber: documentContext.documentNumber,
      totalDocuments: documentContext.totalDocuments,
      documentPageNumber,
      documentPageCount: finalDocumentPageCount,
      isDocumentStart: !!documentPageNumber && documentPageNumber === 1,
      isDocumentEnd: !!documentPageNumber && !!finalDocumentPageCount && documentPageNumber === finalDocumentPageCount,
    });
  }
  return pages;
}

/**
 * @param {FailedPlaceholderInput} input
 * @returns {Array<Object>}
 */
function createFailedPlaceholder(input) {
  const documentContext = resolveDocumentSourceContext(input);
  const documentPageStart = Math.max(0, Number(input.documentPageStart) || 0);
  const finalDocumentPageCount = toPositiveIntOrUndefined(input.documentPageCount);
  const documentPageNumber = documentContext.hasDocumentContext
    ? documentPageStart + 1
    : undefined;

  return [{
    sourceKey: `failed_${input.fileIndex}_${input.startIndex}`,
    status: -1,
    fullSizeStatus: -1,
    thumbnailStatus: -1,
    fullSizeUrl: getPublicAssetUrl('lost.png'),
    thumbnailUrl: getPublicAssetUrl('lost.png'),
    thumbnailUsesFullAsset: false,
    loaded: false,
    fileExtension: 'png',
    fileIndex: input.fileIndex,
    pageIndex: 0,
    allPagesIndex: input.startIndex,
    documentId: documentContext.documentId,
    documentNumber: documentContext.documentNumber,
    totalDocuments: documentContext.totalDocuments,
    documentPageNumber,
    documentPageCount: finalDocumentPageCount,
    isDocumentStart: !!documentPageNumber && documentPageNumber === 1,
    isDocumentEnd: !!documentPageNumber && !!finalDocumentPageCount && documentPageNumber === finalDocumentPageCount,
  }];
}

/**
 * @param {Array<DocumentSourceItem>|null|undefined} sourceList
 * @param {boolean|undefined} demoMode
 * @param {'repeat'|'mix'|undefined} demoStrategy
 * @param {number|undefined} demoCount
 * @param {Array<string>|undefined} demoFormats
 * @param {string|undefined} folder
 * @param {string|undefined} extension
 * @param {number|undefined} endNumber
 * @returns {Array<ResolvedEntry>}
 */
function resolveEntries(sourceList, demoMode, demoStrategy, demoCount, demoFormats, folder, extension, endNumber) {
  if (Array.isArray(sourceList) && sourceList.length > 0) {
    return sourceList
      .map((item, index) => ({
        url: String(item?.url || ''),
        fileIndex: Number.isFinite(item?.fileIndex) ? Number(item.fileIndex) : index,
        ext: normalizeExtension(item?.ext || inferUrlExtension(item?.url || '')),
        documentId: item?.documentId != null && String(item.documentId).trim()
          ? String(item.documentId)
          : undefined,
        documentVersion: item?.documentVersion != null && String(item.documentVersion).trim()
          ? String(item.documentVersion)
          : undefined,
        fileId: item?.fileId != null && String(item.fileId).trim()
          ? String(item.fileId)
          : undefined,
        documentNumber: toPositiveIntOrUndefined(item?.documentNumber),
        totalDocuments: toPositiveIntOrUndefined(item?.totalDocuments),
        documentFileNumber: toPositiveIntOrUndefined(item?.documentFileNumber),
        documentFileCount: toPositiveIntOrUndefined(item?.documentFileCount),
        inlineBase64: typeof item?.inlineBase64 === 'string' && item.inlineBase64 ? item.inlineBase64 : undefined,
        inlineMimeType: typeof item?.inlineMimeType === 'string' && item.inlineMimeType ? item.inlineMimeType : undefined,
        inlineSizeBytes: toPositiveIntOrUndefined(item?.inlineSizeBytes),
        sourcePackUrl: typeof item?.sourcePackUrl === 'string' && item.sourcePackUrl ? item.sourcePackUrl : undefined,
        sourcePackFormat: typeof item?.sourcePackFormat === 'string' && item.sourcePackFormat ? item.sourcePackFormat : undefined,
        pageCountHint: toPositiveIntOrUndefined(item?.pageCountHint),
        pageCountHintSource: typeof item?.pageCountHintSource === 'string' && item.pageCountHintSource
          ? item.pageCountHintSource
          : undefined,
        sourceKind: typeof item?.sourceKind === 'string' && item.sourceKind ? item.sourceKind : undefined,
        sourceSizeBytes: toPositiveIntOrUndefined(item?.sourceSizeBytes),
        missingSource: item?.missingSource === true,
      }))
      .filter((item) => !!item.url || !!item.inlineBase64 || item.missingSource);
  }

  if (demoMode) {
    const urls = generateDemoList({
      strategy: demoStrategy || 'repeat',
      count: Math.max(1, Number(demoCount) || 1),
      formats: demoFormats,
    });
    return urls.map((url, index) => ({
      url,
      fileIndex: index,
      ext: normalizeExtension(inferUrlExtension(url)),
    }));
  }

  const urls = generateDocumentList(folder, extension, endNumber);
  return urls.map((url, index) => ({
    url,
    fileIndex: index,
    ext: normalizeExtension(extension || inferUrlExtension(url)),
  }));
}

/**
 * @param {string} text
 * @returns {string}
 */
function safeMessage(text) {
  return String(text || '').trim();
}

/**
 * @param {DocumentLoaderProps} props
 * @returns {React.ReactElement}
 */
const DocumentLoader = ({
  folder,
  extension,
  children,
  endNumber,
  sourceList,
  reloadCacheSeed = '',
  demoMode,
  demoStrategy = 'repeat',
  demoCount,
  demoFormats,
}) => {
  const { t } = useTranslation('common');
  const translateRef = useRef(t);
  const {
    insertPagesAtIndex,
    ensurePageAsset,
    setError,
    setWorkerCount,
    setLoadingRunActive,
    setPlannedPageCount,
    patchPageAtIndex,
    initializeDocumentSession,
    storeSourceBlob,
    readSourceBlob,
    recordLoaderPhaseTiming,
    registerSourceDescriptor,
    addMessage,
    scheduleSourceWarmup,
  } = useContext(ViewerContext);

  const isMountedRef = useRef(true);
  const activeControllersRef = useRef(new Set());
  const promptResolverRef = useRef(null);
  const [pressureSummary, setPressureSummary] = useState(null);

  useEffect(() => {
    translateRef.current = t;
  }, [t]);

  /**
   * @param {*} summary
   * @returns {Promise<boolean>}
   */
  const promptForPressure = useCallback((summary) => new Promise((resolve) => {
    promptResolverRef.current = resolve;
    setPressureSummary(summary);
  }), []);

  /**
   * @param {boolean} accepted
   * @returns {void}
   */
  const resolvePressurePrompt = useCallback((accepted) => {
    const resolver = promptResolverRef.current;
    promptResolverRef.current = null;
    setPressureSummary(null);
    resolver?.(!!accepted);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      const resolver = promptResolverRef.current;
      promptResolverRef.current = null;
      if (resolver) resolver(false);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const config = getDocumentLoadingConfig();
    const entries = resolveEntries(
      sourceList,
      demoMode,
      demoStrategy,
      demoCount,
      demoFormats,
      folder,
      extension,
      endNumber
    );
    const exactPlannedPageCount = resolveExactPlannedPageCount(entries);

    logger.info('DocumentLoader run started', {
      sourceCount: entries.length,
      mode: Array.isArray(sourceList) && sourceList.length > 0 ? 'explicit-list' : (demoMode ? 'demo' : 'pattern'),
    });

    const reloadCacheSessionId = isReloadCacheEnabled(config)
      ? createReloadCacheSessionId(reloadCacheSeed)
      : undefined;

    const abortAllFetches = () => {
      const controllers = Array.from(activeControllersRef.current.values());
      activeControllersRef.current.clear();
      controllers.forEach((controller) => {
        try { controller.abort(); } catch {}
      });
    };

    /**
     * Whether this load run is no longer allowed to mutate React state.
     * Covers both stale re-runs (`cancelled`) and final unmounts (`isMountedRef`).
     *
     * @returns {boolean}
     */
    const shouldStopRun = () => cancelled || !isMountedRef.current;

    /** Whether any file has loaded, also one whose turn in the list has not come yet. */
    let anySourceLoaded = false;

    /**
     * @param {PrefetchResult} result
     * @returns {PrefetchResult}
     */
    const noteLoadedSource = (result) => {
      if (result.ok) anySourceLoaded = true;
      return result;
    };

    /**
     * @param {LoadPressureSummary} summary
     * @returns {Promise<boolean>}
     */
    const maybePrompt = async (summary) => {
      if (shouldStopRun()) return false;
      return promptForPressure({
        ...summary,
        prefetchConcurrency: String(config.fetch.strategy || 'parallel-limited').toLowerCase() === 'sequential'
          ? 1
          : config.fetch.prefetchConcurrency,
      });
    };

    const isSequentialFetch = String(config.fetch.strategy || 'parallel-limited').toLowerCase() === 'sequential';
    const prefetchLimiter = createLimiter(isSequentialFetch ? 1 : config.fetch.prefetchConcurrency);

    /**
     * Fetch and persist one source blob with conservative retry behavior. The goal is not to mask
     * real permanent failures, but to absorb transient proxy/gateway/network hiccups without
     * pushing the deployment with high concurrency.
     *
     * @param {ResolvedEntry} entry
     * @param {number} orderIndex
     * @returns {Promise<PrefetchResult>}
     */
    const prefetchSource = (entry, orderIndex) => prefetchLimiter(async () => {
      if (cancelled || !isMountedRef.current) {
        return {
          ok: false,
          aborted: true,
          fileIndex: entry.fileIndex,
          url: entry.url,
        };
      }

      const maxAttempts = Math.max(1, (Number(config.fetch.prefetchRetryCount) || 0) + 1);
      const retryBaseDelayMs = Math.max(0, Number(config.fetch.prefetchRetryBaseDelayMs) || 0);
      const requestTimeoutMs = Math.max(0, Number(config.fetch.prefetchRequestTimeoutMs) || 0);
      const maxSourceSizeMiB = Math.max(0, Number(config.fetch.maxSourceSizeMiB) || 0);
      const maxSourceBytes = maxSourceSizeMiB > 0
        ? Math.round(maxSourceSizeMiB * 1024 * 1024)
        : 0;
      const sourceIdentity = describeDocumentSourceKey(entry, orderIndex);
      const sourceKey = sourceIdentity.sourceKey;

      if (reloadCacheSessionId && typeof readSourceBlob === 'function') {
        try {
          const cachedBlob = await readSourceBlob(sourceKey);
          if (cachedBlob instanceof Blob && cachedBlob.size > 0) {
            const typeStartedAt = nowMs();
            const resolvedPayload = await resolveFetchedSourcePayload({
              entry,
              blob: cachedBlob,
              responseMimeType: cachedBlob.type,
            });

            await validateFetchedSourceBlob({
              entry,
              blob: cachedBlob,
              detectedType: resolvedPayload.detectedType,
              mimeType: resolvedPayload.mimeType,
              fileExtension: resolvedPayload.fileExtension,
              headBytes: resolvedPayload.headBytes,
            });
            recordLoaderPhaseTiming?.('type', nowMs() - typeStartedAt);

            logger.info('Prefetch source restored from reload cache', {
              sourceKey,
              fileIndex: entry.fileIndex,
              fileExtension: resolvedPayload.fileExtension,
              sizeBytes: Number(cachedBlob.size || 0),
            });

            const pageCountHint = resolveTrustedEntryPageCountHint(entry, resolvedPayload.fileExtension)
              || await resolvePrefetchedPageCountHint({
                sourceKey,
                url: entry.url,
                blob: cachedBlob,
                fileExtension: resolvedPayload.fileExtension,
                recordLoaderPhaseTiming,
              });

            return {
              ok: true,
              sourceKey,
              fileExtension: resolvedPayload.fileExtension,
              mimeType: resolvedPayload.mimeType,
              sizeBytes: Number(cachedBlob.size || 0),
              fileIndex: entry.fileIndex,
              url: entry.url,
              cacheKeyMode: sourceIdentity.mode,
              stats: { mode: 'indexeddb' },
              analysisBlob: cachedBlob,
              pageCountHint,
            };
          }
        } catch (error) {
          logger.warn('Reload cache source could not be reused; fetching source normally', {
            sourceKey,
            fileIndex: entry.fileIndex,
            error: String(error?.message || error),
          });
        }
      }

      const inlineBlob = buildInlineSourceBlob(entry);
      if (inlineBlob instanceof Blob && inlineBlob.size > 0) {
        try {
          const typeStartedAt = nowMs();
          const resolvedPayload = await resolveFetchedSourcePayload({
            entry,
            blob: inlineBlob,
            responseMimeType: entry.inlineMimeType || inlineBlob.type,
          });

          await validateFetchedSourceBlob({
            entry,
            blob: inlineBlob,
            detectedType: resolvedPayload.detectedType,
            mimeType: resolvedPayload.mimeType,
            fileExtension: resolvedPayload.fileExtension,
            headBytes: resolvedPayload.headBytes,
          });
          recordLoaderPhaseTiming?.('type', nowMs() - typeStartedAt);

          const storeStartedAt = nowMs();
          const stored = await storeSourceBlob({
            sourceKey,
            blob: inlineBlob,
            fileExtension: resolvedPayload.fileExtension,
            mimeType: resolvedPayload.mimeType,
            originalUrl: entry.url,
            fileIndex: entry.fileIndex,
          });
          recordLoaderPhaseTiming?.('store', nowMs() - storeStartedAt);

          const pageCountHint = resolveTrustedEntryPageCountHint(entry, resolvedPayload.fileExtension)
            || await resolvePrefetchedPageCountHint({
              sourceKey,
              url: entry.url,
              blob: inlineBlob,
              fileExtension: resolvedPayload.fileExtension,
              recordLoaderPhaseTiming,
            });

          return {
            ok: true,
            sourceKey,
            fileExtension: resolvedPayload.fileExtension,
            mimeType: resolvedPayload.mimeType,
            sizeBytes: Number(inlineBlob.size || 0),
            fileIndex: entry.fileIndex,
            url: entry.url,
            cacheKeyMode: sourceIdentity.mode,
            stats: stored?.stats || null,
            analysisBlob: inlineBlob,
            pageCountHint,
          };
        } catch (error) {
          logger.warn('Inline source bytes could not be used; fetching source URL instead', {
            sourceKey,
            fileIndex: entry.fileIndex,
            error: String(error?.message || error),
          });
        }
      }

      // An empty URL would resolve to the viewer page itself.
      if (!entry.url) {
        return {
          ok: false,
          error: new Error('The file has no URL and no usable inline bytes.'),
          fileIndex: entry.fileIndex,
          url: '',
        };
      }

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        // The wait before a retry holds no controller, so a stop during it is only seen here.
        if (shouldStopRun()) {
          return {
            ok: false,
            aborted: true,
            fileIndex: entry.fileIndex,
            url: entry.url,
          };
        }

        const controller = new AbortController();
        activeControllersRef.current.add(controller);

        try {
          const fetchStartedAt = nowMs();
          let responseMimeType = '';
          const arrayBuffer = await fetchAndArrayBuffer(entry.url, {
            signal: controller.signal,
            timeoutMs: requestTimeoutMs,
            maxBytes: maxSourceBytes,
            requestInit: {
              cache: 'no-store',
              credentials: 'same-origin',
            },
            onResponse: (response) => {
              responseMimeType = response.headers.get('content-type') || '';
            },
          });
          recordLoaderPhaseTiming?.('fetch', nowMs() - fetchStartedAt);
          const blob = new Blob([arrayBuffer], {
            type: String(responseMimeType || mimeForExtension(entry.ext) || 'application/octet-stream'),
          });
          if (!(blob instanceof Blob) || blob.size <= 0) {
            throw new Error(`Fetched source ${redactUrlForLog(entry.url)} is empty or invalid.`);
          }

          const typeStartedAt = nowMs();
          const resolvedPayload = await resolveFetchedSourcePayload({
            entry,
            blob,
            responseMimeType: responseMimeType || blob.type,
          });

          await validateFetchedSourceBlob({
            entry,
            blob,
            detectedType: resolvedPayload.detectedType,
            mimeType: resolvedPayload.mimeType,
            fileExtension: resolvedPayload.fileExtension,
            headBytes: resolvedPayload.headBytes,
          });
          recordLoaderPhaseTiming?.('type', nowMs() - typeStartedAt);

          // A file that arrived as the run was stopped is not stored.
          if (shouldStopRun()) {
            return {
              ok: false,
              aborted: true,
              fileIndex: entry.fileIndex,
              url: entry.url,
            };
          }

          const storeStartedAt = nowMs();
          const stored = await storeSourceBlob({
            sourceKey,
            blob,
            fileExtension: resolvedPayload.fileExtension,
            mimeType: resolvedPayload.mimeType,
            originalUrl: entry.url,
            fileIndex: entry.fileIndex,
          });
          recordLoaderPhaseTiming?.('store', nowMs() - storeStartedAt);

          const pageCountHint = resolveTrustedEntryPageCountHint(entry, resolvedPayload.fileExtension)
            || await resolvePrefetchedPageCountHint({
              sourceKey,
              url: entry.url,
              blob,
              fileExtension: resolvedPayload.fileExtension,
              recordLoaderPhaseTiming,
            });

          return {
            ok: true,
            sourceKey,
            fileExtension: resolvedPayload.fileExtension,
            mimeType: resolvedPayload.mimeType,
            sizeBytes: Number(blob.size || 0),
            fileIndex: entry.fileIndex,
            url: entry.url,
            cacheKeyMode: sourceIdentity.mode,
            stats: stored?.stats || null,
            analysisBlob: blob,
            pageCountHint,
          };
        } catch (error) {
          const normalizedError = error?.code === 'document-fetch-timeout'
            ? createPrefetchTimeoutError(entry.url, requestTimeoutMs)
            : error;

          if ((controller.signal.aborted && error?.code !== 'document-fetch-timeout') || cancelled) {
            return {
              ok: false,
              aborted: true,
              fileIndex: entry.fileIndex,
              url: entry.url,
            };
          }

          const shouldRetry = attempt < maxAttempts && isTransientPrefetchError(normalizedError);
          if (!shouldRetry) {
            logger.error('Prefetch failed', {
              url: redactUrlForLog(entry.url),
              fileIndex: entry.fileIndex,
              attempt,
              maxAttempts,
              requestTimeoutMs,
              details: normalizedError?.details || undefined,
              error: describeErrorForLog(normalizedError, entry.url),
            });
            return {
              ok: false,
              error: normalizedError,
              fileIndex: entry.fileIndex,
              url: entry.url,
            };
          }

          const retryDelayMs = retryBaseDelayMs * attempt;
          logger.warn('Prefetch attempt failed; retrying conservatively', {
            url: redactUrlForLog(entry.url),
            fileIndex: entry.fileIndex,
            attempt,
            maxAttempts,
            requestTimeoutMs,
            retryDelayMs,
            details: normalizedError?.details || undefined,
            error: describeErrorForLog(normalizedError, entry.url),
          });
          if (retryDelayMs > 0) await sleep(retryDelayMs);
        } finally {
          activeControllersRef.current.delete(controller);
        }
      }

      // Defensive only: maxAttempts is at least 1 and the last attempt always returns above, so
      // this runs only if that clamp is ever removed. It keeps callers from receiving undefined.
      return {
        ok: false,
        error: new Error(`Prefetch exhausted retries for ${redactUrlForLog(entry.url)}`),
        fileIndex: entry.fileIndex,
        url: entry.url,
      };
    });

    const createSourcePackPrefetchTasks = (sourcePackUrl) => {
      const deferreds = entries.map(() => {
        /** @type {function(PrefetchResult):void} */
        let resolve = () => {};
        const promise = new Promise((nextResolve) => { resolve = nextResolve; });
        return { promise, resolve, settled: false };
      });

      /** @type {function():void} */
      let resolveLoadedOrEnded = () => {};
      /** Settles when the first file has loaded, or when the source pack has nothing more to give. */
      const loadedOrEnded = new Promise((resolve) => { resolveLoadedOrEnded = () => resolve(undefined); });

      const settle = (index, result) => {
        const target = deferreds[index];
        if (!target || target.settled) return;
        target.settled = true;
        target.resolve(noteLoadedSource(result));
        if (result.ok) resolveLoadedOrEnded();
      };

      /** Positions that are being fetched from their own URL. */
      const urlFallbacks = new Set();

      /**
       * Fetch a file that the source pack did not deliver from its own URL. Not awaited by the
       * callers, so it never occupies a frame-processing slot. A stopped run settles as aborted.
       *
       * @param {number} index
       * @returns {void}
       */
      const settleFromUrl = (index) => {
        const entry = entries[index];
        if (!entry || deferreds[index].settled || urlFallbacks.has(index)) return;
        urlFallbacks.add(index);
        prefetchSource(entry, index).then(
          (result) => settle(index, result),
          (error) => settle(index, {
            ok: false,
            error,
            fileIndex: entry.fileIndex,
            url: entry.url,
          })
        );
      };

      const settleRemainingFromUrls = () => {
        entries.forEach((_entry, index) => settleFromUrl(index));
      };

      const sourcePackProcessConcurrency = Math.max(1, Math.min(8, Number(config.fetch.prefetchConcurrency) || 4));
      const sourcePackProcessLimiter = createLimiter(sourcePackProcessConcurrency);
      const sourcePackProcessingTasks = new Set();

      const processSourcePackFrame = async ({ fileIndex, entry, header, payload }) => {
        if (shouldStopRun()) {
          settle(fileIndex, {
            ok: false,
            aborted: true,
            fileIndex: entry.fileIndex,
            url: entry.url,
          });
          return;
        }

        if (header?.ok === false) {
          logger.warn('Source pack reported a file as failed; fetching the file URL instead', {
            fileIndex: entry.fileIndex,
          });
          settleFromUrl(fileIndex);
          return;
        }

        const blob = new Blob([payload], {
          type: String(header?.contentType || entry.inlineMimeType || mimeForExtension(entry.ext) || 'application/octet-stream'),
        });
        const payloadHeadBytes = payload.subarray(0, Math.min(payload.length, 512));
        const sourceIdentity = describeDocumentSourceKey(entry, fileIndex);
        const sourceKey = sourceIdentity.sourceKey;

        try {
          const typeStartedAt = nowMs();
          const resolvedPayload = await resolveTrustedSourcePackPayload({
            entry,
            blob,
            header,
            headBytes: payloadHeadBytes,
          });

          await validateFetchedSourceBlob({
            entry,
            blob,
            detectedType: resolvedPayload.detectedType,
            mimeType: resolvedPayload.mimeType,
            fileExtension: resolvedPayload.fileExtension,
            headBytes: resolvedPayload.headBytes,
          });
          recordLoaderPhaseTiming?.('type', nowMs() - typeStartedAt);

          const storeStartedAt = nowMs();
          const stored = await storeSourceBlob({
            sourceKey,
            blob,
            fileExtension: resolvedPayload.fileExtension,
            mimeType: resolvedPayload.mimeType,
            originalUrl: entry.url,
            fileIndex: entry.fileIndex,
          });
          recordLoaderPhaseTiming?.('store', nowMs() - storeStartedAt);

          const pageCountHint = resolveTrustedEntryPageCountHint(entry, resolvedPayload.fileExtension)
            || await resolvePrefetchedPageCountHint({
              sourceKey,
              url: entry.url,
              blob,
              fileExtension: resolvedPayload.fileExtension,
              recordLoaderPhaseTiming,
            });

          settle(fileIndex, {
            ok: true,
            sourceKey,
            fileExtension: resolvedPayload.fileExtension,
            mimeType: resolvedPayload.mimeType,
            sizeBytes: Number(blob.size || 0),
            fileIndex: entry.fileIndex,
            url: entry.url,
            cacheKeyMode: sourceIdentity.mode,
            stats: stored?.stats || null,
            analysisBlob: blob,
            pageCountHint,
          });
        } catch (error) {
          logger.warn('Source pack frame could not be used; fetching the file URL instead', {
            fileIndex: entry.fileIndex,
            error: describeErrorForLog(error, entry.url),
          });
          settleFromUrl(fileIndex);
        }
      };

      const queueSourcePackFrame = (frame) => {
        const task = sourcePackProcessLimiter(() => processSourcePackFrame(frame));
        sourcePackProcessingTasks.add(task);
        task.finally(() => {
          sourcePackProcessingTasks.delete(task);
        });
        return task;
      };

      const waitForSourcePackProcessing = async () => {
        while (sourcePackProcessingTasks.size > 0) {
          await Promise.allSettled(Array.from(sourcePackProcessingTasks));
        }
      };

      const runSourcePack = async () => {
        const controller = new AbortController();
        activeControllersRef.current.add(controller);
        const decoder = new TextDecoder();
        const stallLimitMs = Math.max(
          SOURCE_PACK_STALL_LIMIT_MS,
          Number(config.fetch.prefetchRequestTimeoutMs) || 0
        );
        let stalled = false;

        /**
         * Wait for the next sign of life from the stream, but not longer than the stall limit.
         * Only the waiting is timed, so a large pack may take as long as it needs in total.
         *
         * @param {function(): Promise<any>} operation
         * @returns {Promise<any>}
         */
        const withStallLimit = (operation) => new Promise((resolve, reject) => {
          const timerId = setTimeout(() => {
            stalled = true;
            reject(new Error(`Source pack stream sent nothing for ${stallLimitMs} ms.`));
            controller.abort();
          }, stallLimitMs);
          operation().then(resolve, reject).finally(() => clearTimeout(timerId));
        });

        try {
          const response = await withStallLimit(() => fetch(sourcePackUrl, {
            signal: controller.signal,
            cache: 'no-store',
            credentials: 'same-origin',
          }));
          if (!response.ok) throw createPrefetchHttpError(sourcePackUrl, response.status);
          if (!response.body || typeof response.body.getReader !== 'function') {
            throw new Error('Source pack stream is not available in this browser.');
          }

          const streamReader = response.body.getReader();
          const reader = { read: () => withStallLimit(() => streamReader.read()) };
          const state = { chunk: null, offset: 0 };
          const magicBytes = await readExactStreamBytes(reader, state, SOURCE_PACK_MAGIC.length);
          if (!magicBytes || decoder.decode(magicBytes) !== SOURCE_PACK_MAGIC) {
            throw new Error('Source pack stream has an invalid signature.');
          }

          while (!shouldStopRun()) {
            const frameStartedAt = nowMs();
            const headerLengthBytes = await readExactStreamBytes(reader, state, 4);
            if (!headerLengthBytes) break;

            const headerLength = readUint32LittleEndian(headerLengthBytes);
            if (headerLength == null) throw new Error('Source pack stream ended inside a frame header length.');
            if (headerLength === 0) break;
            if (headerLength > SOURCE_PACK_HEADER_LIMIT_BYTES) {
              throw new Error(`Source pack frame header is too large (${headerLength} bytes).`);
            }

            const headerBytes = await readExactStreamBytes(reader, state, headerLength);
            if (!headerBytes) throw new Error('Source pack stream ended inside a frame header.');
            const header = JSON.parse(decoder.decode(headerBytes));
            const payloadBytesRaw = Number(header?.payloadBytes || 0);
            const payloadBytes = Number.isFinite(payloadBytesRaw)
              ? Math.max(0, Math.floor(payloadBytesRaw))
              : 0;
            if (payloadBytes > SOURCE_PACK_MAX_PAYLOAD_BYTES) {
              throw new Error(`Source pack frame payload is too large (${payloadBytes} bytes).`);
            }
            const payload = await readExactStreamBytes(reader, state, payloadBytes);
            if (!payload) throw new Error('Source pack stream ended inside a frame payload.');
            recordLoaderPhaseTiming?.('fetch', nowMs() - frameStartedAt);

            const fileIndex = Math.max(0, Number(header?.fileIndex || 0));
            const entry = entries[fileIndex];
            if (!entry) continue;

            queueSourcePackFrame({ fileIndex, entry, header, payload });
          }

          await waitForSourcePackProcessing();
          settleRemainingFromUrls();
        } catch (error) {
          if ((controller.signal.aborted && !stalled) || shouldStopRun()) {
            entries.forEach((entry, index) => {
              settle(index, {
                ok: false,
                aborted: true,
                fileIndex: entry.fileIndex,
                url: entry.url,
              });
            });
          } else {
            logger.error('Source pack prefetch failed; fetching the remaining files from their URLs', {
              url: redactUrlForLog(sourcePackUrl),
              error: describeErrorForLog(error, sourcePackUrl),
            });
            // Stop the transfer, then let the frames that did arrive finish before the rest is fetched.
            controller.abort();
            await waitForSourcePackProcessing();
            settleRemainingFromUrls();
          }
        } finally {
          activeControllersRef.current.delete(controller);
          resolveLoadedOrEnded();
        }
      };

      void runSourcePack();
      return { tasks: deferreds.map((item) => item.promise), loadedOrEnded };
    };

    const run = async () => {
      setError(null);
      setWorkerCount(0);

      if (!entries.length) {
        setLoadingRunActive(false);
        setPlannedPageCount(0);
        return;
      }

      const cacheIdentityStats = entries.reduce((stats, entry, orderIndex) => {
        const mode = describeDocumentSourceKey(entry, orderIndex).mode;
        if (mode === 'document-version') stats.documentVersion += 1;
        else if (mode === 'document-url-fallback') stats.documentUrlFallback += 1;
        else stats.url += 1;
        return stats;
      }, { documentVersion: 0, documentUrlFallback: 0, url: 0 });

      const sourceWarningThreshold = Math.max(0, Number(config.warning.sourceCountThreshold) || 0);
      if (sourceWarningThreshold > 0 && entries.length >= sourceWarningThreshold) {
        const accepted = await maybePrompt({
          phase: 'preload',
          sourceCount: entries.length,
          discoveredPageCount: 0,
          estimatedPageCount: 0,
          prefetchedBytes: 0,
          tempStoreMode: getInitialTempStoreMode(config),
          tempStoreProtected: config.sourceStore.protection === 'aes-gcm-session',
          recommendStop: shouldRecommendStopping({
            sourceCount: entries.length,
            pageCount: 0,
            config,
          }),
        });

        if (!accepted || shouldStopRun()) {
          const msg = safeMessage(translateRef.current('viewer.loadPressure.stoppedMessage'));
          if (msg) addMessage(msg);
          setLoadingRunActive(false);
          return;
        }
      }

      await initializeDocumentSession({
        expectedSourceCount: entries.length,
        config,
        cacheSessionId: reloadCacheSessionId,
        cacheIdentityStats,
      });

      if (shouldStopRun()) return;

      setLoadingRunActive(true);
      setPlannedPageCount(exactPlannedPageCount);

      let nextPageIndex = 0;
      let processedSourceCount = 0;
      let prefetchedBytes = 0;
      let pageWarningShown = false;
      let successfulPrefetches = 0;
      let initialUnavailableFailures = 0;
      let initialSourceUnavailableCheckActive = true;
      const pageEstimateStats = new Map();
      let activeTempStoreMode = getInitialTempStoreMode(config);
      const tempStoreProtected = config.sourceStore.protection === 'aes-gcm-session';
      const abortOnSourceUnavailableCount = Math.max(0, Number(config.fetch.abortOnSourceUnavailableCount) || 0);
      const sourcePackUrl = getSourcePackUrl(entries);
      const sourcePack = sourcePackUrl
        ? createSourcePackPrefetchTasks(sourcePackUrl)
        : null;
      const prefetchTasks = isSequentialFetch || sourcePack
        ? null
        : entries.map((entry, orderIndex) => prefetchSource(entry, orderIndex).then(noteLoadedSource));
      const documentProgress = new Map();

      for (let i = 0; i < entries.length; i += 1) {
        if (cancelled) break;

        const entry = entries[i];
        const result = sourcePack
          ? await sourcePack.tasks[i]
          : isSequentialFetch
          ? await prefetchSource(entry, i)
          : await prefetchTasks[i];
        if (shouldStopRun() || result.aborted) break;

        if (result.ok) {
          successfulPrefetches += 1;
          initialSourceUnavailableCheckActive = false;
          initialUnavailableFailures = 0;
        } else if (initialSourceUnavailableCheckActive && successfulPrefetches <= 0 && isSourceUnavailableError(result.error)) {
          initialUnavailableFailures += 1;
        } else if (entry.url) {
          // A file without a URL says nothing about whether the host session is still valid.
          initialSourceUnavailableCheckActive = false;
        }

        let pageCount = Math.max(1, Number(result.pageCountHint) || 1);
        let pageCountFailed = false;
        if (result.ok && !result.pageCountHint) {
          try {
            const analysisBlob = result.analysisBlob instanceof Blob ? result.analysisBlob : null;
            const arrayBuffer = analysisBlob
              ? await analysisBlob.arrayBuffer()
              : null;
            if (!arrayBuffer) throw new Error(`Prefetched source is missing analysis bytes for ${result.sourceKey}`);
            const analysisStartedAt = nowMs();
            pageCount = Math.max(1, Number(await getTotalPages(arrayBuffer, result.fileExtension)) || 1);
            recordLoaderPhaseTiming?.('analysis', nowMs() - analysisStartedAt);
          } catch (error) {
            // One ordinary page would look like the whole document, so show a failed page instead.
            pageCountFailed = true;
            logger.error('Failed to determine page count; showing the file as a failed page', {
              sourceKey: result.sourceKey,
              url: redactUrlForLog(result.url),
              error: describeErrorForLog(error, result.url),
            });
          }
          if (shouldStopRun()) break;
        }
        result.analysisBlob = undefined;

        const documentContext = resolveDocumentSourceContext(entry);
        const documentKey = getDocumentProgressKey(entry);
        let documentState = null;
        if (documentKey) {
          documentState = documentProgress.get(documentKey) || {
            startIndex: nextPageIndex,
            pageCount: 0,
          };
          if (!documentProgress.has(documentKey)) documentProgress.set(documentKey, documentState);
        }

        const documentPageStart = documentState ? documentState.pageCount : 0;
        const isLastFileInDocument = !!documentState
          && !!documentContext.documentFileNumber
          && !!documentContext.documentFileCount
          && documentContext.documentFileNumber >= documentContext.documentFileCount;

        if (!result.ok || pageCountFailed) {
          const failedPages = createFailedPlaceholder({
            fileIndex: result.fileIndex,
            startIndex: nextPageIndex,
            documentId: documentContext.documentId,
            documentNumber: documentContext.documentNumber,
            totalDocuments: documentContext.totalDocuments,
            documentPageStart,
            documentPageCount: isLastFileInDocument ? documentPageStart + 1 : undefined,
          });
          insertPagesAtIndex(failedPages, nextPageIndex);

          if (documentState) {
            documentState.pageCount += failedPages.length;
            if (isLastFileInDocument) {
              finalizeDocumentPages(
                patchPageAtIndex,
                documentState.startIndex,
                nextPageIndex + failedPages.length - 1,
                documentState.pageCount
              );
              documentProgress.delete(documentKey);
            }
          }

          nextPageIndex += failedPages.length;
          processedSourceCount += 1;
          setPlannedPageCount(exactPlannedPageCount || nextPageIndex);

          if (
            abortOnSourceUnavailableCount > 0
            && initialSourceUnavailableCheckActive
            && successfulPrefetches <= 0
            && initialUnavailableFailures >= Math.min(abortOnSourceUnavailableCount, entries.length)
          ) {
            // Results are read in list order. A later file may already have loaded, or may still be
            // on its way in the source pack, and then the session is not the problem.
            if (!anySourceLoaded && sourcePack) await sourcePack.loadedOrEnded;
            if (shouldStopRun()) break;
            if (anySourceLoaded) {
              initialSourceUnavailableCheckActive = false;
              continue;
            }

            const sessionError = createSourceUnavailableSessionError({
              failureCount: initialUnavailableFailures,
              sourceCount: entries.length,
            });
            logger.error('Stopping document load because host source tickets appear unavailable', {
              failureCount: initialUnavailableFailures,
              sourceCount: entries.length,
              error: sessionError.message,
            });
            cancelled = true;
            abortAllFetches();
            setError(sessionError.message);
            setLoadingRunActive(false);
            setPlannedPageCount(nextPageIndex);
            return;
          }

          continue;
        }

        prefetchedBytes += Number(result.sizeBytes || 0);
        if (result.stats?.mode) activeTempStoreMode = result.stats.mode;

        processedSourceCount += 1;
        updatePageEstimateStats(pageEstimateStats, result.fileExtension, pageCount);

        registerSourceDescriptor({
          sourceKey: result.sourceKey,
          fileExtension: result.fileExtension,
          fileIndex: result.fileIndex,
          pageCount,
          mimeType: result.mimeType,
          sourceUrl: result.url,
          sizeBytes: result.sizeBytes,
          cacheKeyMode: result.cacheKeyMode,
        });

        const placeholders = createPagePlaceholders({
          fileIndex: result.fileIndex,
          sourceKey: result.sourceKey,
          fileExtension: result.fileExtension,
          pageCount,
          mimeType: result.mimeType,
          sizeBytes: Number(result.sizeBytes || 0),
          startIndex: nextPageIndex,
          documentId: documentContext.documentId,
          documentNumber: documentContext.documentNumber,
          totalDocuments: documentContext.totalDocuments,
          documentPageStart,
          documentPageCount: isLastFileInDocument ? documentPageStart + pageCount : undefined,
        });

        insertPagesAtIndex(placeholders, nextPageIndex);
        if (!shouldDeferSourceWarmup({
          fileExtension: result.fileExtension,
          pageCount,
          sourceCount: entries.length,
        })) {
          scheduleSourceWarmup(nextPageIndex, placeholders.length);
        }

        if (documentState) {
          documentState.pageCount += placeholders.length;
          if (isLastFileInDocument) {
            finalizeDocumentPages(
              patchPageAtIndex,
              documentState.startIndex,
              nextPageIndex + placeholders.length - 1,
              documentState.pageCount
            );
            documentProgress.delete(documentKey);
          }
        }

        nextPageIndex += placeholders.length;
        setPlannedPageCount(exactPlannedPageCount || nextPageIndex);

        if (processedSourceCount === 1 && nextPageIndex > 0) {
          try { void ensurePageAsset(0, 'thumbnail', { priority: 'high' }); } catch {}
          try { void ensurePageAsset(0, 'full', { priority: 'critical' }); } catch {}
        }

        const estimatedTotalPages = processedSourceCount >= config.warning.probePageThresholdSources
          ? estimateTotalPagesConservatively(entries, processedSourceCount, nextPageIndex, pageEstimateStats)
          : nextPageIndex;

        const pageWarningThreshold = Math.max(0, Number(config.warning.pageCountThreshold) || 0);
        const exceedsPageThreshold = pageWarningThreshold > 0
          && !pageWarningShown
          && processedSourceCount < entries.length
          && (
            nextPageIndex >= pageWarningThreshold
            || estimatedTotalPages >= pageWarningThreshold
          );

        if (exceedsPageThreshold) {
          pageWarningShown = true;
          const accepted = await maybePrompt({
            phase: 'analysis',
            sourceCount: entries.length,
            discoveredPageCount: nextPageIndex,
            estimatedPageCount: estimatedTotalPages,
            prefetchedBytes,
            tempStoreMode: activeTempStoreMode,
            tempStoreProtected,
            recommendStop: shouldRecommendStopping({
              sourceCount: entries.length,
              pageCount: estimatedTotalPages,
              config,
            }),
          });

          if (!accepted || shouldStopRun()) {
            // Also stops the queued and retrying fetches, which hold no controller yet.
            cancelled = true;
            abortAllFetches();
            const msg = safeMessage(translateRef.current('viewer.loadPressure.stoppedMessage'));
            if (msg) addMessage(msg);
            setLoadingRunActive(false);
            setPlannedPageCount(nextPageIndex);
            return;
          }
        }
      }

      if (!shouldStopRun()) {
        setLoadingRunActive(false);
        setPlannedPageCount(nextPageIndex);

        if (nextPageIndex > 0) {
          try { void ensurePageAsset(0, 'thumbnail', { priority: 'high' }); } catch {}
          try { void ensurePageAsset(0, 'full', { priority: 'critical' }); } catch {}
        }
      }
    };

    run().catch((error) => {
      if (!shouldStopRun()) {
        logger.error('DocumentLoader run failed', { error: String(error?.message || error) });
        setError(String(error?.message || error));
        setLoadingRunActive(false);
      }
    });

    return () => {
      cancelled = true;
      abortAllFetches();
      const resolver = promptResolverRef.current;
      promptResolverRef.current = null;
      if (resolver) resolver(false);
      setPressureSummary(null);
      setLoadingRunActive(false);
      setWorkerCount(0);
    };
  }, [
    addMessage,
    demoCount,
    demoFormats,
    demoMode,
    demoStrategy,
    endNumber,
    ensurePageAsset,
    extension,
    folder,
    initializeDocumentSession,
    insertPagesAtIndex,
    patchPageAtIndex,
    promptForPressure,
    readSourceBlob,
    recordLoaderPhaseTiming,
    registerSourceDescriptor,
    scheduleSourceWarmup,
    setError,
    setLoadingRunActive,
    setPlannedPageCount,
    setWorkerCount,
    sourceList,
    reloadCacheSeed,
    storeSourceBlob,
  ]);

  return React.createElement(
    React.Fragment,
    null,
    children,
    React.createElement(LoadPressureDialog, {
      open: !!pressureSummary,
      summary: pressureSummary,
      onStop: () => resolvePressurePrompt(false),
      onContinue: () => resolvePressurePrompt(true),
    })
  );
};

export default DocumentLoader;
