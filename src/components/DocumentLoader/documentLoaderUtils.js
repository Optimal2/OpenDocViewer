// File: src/components/DocumentLoader/documentLoaderUtils.js
/**
 * File: src/components/DocumentLoader/documentLoaderUtils.js
 *
 * OpenDocViewer — Loader Utilities
 *
 * PURPOSE
 *   Helper utilities used by the DocumentLoader pipeline:
 *     • Build document URL lists (pattern mode and demo mode)
 *     • Fetch as ArrayBuffer (with optional AbortSignal)
 *     • Page counting (PDF / TIFF)
 *     • Lightweight TIFF metadata extraction
 *     • Thumbnail generation for images
 */

import logger from '../../logging/systemLogger.js';
import { decode as decodeUTIF } from 'utif2';

// Use the same pdf.js API and worker that are bundled with the app (legacy build + ESM worker).
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { withPdfJsDocumentOptions } from '../../utils/pdfjsDocumentOptions.js';
import { ensurePdfWorkerScript } from '../../utils/pdfjsWorkerScript.js';

// Ensure API ↔ worker versions match (dev == build behavior)
try {
  if (pdfjsLib?.GlobalWorkerOptions) {
    // Set once; pdf.js will spawn the worker using this URL.
    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    }
  }
} catch {
  // Non-fatal in SSR or odd environments
}

/** Tiny transparent PNG as a safe fallback when thumbnails cannot be produced. */
const TRANSPARENT_1x1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAn8B9Wt3m1QAAAAASUVORK5CYII=';

/**
 * Generate a list of document URLs using a simple pattern: 001..NNN + extension.
 *
 * EXAMPLE
 *   generateDocumentList('assets/jpg', 'jpg', 3)
 *   // → ['assets/jpg/001.jpg','assets/jpg/002.jpg','assets/jpg/003.jpg']
 *
 * @param {string} folder          Base folder/path for assets (relative so <base href> is honored).
 * @param {string} extension       File extension (e.g., "jpg", "png", "tiff").
 * @param {number} [endNumber=300] Inclusive upper bound (1..N).
 * @returns {Array.<string>}       Ordered list of relative URLs.
 */
export const generateDocumentList = (folder, extension, endNumber = 300) => {
  const documents = [];
  for (let i = 1; i <= endNumber; i++) {
    const fileName = String(i).padStart(3, '0') + `.${extension}`;
    const filePath = `${folder}/${fileName}`; // relative path so virtual app roots work
    documents.push(filePath);
  }
  logger.debug('Generated document list', {
    count: documents.length,
    sampleStart: documents[0],
    sampleEnd: documents[documents.length - 1],
  });
  return documents;
};

/**
 * Generate a list of demo document URLs by repeating or mixing sample files.
 *
 * STRATEGIES
 *   - repeat: Use one format (jpg/png/tif/pdf) and repeat the same file N times.
 *   - mix:    Cycle through formats in order for N entries.
 *
 * @param {Object} opts
 * @param {('repeat'|'mix')} opts.strategy   Demo strategy.
 * @param {number} opts.count                Number of entries to produce.
 * @param {Array.<string>} [opts.formats]    File formats to use (default: ['jpg','png','tif','pdf']).
 * @returns {Array.<string>}                 Ordered list of demo URLs.
 */
export const generateDemoList = ({ strategy, count, formats = ['jpg','png','tif','pdf'] }) => {
  const docs = [];
  if (!count || count <= 0) return docs;

  if (strategy === 'repeat') {
    const fmt = (formats && formats.length > 0 ? formats[0] : 'jpg').toLowerCase();
    for (let i = 0; i < count; i++) {
      docs.push(`/sample.${fmt}`);
    }
  } else if (strategy === 'mix') {
    for (let i = 0; i < count; i++) {
      const fmt = formats[i % formats.length].toLowerCase();
      docs.push(`/sample.${fmt}`);
    }
  }

  logger.debug('Generated demo list', {
    strategy,
    count: docs.length,
    sampleStart: docs[0],
    sampleEnd: docs[docs.length - 1],
  });
  return docs;
};

/**
 * Options for fetchAndArrayBuffer.
 * @typedef {Object} FetchOptions
 * @property {AbortSignal} [signal]
 * @property {number} [timeoutMs]
 * @property {number} [maxBytes]
 * @property {RequestInit} [requestInit]
 * @property {function(Response): void} [onResponse]
 */

