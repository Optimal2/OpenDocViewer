// File: src/workers/pdfPageWorker.js
/**
 * OpenDocViewer - PDF page image worker.
 *
 * This worker is intentionally separate from the raster/TIFF worker so ordinary image rendering
 * does not load pdf.js. It renders one PDF page into an image blob for the modern page-asset
 * pipeline and reports a main-thread fallback when worker-side PDF rendering is not supported.
 */

import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { withPdfJsDocumentOptions } from '../utils/pdfjsDocumentOptions.js';
import { applyPdfScaleOverride, resolvePdfViewportResolution } from '../utils/pdfResolution.js';

const workerScope = self;
const MIN_THUMBNAIL_DIMENSION = 24;
const DEFAULT_THUMBNAIL_WIDTH = 220;
const DEFAULT_THUMBNAIL_HEIGHT = 310;
const PDFJS_PAGE_WORKER_VERBOSITY = pdfjsLib?.VerbosityLevel?.ERRORS ?? 0;

/**
 * @typedef {Object} PdfCacheEntry
 * @property {*} loadingTask
 * @property {Promise<*>} promise
 * @property {number} activeCount
 * @property {boolean} evicted
 * @property {(Promise<void>|null)} disposePromise
 * @property {?Function} resolveDisposeWhenIdle
 */

/** @type {Map<string, PdfCacheEntry>} */
const pdfCache = new Map();

try {
  if (pdfjsLib?.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }
} catch {}

function createFallbackMainThreadError(message, code = 'pdf-worker-fallback', phase = 'unknown') {
  const error = new Error(message);
  error.fallbackMainThread = true;
  error.code = code;
  error.phase = phase;
  return error;
}

function getWorkerEnvironmentDiagnostics() {
  let offscreenCanvasContext2d = false;
  let offscreenCanvasConvertToBlob = false;
  let workerSrcConfigured = false;
  try {
    if (typeof OffscreenCanvas === 'function') {
      const canvas = new OffscreenCanvas(1, 1);
      offscreenCanvasContext2d = !!canvas.getContext?.('2d');
      offscreenCanvasConvertToBlob = typeof canvas.convertToBlob === 'function';
    }
  } catch {}
  try {
    workerSrcConfigured = !!pdfjsLib?.GlobalWorkerOptions?.workerSrc;
  } catch {}

  return {
    hasBlob: typeof Blob === 'function',
    hasWorker: typeof Worker === 'function',
    hasOffscreenCanvas: typeof OffscreenCanvas === 'function',
    offscreenCanvasContext2d,
    offscreenCanvasConvertToBlob,
    hasDOMMatrix: typeof DOMMatrix === 'function',
    hasImageData: typeof ImageData === 'function',
    hasPath2D: typeof Path2D === 'function',
    workerSrcConfigured,
    pdfjsVersion: String(pdfjsLib?.version || ''),
    userAgent: String(workerScope.navigator?.userAgent || ''),
  };
}

function serializeError(error, fallbackPhase = 'unknown') {
  return {
    name: String(error?.name || 'Error'),
    message: String(error?.message || error || 'Unknown PDF worker error'),
    code: String(error?.code || ''),
    phase: String(error?.phase || fallbackPhase || 'unknown'),
    stack: String(error?.stack || ''),
    fallbackMainThread: !!error?.fallbackMainThread,
    environment: getWorkerEnvironmentDiagnostics(),
  };
}

function fitScale(width, height, maxWidth, maxHeight) {
  const safeWidth = Math.max(1, Number(width) || 1);
  const safeHeight = Math.max(1, Number(height) || 1);
  const safeMaxWidth = Math.max(1, Number(maxWidth) || safeWidth);
  const safeMaxHeight = Math.max(1, Number(maxHeight) || safeHeight);
  return Math.min(safeMaxWidth / safeWidth, safeMaxHeight / safeHeight);
}