function formatFetchBytes(bytes) {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < 1024) return `${value} B`;
  const units = ['KiB', 'MiB', 'GiB', 'TiB'];
  let size = value;
  let unit = 'B';
  for (const nextUnit of units) {
    size /= 1024;
    unit = nextUnit;
    if (size < 1024) break;
  }
  return `${size.toFixed(size >= 100 ? 0 : size >= 10 ? 1 : 2)} ${unit}`;
}

function createFetchTimeoutError(url, timeoutMs) {
  const error = new Error(`Document fetch timed out for ${url} after ${timeoutMs} ms.`);
  error.name = 'TimeoutError';
  error.code = 'document-fetch-timeout';
  error.timeoutMs = Number(timeoutMs) || 0;
  return error;
}

function createFetchTooLargeError(url, sizeBytes, maxBytes) {
  const error = new Error(
    `Document source at ${url} is ${formatFetchBytes(sizeBytes)}, which exceeds the configured limit of ${formatFetchBytes(maxBytes)}.`
  );
  error.name = 'DocumentFetchTooLargeError';
  error.code = 'document-fetch-too-large';
  error.sizeBytes = Math.max(0, Number(sizeBytes) || 0);
  error.maxBytes = Math.max(0, Number(maxBytes) || 0);
  return error;
}

function createFetchHttpError(url, status) {
  const error = new Error('Failed to fetch document at ' + url + ' (status ' + status + ')');
  error.status = Number(status) || 0;
  error.isHttpError = true;
  return error;
}