function normalizeThumbnailBound(value, fallback) {
  const numericValue = Number(value);
  const resolvedValue = Number.isFinite(numericValue) && numericValue > 0 ? numericValue : fallback;
  return Math.max(MIN_THUMBNAIL_DIMENSION, resolvedValue);
}

function normalizeBatchConcurrency(value) {
  return Math.max(1, Math.min(8, Math.floor(Number(value) || 1)));
}

async function runLimited(items, concurrency, runItem) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return [];
  const laneCount = Math.max(1, Math.min(list.length, normalizeBatchConcurrency(concurrency)));
  const results = new Array(list.length);
  let nextIndex = 0;

  const runLane = async () => {
    while (nextIndex < list.length) {
      const itemIndex = nextIndex;
      nextIndex += 1;
      results[itemIndex] = await runItem(list[itemIndex], itemIndex);
    }
  };

  await Promise.all(Array.from({ length: laneCount }, () => runLane()));
  return results;
}

function requestPdfEntryDisposal(entry) {
  if (!entry) return Promise.resolve();
  entry.evicted = true;
  if (!entry.disposePromise) {
    entry.disposePromise = (async () => {
      if (entry.activeCount > 0) {
        await new Promise((resolve) => {
          entry.resolveDisposeWhenIdle = resolve;
        });
      }
      try {
        const doc = await entry.promise;
        await doc?.destroy?.();
      } catch {}
      try { await entry.loadingTask?.destroy?.(); } catch {}
    })();
  }
  return entry.disposePromise;
}

function releasePdfEntry(entry) {
  if (!entry) return;
  entry.activeCount = Math.max(0, Number(entry.activeCount || 0) - 1);
  if (entry.evicted && entry.activeCount <= 0) {
    if (entry.resolveDisposeWhenIdle) {
      const resolve = entry.resolveDisposeWhenIdle;
      entry.resolveDisposeWhenIdle = null;
      resolve();
    } else {
      void requestPdfEntryDisposal(entry);
    }
  }
}

function setLru(map, key, value, limit) {
  map.delete(key);
  map.set(key, value);
  while (map.size > Math.max(1, Number(limit) || 1)) {
    const oldestKey = map.keys().next().value;
    const oldest = map.get(oldestKey);
    map.delete(oldestKey);
    // Disposal is lease-aware and may wait for an active render; do not block cache mutation here.
    void requestPdfEntryDisposal(oldest);
  }
}

function touchLru(map, key, limit) {
  if (!map.has(key)) return;
  const value = map.get(key);
  setLru(map, key, value, limit);
}

function createLocalCanvas(width, height) {
  try {
    if (typeof OffscreenCanvas !== 'function') return null;
    return new OffscreenCanvas(width, height);
  } catch {
    return null;
  }
}

async function canvasToBlob(canvas) {
  if (!canvas || typeof canvas.convertToBlob !== 'function') {
    throw createFallbackMainThreadError(
      'OffscreenCanvas.convertToBlob is unavailable for PDF worker rendering',
      'offscreen-canvas-convert-to-blob-unavailable',
      'canvas-to-blob'
    );
  }
  return canvas.convertToBlob({ type: 'image/png' });
}

async function getPdfDocumentEntry(sourceBlob, sourceKey, maxOpenPdfDocuments) {
  const key = String(sourceKey || '').trim();
  if (!key) {
    throw createFallbackMainThreadError(
      'PDF worker payload is missing a sourceKey',
      'missing-source-key',
      'load-document'
    );
  }

  if (!pdfCache.has(key)) {
    const entry = {
      loadingTask: null,
      promise: null,
      activeCount: 0,
      evicted: false,
      disposePromise: null,
      resolveDisposeWhenIdle: null,
    };

    entry.promise = sourceBlob.arrayBuffer().then((buffer) => {
      // Blob.arrayBuffer() gives this worker a fresh buffer. pdf.js may transfer it internally,
      // so keep the payload worker-owned and do not share caller-owned ArrayBuffer references.
      const data = new Uint8Array(buffer);
      const loadingTask = pdfjsLib.getDocument(withPdfJsDocumentOptions({
        data,
        // pdf.js runs inside ODV's own page-image worker here. If pdf.js cannot start a nested
        // worker it uses its in-thread loopback path, which is expected in this environment.
        verbosity: PDFJS_PAGE_WORKER_VERBOSITY,
        // A dedicated worker rendering into OffscreenCanvas cannot rely on the browser FontFace
        // path in the same way the main thread can. Let pdf.js draw embedded glyphs directly so
        // text keeps its real shape instead of degrading to missing-font boxes.
        disableFontFace: true,
        useSystemFonts: false,
      }));
      // Store before waiting for loadingTask.promise so eviction can cancel an in-flight load.
      entry.loadingTask = loadingTask;
      return loadingTask.promise;
    }).catch((error) => {
      if (pdfCache.get(key) === entry) pdfCache.delete(key);
      // Out of reach for the cache from here on; pdf.js keeps what it holds until it is destroyed.
      Promise.resolve(entry.loadingTask?.destroy?.()).catch(() => {});
      throw error;
    });

    setLru(pdfCache, key, entry, maxOpenPdfDocuments);
  }

  touchLru(pdfCache, key, maxOpenPdfDocuments);
  return pdfCache.get(key);
}

async function acquirePdfDocument(sourceBlob, sourceKey, maxOpenPdfDocuments) {
  const entry = await getPdfDocumentEntry(sourceBlob, sourceKey, maxOpenPdfDocuments);
  entry.activeCount += 1;
  try {
    const pdf = await entry.promise;
    let released = false;
    return {
      pdf,
      release() {
        if (released) return;
        released = true;
        releasePdfEntry(entry);
      },
    };
  } catch (error) {
    releasePdfEntry(entry);
    throw error;
  }
}

async function renderPdfPageAsset(payload) {
  if (!(payload?.sourceBlob instanceof Blob)) {
    throw createFallbackMainThreadError(
      'PDF worker payload is missing sourceBlob',
      'missing-source-blob',
      'validate-payload'
    );
  }
  const variant = String(payload?.variant || 'full').toLowerCase() === 'thumbnail' ? 'thumbnail' : 'full';
  const maxOpenPdfDocuments = Math.max(1, Number(payload?.maxOpenPdfDocuments) || 1);
  const pdfLease = await acquirePdfDocument(payload.sourceBlob, payload.sourceKey, maxOpenPdfDocuments);
  const pdf = pdfLease.pdf;
  const pageNumber = Math.max(1, Math.floor(Number(payload?.pageIndex) || 0) + 1);
  let page = null;

  try {
    page = await pdf.getPage(pageNumber);
    const baseViewport = page.getViewport({ scale: 1 });
    const pdfResolution = variant === 'thumbnail' ? null
      : resolvePdfViewportResolution(baseViewport, payload.pdfResolutionInput || {
          config: { pdfResolution: applyPdfScaleOverride({ fullPageScale: payload.fullPageScale, pdfResolution: { mode: 'fixed' } }, payload.fullPageScale) },
        });
    const targetScale = variant === 'thumbnail'
      ? fitScale(
          baseViewport.width,
          baseViewport.height,
          normalizeThumbnailBound(payload?.thumbnailMaxWidth, DEFAULT_THUMBNAIL_WIDTH),
          normalizeThumbnailBound(payload?.thumbnailMaxHeight, DEFAULT_THUMBNAIL_HEIGHT)
        )
      : pdfResolution.scale;
    const viewport = page.getViewport({ scale: targetScale });
    const width = Math.max(1, Math.ceil(viewport.width));
    const height = Math.max(1, Math.ceil(viewport.height));
    const canvas = createLocalCanvas(width, height);
    if (!canvas) {
      throw createFallbackMainThreadError(
        'OffscreenCanvas is unavailable for PDF worker rendering',
        'offscreen-canvas-unavailable',
        'create-canvas'
      );
    }
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw createFallbackMainThreadError(
        'Failed to acquire OffscreenCanvas context for PDF worker rendering',
        'offscreen-canvas-context-unavailable',
        'create-canvas-context'
      );
    }

    await page.render({ canvasContext: ctx, viewport }).promise;
    const blob = await canvasToBlob(canvas);
    return {
      blob,
      pdfResolution,
      width,
      height,
      mimeType: blob.type || 'image/png',
    };
  } finally {
    try { page?.cleanup?.(); } catch {}
    pdfLease.release();
  }
}