function parseContentLength(response) {
  const raw = response?.headers?.get?.('content-length');
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

/**
 * Short form of a URL for a log record: without query string and fragment.
 *
 * @param {string} url
 * @returns {string}
 */
function urlForLog(url) {
  return String(url || '').split(/[?#]/, 1)[0];
}

/**
 * Fetch a resource and return its ArrayBuffer.
 *
 * @param {string} url                 Resource URL.
 * @param {FetchOptions} [opts]        Optional fetch options (AbortSignal supported).
 * @returns {Promise.<ArrayBuffer>}
 * @throws {Error} On non-2xx responses.
 */
export const fetchAndArrayBuffer = async (url, opts = {}) => {
  logger.debug('Fetching array buffer', { url: urlForLog(url) });
  const timeoutMs = Math.max(0, Number(opts.timeoutMs) || 0);
  const maxBytes = Math.max(0, Number(opts.maxBytes) || 0);
  const controller = new AbortController();
  const upstreamSignal = opts.signal;
  let timeoutId = 0;
  let didTimeout = false;

  const abortFromUpstream = () => {
    try {
      controller.abort(upstreamSignal?.reason);
    } catch {
      controller.abort();
    }
  };

  if (upstreamSignal) {
    if (upstreamSignal.aborted) abortFromUpstream();
    else upstreamSignal.addEventListener('abort', abortFromUpstream, { once: true });
  }

  try {
    if (timeoutMs > 0) {
      timeoutId = globalThis.setTimeout(() => {
        didTimeout = true;
        try {
          controller.abort(createFetchTimeoutError(url, timeoutMs));
        } catch {
          controller.abort();
        }
      }, timeoutMs);
    }

    const res = await fetch(url, {
      ...(opts.requestInit || {}),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw createFetchHttpError(url, res.status);
    }

    opts.onResponse?.(res);

    const contentLength = parseContentLength(res);
    if (maxBytes > 0 && contentLength > maxBytes) {
      throw createFetchTooLargeError(url, contentLength, maxBytes);
    }

    if (!res.body || typeof res.body.getReader !== 'function') {
      const fallbackBuffer = await res.arrayBuffer();
      if (maxBytes > 0 && fallbackBuffer.byteLength > maxBytes) {
        throw createFetchTooLargeError(url, fallbackBuffer.byteLength, maxBytes);
      }
      return fallbackBuffer;
    }

    const reader = res.body.getReader();
    const chunks = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!(value instanceof Uint8Array) || value.byteLength <= 0) continue;
      totalBytes += value.byteLength;
      if (maxBytes > 0 && totalBytes > maxBytes) {
        try { await reader.cancel(); } catch {}
        throw createFetchTooLargeError(url, totalBytes, maxBytes);
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return bytes.buffer;
  } catch (error) {
    // The body of a refused response may still be arriving; this ends the transfer.
    controller.abort();
    if (didTimeout || error?.code === 'document-fetch-timeout') {
      throw createFetchTimeoutError(url, timeoutMs);
    }
    throw error;
  } finally {
    if (timeoutId) globalThis.clearTimeout(timeoutId);
    if (upstreamSignal && !upstreamSignal.aborted) {
      upstreamSignal.removeEventListener('abort', abortFromUpstream);
    }
  }
};

/**
 * Determine total pages for a given document by inspecting its buffer and type.
 *
 * SUPPORTED
 *   - PDF  → via pdf.js
 *   - TIFF → via utif2 (counts IFDs)
 *   - All others → 1
 *
 * @param {ArrayBuffer} arrayBuffer  Document bytes.
 * @param {string} fileExtension     File extension (case-insensitive).
 * @returns {Promise.<number>}       Total pages detected.
 */
export const getTotalPages = async (arrayBuffer, fileExtension) => {
  const fileExtLower = String(fileExtension || '').toLowerCase();

  if (fileExtLower === 'pdf') {
    await ensurePdfWorkerScript();
    const arrayBufferCopy = arrayBuffer.slice(0); // pdf.js will consume the bytes
    const loadingTask = pdfjsLib.getDocument(withPdfJsDocumentOptions({ data: arrayBufferCopy }));
    let pdf = null;
    try {
      // Inside the try: a PDF that cannot be opened has started a pdf.js worker all the same.
      pdf = await loadingTask.promise;
      logger.debug('PDF document loaded', { numPages: pdf.numPages });
      return pdf.numPages;
    } finally {
      try { await pdf?.destroy?.(); } catch {}
      try { await loadingTask?.destroy?.(); } catch {}
    }
  }

  if (fileExtLower === 'tiff' || fileExtLower === 'tif') {
    const ifds = decodeUTIF(arrayBuffer);
    const pages = Array.isArray(ifds) ? ifds.length : 1;
    logger.debug('TIFF document loaded', { numPages: pages });
    return pages;
  }

  return 1;
};

/**
 * Extract light-weight metadata from a TIFF buffer (best-effort).
 *
 * @param {ArrayBuffer} arrayBuffer
 * @returns {(Array.<Object>|'unknown')} List of per-page metadata objects, or 'unknown' if parsing fails.
 */
export const getTiffMetadata = (arrayBuffer) => {
  try {
    const ifds = decodeUTIF(arrayBuffer);
    const metadata = (Array.isArray(ifds) ? ifds : []).map((ifd) => {
      const compressionType = ifd['t259'] ? ifd['t259'][0] : 1;
      return {
        compressionType,
        photometricInterpretation: ifd['t262'] ? ifd['t262'][0] : 'unknown',
        bitsPerSample: ifd['t258'] ? ifd['t258'] : 'unknown',
        samplesPerPixel: ifd['t277'] ? ifd['t277'][0] : 'unknown',
        planarConfiguration: ifd['t284'] ? ifd['t284'][0] : 'unknown',
        extraSamples: ifd['t338'] ? ifd['t338'] : 'none',
      };
    });
    return metadata;
  } catch (error) {
    logger.error('Error getting TIFF metadata using UTIF2', { error: String(error?.message || error) });
    return 'unknown';
  }
};

/**
 * Create a small thumbnail data URL for a given image URL.
 * Falls back to a transparent 1×1 data URI if the image cannot be loaded.
 *
 * @param {string} imageUrl
 * @param {number} maxWidth
 * @param {number} maxHeight
 * @returns {Promise.<string>} Data URL (PNG) for the thumbnail (or a transparent fallback).
 */
export const generateThumbnail = (imageUrl, maxWidth, maxHeight) => {
  logger.debug('Generating thumbnail', { imageUrl: urlForLog(imageUrl) });

  return new Promise((resolve) => {
    const img = new Image();
    try { img.decoding = 'async'; } catch {}

    const resolveFallback = () => {
      logger.debug('Thumbnail generation fallback used', { imageUrl: urlForLog(imageUrl) });
      resolve(TRANSPARENT_1x1);
    };

    img.onerror = resolveFallback;
    img.onload = () => {
      try {
        if (!img.width || !img.height) return resolveFallback();

        const aspect = img.width / img.height;
        let width;
        let height;

        if (img.width >= img.height) {
          height = Math.min(maxHeight, Math.floor(maxWidth / aspect));
          width = Math.floor(height * aspect);
        } else {
          width = Math.min(maxWidth, Math.floor(maxHeight * aspect));
          height = Math.floor(width / aspect);
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);

        const ctx = canvas.getContext('2d');
        if (!ctx) return resolveFallback();

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        try {
          const dataUrl = canvas.toDataURL();
          resolve(dataUrl || TRANSPARENT_1x1);
        } catch {
          resolveFallback();
        }
      } catch {
        resolveFallback();
      }
    };

    img.src = imageUrl;
  });
};