function createPayloadSummary(payload) {
  return {
    variant: String(payload?.variant || ''),
    pageIndex: Math.max(0, Number(payload?.pageIndex) || 0),
    sourceKeyPresent: !!payload?.sourceKey,
    sourceBlobSize: Math.max(0, Number(payload?.sourceBlob?.size) || 0),
  };
}

async function renderPdfPageAssetBatch(payload, postItemResult) {
  const items = Array.isArray(payload?.items) ? payload.items : [];
  const concurrency = normalizeBatchConcurrency(payload?.concurrency);
  let successCount = 0;
  let errorCount = 0;

  await runLimited(items, concurrency, async (item, itemIndex) => {
    const taskStartedAt = performance.now();
    const itemId = Number.isFinite(Number(item?.itemId)) ? Number(item.itemId) : itemIndex;
    const itemPayload = item?.payload || item || {};

    try {
      const rendered = await renderPdfPageAsset(itemPayload);
      const result = {
        itemId,
        itemIndex,
        ok: true,
        blob: rendered.blob,
        width: rendered.width,
        height: rendered.height,
        mimeType: rendered.mimeType,
        pdfResolution: rendered.pdfResolution,
        durationMs: Math.max(0, Math.round(performance.now() - taskStartedAt)),
      };
      successCount += 1;
      postItemResult(result);
      return result;
    } catch (error) {
      const result = {
        itemId,
        itemIndex,
        ok: false,
        error: String(error?.message || error),
        errorDetails: serializeError(error, 'render'),
        payloadSummary: createPayloadSummary(itemPayload),
        fallbackMainThread: !!error?.fallbackMainThread,
        durationMs: Math.max(0, Math.round(performance.now() - taskStartedAt)),
      };
      errorCount += 1;
      postItemResult(result);
      return result;
    }
  });

  return {
    itemCount: items.length,
    successCount,
    errorCount,
    concurrency,
  };
}

workerScope.onmessage = async (event) => {
  const data = event?.data || {};
  if (data?.type !== 'renderPdfPageAsset' && data?.type !== 'renderPdfPageAssetBatch') return;
  const taskId = Number(data?.taskId || 0);

  try {
    if (data?.type === 'renderPdfPageAssetBatch') {
      const summary = await renderPdfPageAssetBatch(data?.payload || {}, (result) => {
        workerScope.postMessage({
          type: 'renderPdfPageAssetBatchItem',
          taskId,
          ...result,
        });
      });
      workerScope.postMessage({
        type: 'renderPdfPageAssetBatchResult',
        taskId,
        ok: true,
        ...summary,
      });
      return;
    }

    const rendered = await renderPdfPageAsset(data?.payload || {});
    workerScope.postMessage({
      type: 'renderPdfPageAssetResult',
      taskId,
      ok: true,
      blob: rendered.blob,
      width: rendered.width,
      height: rendered.height,
      mimeType: rendered.mimeType,
      pdfResolution: rendered.pdfResolution,
    });
  } catch (error) {
    workerScope.postMessage({
      type: 'renderPdfPageAssetResult',
      taskId,
      ok: false,
      error: String(error?.message || error),
      errorDetails: serializeError(error, 'render'),
      payloadSummary: createPayloadSummary(data?.payload || {}),
      fallbackMainThread: true,
    });
  }
};
