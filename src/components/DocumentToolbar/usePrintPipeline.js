// File: src/components/DocumentToolbar/usePrintPipeline.js
/**
 * File: src/components/DocumentToolbar/usePrintPipeline.js
 *
 * The ONE print pipeline of the viewer: print dialog target, print options, user print log, the
 * direct-versus-generated-PDF decision, the PDF caches and the PDF progress state.
 *
 * DocumentViewer.jsx owns the single instance, so it stays mounted while a compare view (overlay or
 * curtain) replaces the toolbar. The toolbar, the overlay view and the curtain view all open the
 * same dialog (rendered by PrintPipelineDialogs.jsx) and submit through the same path:
 *
 * - The toolbar opens the dialog without a target: the existing page/range/selection/side-by-side
 *   prints.
 * - A compare view opens it with a target `{ view, primaryRenderRef, compareRenderRef, getView }`;
 *   the dialog then offers only the composed page, and on submit the view's CURRENT state is read
 *   through `getView()` and printed as ONE page (printCore.js / printPdf.js). The user log row has
 *   the same shape as the side-by-side compare print, with pageCount 1.
 *
 * @module usePrintPipeline
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import userLog from '../../logging/userLogger.js';
import logger from '../../logging/systemLogger.js';
import { handlePrint, handlePrintAll, handlePrintCurrentComparison, handlePrintCompareOverlay, handlePrintCompareCurtain, handlePrintRange, handlePrintSequence, handlePdfOutput, handlePdfCurrent, handlePdfCurrentComparison, handlePdfCompareOverlay, handlePdfCompareCurtain, downloadPdfBlob, printPdfBlob } from '../../utils/printUtils.js';
import usePdfPrebuildAllPages from './usePdfPrebuildAllPages.js';
import { pageEditsDependOnZoom } from '../../utils/pageEdits.js';
import { getPrintFormatConfig, getRuntimeConfig, isCompareOverlayEnabled, isCompareCurtainEnabled, isCompareOverlayPrintEnabled, isCompareCurtainPrintEnabled } from '../../utils/runtimeConfig.js';
import {
  canReuseGeneratedPdfPrint,
  getPdfPrintCacheKey,
  getPdfPrintCacheKeyOptions,
} from '../../utils/pdfPrintCacheKey.js';
import { getPrintedDateTimeText } from '../../utils/printDateTime.js';

export const EMPTY_PDF_PROGRESS = Object.freeze({ open: false, action: '', phase: '', current: 0, progressValue: 0, page: 0, total: 0, error: '', minimized: false });

/** @type {ReadonlyArray<number>} */
const PDF_CACHE_MAX_BYTES = 64 * 1024 * 1024;
const NO_PAGES = Object.freeze([]);

/**
 * Compare views that print as one composed page, with their print helpers.
 * @type {Readonly<Record<string, { print: Function, pdf: Function }>>}
 */
const COMPOSED_VIEW_PRINTERS = Object.freeze({
  overlay: { print: handlePrintCompareOverlay, pdf: handlePdfCompareOverlay },
  curtain: { print: handlePrintCompareCurtain, pdf: handlePdfCompareCurtain },
});

/** Read capability at use time, including delayed submits from a stale dialog. */
function canPrintComposedView(view) {
  return view === 'overlay' ? isCompareOverlayEnabled() && isCompareOverlayPrintEnabled()
    : view === 'curtain' && isCompareCurtainEnabled() && isCompareCurtainPrintEnabled();
}

/**
 * @param {*} error
 * @returns {boolean}
 */
function isPdfAbortError(error) {
  return String(error?.name || '') === 'AbortError';
}

/**
 * The text a failed PDF shows. A PDF library that could not be fetched has its own: the usual
 * causes are an upgraded viewer whose old files are gone, and a server that does not answer.
 * @param {*} error
 * @param {function(string, Object=): string} t
 * @returns {string}
 */
function getPdfErrorText(error, t) {
  if (error?.code === 'pdf-library-load-failed') {
    return t('printDialog.pdfProgress.libraryLoadFailed', {
      defaultValue: 'The PDF function could not be loaded. The viewer may have been updated, or the server cannot be reached. Try again, or reload the viewer.',
    });
  }
  return String(error?.message || error);
}

/**
 * @param {Set<number>} pages
 * @returns {Array<number>} Ascending.
 */
function sortPageNumbers(pages) {
  return Array.from(pages).sort((a, b) => a - b);
}

/**
 * Key of a kept PDF. In strict language mode the active language is part of it, since the printed
 * header and footer follow it. The prebuilt set has its own language handling and keeps the shared key.
 * @param {*} detail
 * @param {Array<number>} pageNumbers
 * @param {Object} options `getPdfPrintCacheKey` options and `activeLanguage`.
 * @returns {string}
 */
function getSessionPdfCacheKey(detail, pageNumbers, options) {
  const language = options?.languageMode === 'ignore' ? '' : String(options?.activeLanguage || '');
  return `${language}|${getPdfPrintCacheKey(detail, pageNumbers, options)}`;
}

/**
 * True for the dialog detail of a compare-view print (`activeScope` `compare-overlay` /
 * `compare-curtain`): both compared pages composed onto one page.
 * @param {*} detail
 * @returns {boolean}
 */
export function isComposedCompareDetail(detail) {
  return detail?.mode === 'active'
    && (detail?.activeScope === 'compare-overlay' || detail?.activeScope === 'compare-curtain');
}

/**
 * Clamp a page number to the visible page range.
 * @param {*} value
 * @param {number} totalPages
 * @param {number=} fallbackPage
 * @returns {number}
 */
export function normalizeToolbarPageNumber(value, totalPages, fallbackPage = 1) {
  const total = Math.max(1, Number(totalPages) || 1);
  const fallback = Math.max(1, Math.min(total, Math.floor(Number(fallbackPage) || 1)));
  const numeric = Math.floor(Number(value));
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(1, Math.min(total, numeric));
}

/**
 * Detail payload emitted by the print dialog.
 * @typedef {Object} PrintSubmitDetail
 * @property {'active'|'all'|'range'|'advanced'} mode
 * @property {number=} from
 * @property {number=} to
 * @property {Array<number>=} sequence
 * @property {'selection'|'session'=} allScope
 * @property {'primary'|'compare-both'|'compare-overlay'|'compare-curtain'=} activeScope
 * @property {string=} reason
 * @property {string=} forWhom
 * @property {string=} printFormat
 * @property {string=} printFormatValue
 * @property {Object=} reasonSelection
 * @property {Object=} printFormatSelection
 * @property {'auto'|'portrait'|'landscape'=} pdfOrientation
 * @property {'html'|'pdf'=} printBackend
 * @property {'print'|'download'=} printAction
 */

/**
 * A compare view asking the shared dialog to print it as one page.
 * @typedef {Object} ComposedPrintTarget
 * @property {'overlay'|'curtain'} view
 * @property {{ current:* }} primaryRenderRef Page A (left) render handle of the view.
 * @property {{ current:* }} compareRenderRef Page B (right) render handle of the view.
 * @property {function(): Object} getView The view's current print state (read at submit time).
 */

/**
 * @typedef {Object} PrintPipelineParams
 * @property {boolean=} printEnabled
 * @property {boolean=} isDocumentLoading
 * @property {'normal'|'soft'|'hard'=} memoryPressureStage
 * @property {number} pageNumber Current visible page ordinal.
 * @property {number=} pageNumberDisplay Current original session page number.
 * @property {number} totalPages Total visible pages.
 * @property {number=} totalPagesDisplay Total original session pages.
 * @property {(number|null)=} comparePageNumber
 * @property {(number|null)=} comparePageNumberDisplay
 * @property {Function=} setComparePageNumber
 * @property {boolean=} isComparing
 * @property {number=} sessionTotalPages
 * @property {Array<*>=} allPages
 * @property {(Object|null)=} bundle
 * @property {boolean=} hasActiveSelection
 * @property {Array<number>=} visibleOriginalPageNumbers
 * @property {number=} selectionIncludedCount
 * @property {boolean=} printSelectionSequenceLocked
 * @property {{ current:* }} documentRenderRef
 * @property {boolean=} pageViewShown False while another view replaces the page view behind documentRenderRef.
 * @property {{ current:* }} compareRef
 * @property {{ current:* }} viewerContainerRef
 * @property {(Map<number, Object>|null)=} pageEdits Session edits by original page number (utils/pageEdits.js).
 *   The renderer applies them to the pages it hands out; here they key the generated-PDF cache.
 * @property {number=} pageEditsZoom Base zoom of the view, which the raster of a moved page depends on.
 * @property {boolean=} isPrintDialogOpen
 * @property {function(): void=} openPrintDialog
 * @property {function(): void=} closePrintDialog
 */

/**
 * The single print pipeline shared by the toolbar and the compare views.
 *
 * @param {PrintPipelineParams} params
 * @returns {Object} Dialog props, submit/open actions, PDF progress state and toolbar print state.
 */
export default function usePrintPipeline({
  printEnabled = true,
  isDocumentLoading = false,
  memoryPressureStage = 'normal',
  pageNumber,
  pageNumberDisplay = pageNumber,
  totalPages,
  totalPagesDisplay = totalPages,
  comparePageNumber = null,
  comparePageNumberDisplay = null,
  setComparePageNumber,
  isComparing = false,
  sessionTotalPages = totalPagesDisplay,
  allPages = [],
  bundle = null,
  hasActiveSelection = false,
  visibleOriginalPageNumbers = [],
  selectionIncludedCount = 0,
  printSelectionSequenceLocked = false,
  documentRenderRef,
  pageViewShown = true,
  compareRef,
  viewerContainerRef,
  pageEdits = null,
  pageEditsZoom = 1,
  isPrintDialogOpen = false,
  openPrintDialog,
  closePrintDialog,
}) {
  const { t, i18n } = useTranslation('common');
  const [pdfProgress, setPdfProgress] = useState(/** @type {{ open:boolean, action:string, phase:string, current:number, progressValue:number, page:number, total:number, error:string, minimized:boolean }} */ (EMPTY_PDF_PROGRESS));
  const pdfAbortControllerRef = useRef(/** @type {AbortController|null} */ (null));
  // Set while a finished PDF is on its way to the print preview: until then it can be stopped.
  const previewAbortControllerRef = useRef(/** @type {AbortController|null} */ (null));
  const pdfStartTimeoutRef = useRef(/** @type {number|null} */ (null));
  const pdfResetTimeoutRef = useRef(/** @type {number|null} */ (null));
  const pdfRunSeqRef = useRef(0);
  // Counts every output that takes over the progress state, also the ones served from a kept PDF.
  const outputSeqRef = useRef(0);
  // Pages that got a stand-in sheet since the notice was last cleared (original page numbers). The
  // images of a direct print load after it has started, so several jobs can report side by side.
  const [unavailablePrintPages, setUnavailablePrintPages] = useState(/** @type {ReadonlyArray<number>} */ (NO_PAGES));
  const unavailablePagesByJobRef = useRef(/** @type {Map<Object, Iterable<number>>} */ (new Map()));
  const pdfBackgroundModeRef = useRef(false);
  const pendingPdfOutputRef = useRef(/** @type {{ blob:Blob, action:string, filename:string, total:number, detail:Object, pageNumbers:Array<number>, unavailablePages:ReadonlyArray<number>, cacheKeyOptions:Object, dateTimeText:string }|null} */ (null));
  // Generated PDF blobs are kept for the current loaded document session, keyed with the edits of
  // their pages. Active-page output is excluded: it is a capture of the surface on screen.
  // `dateTimeText` is the date and time the PDF shows: it is reused only while that is the current one.
  const pdfPrintCacheRef = useRef(/** @type {Map<string, { blob:Blob, detail:Object, filename:string, total:number, createdAt:number, dateTimeText:string }>} */ (new Map()));
  const [lastPdfPrintInfo, setLastPdfPrintInfo] = useState(/** @type {{ total:number, createdAt:number, detail:Object }|null} */ (null));
  // The compare view the open dialog prints (null: the toolbar's own print).
  const composedTargetRef = useRef(/** @type {(ComposedPrintTarget|null)} */ (null));
  const [composedView, setComposedView] = useState(/** @type {(null|'overlay'|'curtain')} */ (null));

  const compareTargetAvailable = typeof setComparePageNumber === 'function' && totalPages > 0;
  const comparePaneVisible = compareTargetAvailable && isComparing && Number.isFinite(comparePageNumber);
  const compareNavigationPage = useMemo(
    () => normalizeToolbarPageNumber(comparePageNumber, totalPages, pageNumber),
    [comparePageNumber, pageNumber, totalPages]
  );
  const compareNavigationPageDisplay = useMemo(
    () => (Number.isFinite(comparePageNumberDisplay)
      ? Math.max(1, Number(comparePageNumberDisplay))
      : compareNavigationPage),
    [compareNavigationPage, comparePageNumberDisplay]
  );

  /**
   * Build a compact "pages" descriptor for logging.
   * @param {PrintSubmitDetail} detail
   * @returns {(string|null)} A string like "all", "3", "2-5", or "7,6,5".
   */
  const toPagesString = useCallback((detail) => {
    if (!detail) return null;
    if (detail.mode === 'all') return detail.allScope === 'selection' ? 'selection' : 'all';
    if (detail.mode === 'active') return detail.activeScope === 'compare-both' || isComposedCompareDetail(detail)
      ? `${pageNumberDisplay},${compareNavigationPageDisplay ?? pageNumberDisplay}`
      : String(pageNumberDisplay);
    if (detail.mode === 'range' && Number.isFinite(detail.from) && Number.isFinite(detail.to)) {
      return `${detail.from}-${detail.to}`;
    }
    if (detail.mode === 'advanced' && Array.isArray(detail.sequence) && detail.sequence.length) {
      return detail.sequence.join(',');
    }
    return null;
  }, [compareNavigationPageDisplay, pageNumberDisplay]);

  /**
   * Estimate the number of pages the user is about to print. A compare-view print composes both
   * compared pages onto one page.
   * @param {PrintSubmitDetail} detail
   * @returns {(number|null)}
   */
  const resolvePrintPageCount = useCallback((detail) => {
    if (!detail) return 1;
    if (detail.mode === 'active') return detail.activeScope === 'compare-both' ? 2 : 1;
    if (detail.mode === 'all') {
      if (detail.allScope === 'selection' && hasActiveSelection) return visibleOriginalPageNumbers.length;
      return Math.max(0, Number(sessionTotalPages) || 0);
    }
    if (detail.mode === 'range' && Number.isFinite(detail.from) && Number.isFinite(detail.to)) {
      return Math.abs(Math.floor(detail.to) - Math.floor(detail.from)) + 1;
    }
    if (detail.mode === 'advanced' && Array.isArray(detail.sequence)) {
      return detail.sequence.length;
    }
    return null;
  }, [hasActiveSelection, sessionTotalPages, visibleOriginalPageNumbers]);

  /**
   * Resolve page metadata objects aligned with the printed page sequence.
   * Page numbers are 1-based original session page numbers.
   * @param {Array<number>} pageNumbers
   * @returns {Array<*>}
   */
  const resolvePrintPageContexts = useCallback((pageNumbers) => {
    if (!Array.isArray(pageNumbers) || !pageNumbers.length) return [];
    const pages = Array.isArray(allPages) ? allPages : [];
    return pageNumbers.map((pageNumber) => {
      const index = Math.floor(Number(pageNumber) || 0) - 1;
      const page = index >= 0 ? (pages[index] || null) : null;
      return page ? { ...page, originalPageNumber: index + 1 } : { originalPageNumber: index + 1 };
    });
  }, [allPages]);

  /**
   * @param {PrintSubmitDetail} detail
   * @returns {Array<number>}
   */
  const resolvePrintPageNumbers = useCallback((detail) => {
    if (!detail || detail.mode === 'active') {
      if ((detail?.activeScope === 'compare-both' || isComposedCompareDetail(detail)) && isComparing) {
        return [pageNumberDisplay, compareNavigationPageDisplay]
          .map((value) => Math.floor(Number(value) || 0))
          .filter((value) => value > 0);
      }
      const active = Math.floor(Number(pageNumberDisplay) || 0);
      return active > 0 ? [active] : [];
    }
    if (detail.mode === 'all') {
      if (detail.allScope === 'selection' && Array.isArray(visibleOriginalPageNumbers) && visibleOriginalPageNumbers.length) {
        return visibleOriginalPageNumbers.slice();
      }
      return Array.from({ length: Math.max(0, Math.floor(Number(sessionTotalPages) || 0)) }, (_value, index) => index + 1);
    }
    if (detail.mode === 'range' && Number.isFinite(detail.from) && Number.isFinite(detail.to)) {
      const total = Math.max(0, Math.floor(Number(sessionTotalPages) || 0));
      const from = Math.max(1, Math.min(total, Math.floor(Number(detail.from) || 1)));
      const to = Math.max(1, Math.min(total, Math.floor(Number(detail.to) || 1)));
      const out = [];
      if (from <= to) {
        for (let n = from; n <= to; n += 1) out.push(n);
      } else {
        for (let n = from; n >= to; n -= 1) out.push(n);
      }
      return out;
    }
    if (detail.mode === 'advanced' && Array.isArray(detail.sequence)) return detail.sequence.slice();
    return [];
  }, [compareNavigationPageDisplay, isComparing, pageNumberDisplay, sessionTotalPages, visibleOriginalPageNumbers]);

  /**
   * @param {PrintSubmitDetail} detail
   * @returns {Object}
   */
  const makePrintOptions = useCallback((detail) => {
    const pageNumbers = resolvePrintPageNumbers(detail);
    return {
      viewerContainerRef,
      documentRenderRef,
      reason: detail?.reason || '',
      forWhom: detail?.forWhom || '',
      printFormat: detail?.printFormat || '',
      reasonSelection: detail?.reasonSelection || null,
      printFormatSelection: detail?.printFormatSelection || null,
      bundle: bundle || null,
      pageNumbers,
      pageContexts: resolvePrintPageContexts(pageNumbers),
      printHeaderCfg: getRuntimeConfig().printHeader || {},
      printFooterCfg: getRuntimeConfig().printFooter || {},
      printFormatCfg: getPrintFormatConfig(),
      pdfCfg: getRuntimeConfig().print?.pdf || {},
      pdfOrientation: detail?.pdfOrientation || '',
      // The dialog's "Include my adjustments" unticked: the print helpers then ask for the source
      // pages. The key is absent otherwise, so every other print has the options it had before.
      ...(detail?.includePageEdits === false ? { includePageEdits: false } : {}),
      action: detail?.printAction === 'download' ? 'download' : 'print',
      filename: getRuntimeConfig().print?.pdf?.filename || 'opendocviewer-print.pdf',
    };
  }, [bundle, documentRenderRef, resolvePrintPageContexts, resolvePrintPageNumbers, viewerContainerRef]);

  /**
   * Fire-and-forget user print log. Must never block the print action.
   * @param {PrintSubmitDetail} detail
   * @returns {void}
   */
  const submitUserPrintLog = useCallback((detail) => {
    try {
      userLog.submitPrint({
        action: detail?.printAction === 'download' ? 'download-pdf' : (detail?.printBackend === 'pdf' ? 'print-pdf' : 'print'),
        reason: detail?.reason ?? null,
        forWhom: detail?.forWhom ?? null,
        printFormat: detail?.printFormat ?? null,
        printFormatValue: detail?.printFormatValue ?? null,
        docId: null,
        fileName: null,
        pageCount: resolvePrintPageCount(detail),
        pages: toPagesString(detail),
        copies: 1,
        sessionId: bundle?.session?.id ?? null,
        userId: bundle?.session?.userId ?? null
      });
    } catch { /* never throw */ }
  }, [bundle, resolvePrintPageCount, toPagesString]);

  /**
   * The pages of a print scope that carry session edits (utils/pageEdits.js), ascending. The
   * dialog shows its "Adjusted pages" choice only when there is one, and lists them. A page is
   * named by the number the thumbnails show: its place in the selection when the selection is
   * what is printed, its page number otherwise. The one active page counts when it is adjusted:
   * left out, its source page is printed instead of the surface on screen. Both compared pages
   * and the composed compare views have none: they are printed as they are shown.
   * @param {PrintSubmitDetail} detail
   * @returns {Array<number>}
   */
  const listAdjustedPages = useCallback((detail) => {
    if (!pageEdits || pageEdits.size === 0 || !detail) return [];
    if (detail.mode === 'active') {
      if ((detail.activeScope === 'compare-both' && isComparing) || isComposedCompareDetail(detail)) return [];
      const active = Math.floor(Number(pageNumberDisplay) || 0);
      return active > 0 && pageEdits.has(active) ? [active] : [];
    }
    const bySelection = detail.mode === 'all' && detail.allScope === 'selection';
    const adjusted = new Set();
    resolvePrintPageNumbers(detail).forEach((pageNumber, index) => {
      if (pageEdits.has(pageNumber)) adjusted.add(bySelection ? index + 1 : pageNumber);
    });
    return Array.from(adjusted).sort((a, b) => a - b);
  }, [isComparing, pageEdits, pageNumberDisplay, resolvePrintPageNumbers]);

  const pdfPrintSessionKey = useMemo(() => {
    const pages = Array.isArray(allPages) ? allPages : [];
    const first = pages[0] || null;
    const last = pages.length ? pages[pages.length - 1] : null;
    const firstKey = String(first?.documentId || first?.id || first?.src || first?.url || '');
    const lastKey = String(last?.documentId || last?.id || last?.src || last?.url || '');
    return `${pages.length}:${firstKey}:${lastKey}`;
  }, [allPages]);

  useEffect(() => {
    pdfPrintCacheRef.current = new Map();
    setLastPdfPrintInfo(null);
  }, [pdfPrintSessionKey]);

  // Under hard memory pressure the kept PDFs are dropped and no new ones are kept.
  const keepPdfBlobsRef = useRef(true);
  useEffect(() => {
    const isHard = String(memoryPressureStage || 'normal').toLowerCase() === 'hard';
    keepPdfBlobsRef.current = !isHard;
    if (isHard) pdfPrintCacheRef.current = new Map();
  }, [memoryPressureStage]);

  // The zoom only counts while a page is moved; otherwise it stays out, so zooming an unedited
  // or merely turned document changes neither the cache keys nor the prebuilt set.
  const cacheKeyZoom = pageEditsDependOnZoom(pageEdits) ? pageEditsZoom : null;
  const activeLanguage = i18n?.language || '';
  const pdfPrintCacheKeyOptions = useMemo(
    () => ({ ...getPdfPrintCacheKeyOptions(getRuntimeConfig()), pageEdits, pageEditsZoom: cacheKeyZoom, activeLanguage }),
    [activeLanguage, cacheKeyZoom, pageEdits]
  );

  // `cacheKeyOptions` are the options of the moment the PDF was started: a page edited while a
  // minimized generation runs must not file the finished PDF under the newer edits. An incomplete
  // PDF is not kept: the next print tries to load the missing pages again.
  const rememberLastPdfPrint = useCallback((detail, blob, total, filename, pageNumbers = null, cacheKeyOptions = pdfPrintCacheKeyOptions, complete = true, dateTimeText = '') => {
    if (!(blob instanceof Blob) || detail?.printBackend !== 'pdf') return;
    const pageTotal = Math.max(1, Math.floor(Number(total) || resolvePrintPageCount(detail) || 1));
    const createdAt = Date.now();
    const settingsDetail = { ...(detail || {}) };
    if (canReuseGeneratedPdfPrint(detail)) {
      const cachePageNumbers = Array.isArray(pageNumbers) ? pageNumbers : resolvePrintPageNumbers(detail);
      if (complete && dateTimeText !== null && blob.size <= PDF_CACHE_MAX_BYTES && keepPdfBlobsRef.current) {
        // Keep recent on-demand outputs within a session byte and entry budget.
        const cache = pdfPrintCacheRef.current;
        const key = getSessionPdfCacheKey(detail, cachePageNumbers, cacheKeyOptions);
        cache.delete(key);
        cache.set(key, {
          blob,
          detail: settingsDetail,
          filename: filename || 'opendocviewer-print.pdf',
          total: pageTotal,
          createdAt,
          dateTimeText,
        });
        let bytes = 0;
        for (const [id, entry] of cache) {
          if (entry.dateTimeText !== dateTimeText) cache.delete(id);
          else bytes += entry.blob.size;
        }
        for (const [id, entry] of cache) {
          if (bytes <= PDF_CACHE_MAX_BYTES && cache.size <= 32) break;
          bytes -= entry.blob.size;
          cache.delete(id);
        }
      }
      settingsDetail.restoredPageNumbers = cachePageNumbers.slice();
    }
    setLastPdfPrintInfo({
      total: pageTotal,
      createdAt,
      detail: settingsDetail,
    });
  }, [pdfPrintCacheKeyOptions, resolvePrintPageCount, resolvePrintPageNumbers]);

  const getLastPdfPrintBlob = useCallback((detail, pageNumbers, dateTimeText) => {
    if (!canReuseGeneratedPdfPrint(detail)) return null;
    const cacheKey = getSessionPdfCacheKey(detail, pageNumbers, pdfPrintCacheKeyOptions);
    const entry = pdfPrintCacheRef.current.get(cacheKey);
    if (!entry) return null;
    pdfPrintCacheRef.current.delete(cacheKey);
    if (entry.dateTimeText !== dateTimeText) return null;
    pdfPrintCacheRef.current.set(cacheKey, entry);
    return entry.blob instanceof Blob ? entry.blob : null;
  }, [pdfPrintCacheKeyOptions]);


  const {
    status: pdfPrebuildStatus,
    getCachedBlob: getCachedPrebuiltPdfBlob,
  } = usePdfPrebuildAllPages({
    printEnabled,
    isDocumentLoading,
    memoryPressureStage,
    sessionTotalPages,
    documentRenderRef,
    makePrintOptions,
    pageEdits,
    pageEditsZoom: cacheKeyZoom,
    language: i18n?.language || '',
    paused: pdfProgress.open && !pdfProgress.error && pdfProgress.phase !== 'cancelled',
    pageViewShown,
  });

  const toolbarPrintEnabled = printEnabled && !isDocumentLoading;

  const cancelScheduledReset = useCallback(() => {
    if (pdfResetTimeoutRef.current === null) return;
    window.clearTimeout(pdfResetTimeoutRef.current);
    pdfResetTimeoutRef.current = null;
  }, []);

  const resetPdfProgress = useCallback(() => {
    cancelScheduledReset();
    pendingPdfOutputRef.current = null;
    pdfBackgroundModeRef.current = false;
    setPdfProgress(EMPTY_PDF_PROGRESS);
  }, [cancelScheduledReset]);

  // Clears a finished state after a moment. A new output cancels it, so it never clears a later job.
  const scheduleProgressReset = useCallback((delayMs) => {
    cancelScheduledReset();
    pdfResetTimeoutRef.current = window.setTimeout(resetPdfProgress, delayMs);
  }, [cancelScheduledReset, resetPdfProgress]);

  const dismissUnavailablePrintPages = useCallback(() => {
    unavailablePagesByJobRef.current.clear();
    setUnavailablePrintPages(NO_PAGES);
  }, []);

  /**
   * Set the pages one print job reports, and show those of every job that has reported.
   * @param {Object} job Identity of the job.
   * @param {(Iterable<number>|null)} pages `null` takes the job out of the notice.
   */
  const reportUnavailablePages = useCallback((job, pages) => {
    const byJob = unavailablePagesByJobRef.current;
    if (pages) byJob.set(job, pages);
    else if (!byJob.delete(job)) return;
    const shown = new Set();
    for (const jobPages of byJob.values()) {
      for (const page of jobPages) shown.add(page);
    }
    setUnavailablePrintPages(shown.size > 0 ? sortPageNumbers(shown) : NO_PAGES);
  }, []);

  const minimizePdfProgress = useCallback(() => {
    pdfBackgroundModeRef.current = true;
    setPdfProgress((current) => (current.open && !current.error && current.phase !== 'cancelled'
      ? { ...current, minimized: true }
      : current));
  }, []);

  const executePreparedPdfOutput = useCallback(async ({
    action,
    blob,
    detail,
    filename,
    pageNumbers,
    total,
    minimized = false,
    unavailablePages = NO_PAGES,
    cacheKeyOptions = undefined,
    dateTimeText,
  }) => {
    const complete = unavailablePages.length === 0;
    cancelScheduledReset();
    outputSeqRef.current += 1;
    const outputSeq = outputSeqRef.current;
    try {
      if (action === 'download') {
        setPdfProgress({ open: true, action, phase: 'downloading', current: total, progressValue: total, page: 0, total, error: '', minimized });
        rememberLastPdfPrint(detail, blob, total, filename, pageNumbers, cacheKeyOptions, complete, dateTimeText);
        downloadPdfBlob(blob, filename);
      } else {
        setPdfProgress({ open: true, action, phase: 'opening-preview', current: total, progressValue: total, page: 0, total, error: '', minimized });
        rememberLastPdfPrint(detail, blob, total, filename, pageNumbers, cacheKeyOptions, complete, dateTimeText);
        const previewAbortController = new AbortController();
        previewAbortControllerRef.current = previewAbortController;
        try {
          await printPdfBlob(blob, { signal: previewAbortController.signal });
        } finally {
          if (previewAbortControllerRef.current === previewAbortController) previewAbortControllerRef.current = null;
        }
      }
      // Opening the preview takes time: a job started meanwhile owns the progress state.
      if (outputSeqRef.current === outputSeq) {
        scheduleProgressReset(1800);
        if (!complete) reportUnavailablePages(unavailablePages, unavailablePages);
      }
      return true;
    } catch (error) {
      const cancelled = isPdfAbortError(error);
      if (!cancelled) logger.warn('Prepared PDF output failed', { error: String(error?.message || error) });
      // The job was stopped or a newer one owns the progress state.
      if (outputSeqRef.current !== outputSeq) return false;
      if (cancelled) {
        setPdfProgress({ open: true, action, phase: 'cancelled', current: 0, progressValue: 0, page: 0, total, error: '', minimized });
        scheduleProgressReset(900);
        return false;
      }
      setPdfProgress({ open: true, action, phase: 'error', current: 0, progressValue: 0, page: 0, total, error: String(error?.message || error), minimized });
      return false;
    }
  }, [cancelScheduledReset, rememberLastPdfPrint, reportUnavailablePages, scheduleProgressReset]);

  const finishPendingPdfOutput = useCallback(() => {
    const pending = pendingPdfOutputRef.current;
    if (!pending) return;
    pendingPdfOutputRef.current = null;
    pdfBackgroundModeRef.current = false;
    void executePreparedPdfOutput({ ...pending, minimized: true });
  }, [executePreparedPdfOutput]);

  const requestCancelPdfProgress = useCallback(() => {
    if (!pdfProgress.open || pdfProgress.error || pdfProgress.phase === 'cancelled' || pdfProgress.phase === 'cancelling') return;
    // The browser already has the file or the preview: only the notice is left to close.
    const isHandedOver = pdfProgress.phase === 'downloading'
      || (pdfProgress.phase === 'opening-preview' && previewAbortControllerRef.current === null);
    if (pdfProgress.phase === 'ready' || isHandedOver) {
      resetPdfProgress();
      return;
    }
    const confirmed = window.confirm(t('printDialog.pdfProgress.cancelConfirm', {
      defaultValue: 'Cancel generation?',
    }));
    if (!confirmed) return;

    const hadPendingStart = pdfStartTimeoutRef.current !== null;
    if (hadPendingStart) {
      window.clearTimeout(pdfStartTimeoutRef.current);
      pdfStartTimeoutRef.current = null;
    }
    const abortControllerRef = pdfProgress.phase === 'opening-preview' ? previewAbortControllerRef : pdfAbortControllerRef;
    try { abortControllerRef.current?.abort(); } catch {}
    setPdfProgress((current) => current.open
      ? { ...current, phase: hadPendingStart ? 'cancelled' : 'cancelling', error: '' }
      : current);
    if (hadPendingStart) scheduleProgressReset(900);
  }, [pdfProgress.error, pdfProgress.open, pdfProgress.phase, resetPdfProgress, scheduleProgressReset, t]);

  useEffect(() => {
    if (!pdfProgress.open || pdfProgress.minimized || pdfProgress.error || pdfProgress.phase === 'cancelled' || pdfProgress.phase === 'cancelling') return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      // The question is asked once per press: a held key would close it and ask it again.
      if (event.repeat) return;
      requestCancelPdfProgress();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [pdfProgress.error, pdfProgress.minimized, pdfProgress.open, pdfProgress.phase, requestCancelPdfProgress]);

  useEffect(() => () => {
    if (pdfStartTimeoutRef.current !== null) {
      window.clearTimeout(pdfStartTimeoutRef.current);
      pdfStartTimeoutRef.current = null;
    }
    try { pdfAbortControllerRef.current?.abort(); } catch {}
    // The viewer can be hidden instead of unmounted, and its state then survives: a job that is
    // stopped here must not leave its progress open, nor report back later.
    pdfRunSeqRef.current += 1;
    outputSeqRef.current += 1;
    resetPdfProgress();
  }, [resetPdfProgress]);

  const isPdfProgressTerminal = !!pdfProgress.error
    || pdfProgress.phase === 'cancelled'
    || pdfProgress.phase === 'downloading'
    || pdfProgress.phase === 'opening-preview';
  const isPdfOutputLocked = pdfProgress.open && !isPdfProgressTerminal;

  /**
   * Execute the actual print helper after the dialog has resolved the user's choices.
   * @param {PrintSubmitDetail} detail
   * @param {({ target:ComposedPrintTarget, view:Object }|null)=} composed Compare-view print: the view and its state at submit time.
   * @returns {void}
   */
  const dispatchPrintRequest = useCallback((detail, composed = null) => {
    if (composed && !canPrintComposedView(composed.target.view)) return;
    if (isComposedCompareDetail(detail) && !composed) return;
    const commonOpts = makePrintOptions(detail);
    const pageNumbers = Array.isArray(commonOpts.pageNumbers) ? commonOpts.pageNumbers : resolvePrintPageNumbers(detail);
    const composedPrinter = composed ? COMPOSED_VIEW_PRINTERS[composed.target.view] : null;
    dismissUnavailablePrintPages();

    if (detail?.printBackend === 'pdf') {
      const total = composedPrinter
        ? 1
        : Math.max(1, Array.isArray(pageNumbers) && pageNumbers.length ? pageNumbers.length : resolvePrintPageCount(detail));
      const action = detail?.printAction === 'download' ? 'download' : 'print';
      // On-demand output tracks request time. Prebuilt variants retain their creation time.
      const printedAt = new Date();
      const dateTimeText = getPrintedDateTimeText(getRuntimeConfig(), printedAt);
      // A composed compare page is never cached: it depends on the view's transient state.
      const cachedBlob = composedPrinter ? null : getCachedPrebuiltPdfBlob(detail, pageNumbers, sessionTotalPages);
      if (cachedBlob instanceof Blob) {
        void executePreparedPdfOutput({
          action,
          blob: cachedBlob,
          detail,
          filename: commonOpts.filename || 'opendocviewer-print.pdf',
          pageNumbers,
          total,
          dateTimeText: null, // Do not copy a prebuilt variant into the on-demand cache.
        });
        return;
      }
      const lastPdfBlob = composedPrinter ? null : getLastPdfPrintBlob(detail, pageNumbers, dateTimeText);
      if (lastPdfBlob instanceof Blob) {
        void executePreparedPdfOutput({
          action,
          blob: lastPdfBlob,
          detail,
          filename: commonOpts.filename || 'opendocviewer-print.pdf',
          pageNumbers,
          total,
          dateTimeText,
        });
        return;
      }
      const cacheKeyOptions = pdfPrintCacheKeyOptions;
      const runSeq = pdfRunSeqRef.current + 1;
      pdfRunSeqRef.current = runSeq;
      outputSeqRef.current += 1;
      cancelScheduledReset();
      pendingPdfOutputRef.current = null;
      pdfBackgroundModeRef.current = false;
      try { pdfAbortControllerRef.current?.abort(); } catch {}
      const abortController = new AbortController();
      pdfAbortControllerRef.current = abortController;
      setPdfProgress({ open: true, action, phase: 'starting', current: 0, progressValue: 0, page: 0, total, error: '', minimized: false });
      const missingPages = new Set();
      const pdfOpts = {
        ...commonOpts,
        printedAt,
        deferOutput: true,
        signal: abortController.signal,
        onUnavailablePage: (page) => { missingPages.add(page); },
        onProgress: (event) => {
          if (pdfRunSeqRef.current !== runSeq) return;
          const nextTotal = Math.max(1, Math.floor(Number(event?.total) || total));
          const current = Math.max(0, Math.min(nextTotal, Math.floor(Number(event?.current) || 0)));
          const rawProgressValue = Number(event?.progressValue);
          const progressValue = Math.max(0, Math.min(nextTotal, Number.isFinite(rawProgressValue) ? rawProgressValue : current));
          const rawPage = Number(event?.page);
          const page = Number.isFinite(rawPage) ? Math.max(0, Math.min(nextTotal, Math.floor(rawPage))) : 0;
          setPdfProgress((currentProgress) => ({
            open: true,
            action,
            phase: String(event?.phase || 'generating'),
            current,
            progressValue,
            page,
            total: nextTotal,
            error: '',
            minimized: !!currentProgress.minimized,
          }));
        },
      };
      // Give React/the browser one paint opportunity before PDF generation starts. On fast
      // machines the dynamic import may already be cached, and jsPDF work can otherwise begin
      // before the progress overlay becomes visible.
      pdfStartTimeoutRef.current = window.setTimeout(() => {
        pdfStartTimeoutRef.current = null;
        if (abortController.signal.aborted || pdfRunSeqRef.current !== runSeq) return;
        const pdfTask = composedPrinter
          ? composedPrinter.pdf(composed.target.primaryRenderRef, composed.target.compareRenderRef, composed.view, pdfOpts)
          : detail?.mode === 'active'
            ? (detail?.activeScope === 'compare-both' && isComparing
                ? handlePdfCurrentComparison(documentRenderRef, compareRef, pdfOpts)
                // "Adjusted pages" unticked for the one active page: its source page, through
                // the page-list path, instead of the surface on screen.
                : (detail?.includePageEdits === false
                    ? handlePdfOutput(documentRenderRef, pageNumbers, pdfOpts)
                    : handlePdfCurrent(documentRenderRef, pdfOpts)))
            : handlePdfOutput(documentRenderRef, pageNumbers, pdfOpts);
        pdfTask
          .then((blob) => {
            if (pdfRunSeqRef.current !== runSeq) return;
            if (!(blob instanceof Blob)) {
              throw new Error('PDF generation completed without a printable PDF file.');
            }
            const unavailablePages = sortPageNumbers(missingPages);
            if (pdfBackgroundModeRef.current) {
              pendingPdfOutputRef.current = {
                blob,
                action,
                detail: { ...(detail || {}) },
                filename: commonOpts.filename || 'opendocviewer-print.pdf',
                pageNumbers,
                total,
                unavailablePages,
                cacheKeyOptions,
                dateTimeText,
              };
              setPdfProgress({
                open: true,
                action,
                phase: 'ready',
                current: total,
                progressValue: total,
                page: 0,
                total,
                error: '',
                minimized: true,
              });
              return;
            }
            if (action === 'download') {
              void executePreparedPdfOutput({
                action,
                blob,
                detail,
                filename: commonOpts.filename || 'opendocviewer-print.pdf',
                pageNumbers,
                total,
                unavailablePages,
                cacheKeyOptions,
                dateTimeText,
              });
            } else {
              void executePreparedPdfOutput({
                action,
                blob,
                detail,
                filename: commonOpts.filename || 'opendocviewer-print.pdf',
                pageNumbers,
                total,
                unavailablePages,
                cacheKeyOptions,
                dateTimeText,
              });
            }
          })
          .catch((error) => {
            if (pdfRunSeqRef.current !== runSeq) return;
            if (isPdfAbortError(error)) {
              pendingPdfOutputRef.current = null;
              setPdfProgress((currentProgress) => ({ open: true, action, phase: 'cancelled', current: 0, progressValue: 0, page: 0, total, error: '', minimized: !!currentProgress.minimized }));
              scheduleProgressReset(900);
              return;
            }
            logger.warn('Generated PDF print failed', { error: String(error?.message || error) });
            setPdfProgress((currentProgress) => ({ open: true, action, phase: 'error', current: 0, progressValue: 0, page: 0, total, error: getPdfErrorText(error, t), minimized: !!currentProgress.minimized }));
          });
      }, 50);
      return;
    }

    // The dialog is closed when a print fails, so the failure is shown the way a failed PDF is.
    const missingPages = new Set();
    const showDirectPrintError = (error) => {
      const message = String(error?.message || error);
      logger.warn('Direct print failed', { error: message });
      outputSeqRef.current += 1;
      cancelScheduledReset();
      // Nothing was printed, so there are no stand-in sheets to tell about.
      reportUnavailablePages(missingPages, null);
      setPdfProgress({ ...EMPTY_PDF_PROGRESS, open: true, action: 'print', phase: 'error', total: Math.max(1, pageNumbers.length), error: message });
    };
    // The page images load after the helper has returned: both callbacks may come later.
    const directOpts = {
      ...commonOpts,
      onPrintError: showDirectPrintError,
      onPrintSuccess: () => submitUserPrintLog(detail),
      onUnavailablePage: (page) => {
        missingPages.add(page);
        reportUnavailablePages(missingPages, missingPages);
      },
    };

    const startDirectPrint = () => {
      if (composedPrinter) {
        return composedPrinter.print(composed.target.primaryRenderRef, composed.target.compareRenderRef, composed.view, directOpts);
      }
      if (!detail || detail.mode === 'active') {
        if (detail?.activeScope === 'compare-both' && isComparing) {
          return handlePrintCurrentComparison(documentRenderRef, compareRef, directOpts);
        }
        // "Adjusted pages" unticked for the one active page: its source page is printed, through
        // the page-list path, instead of the surface on screen.
        if (detail?.includePageEdits === false && Array.isArray(pageNumbers) && pageNumbers.length === 1) {
          return handlePrintSequence(documentRenderRef, pageNumbers, directOpts);
        }
        return handlePrint(documentRenderRef, directOpts);
      }
      if (detail.mode === 'all') {
        if (detail.allScope === 'selection' && Array.isArray(visibleOriginalPageNumbers) && visibleOriginalPageNumbers.length) {
          return handlePrintSequence(documentRenderRef, visibleOriginalPageNumbers, directOpts);
        }
        return handlePrintAll(documentRenderRef, directOpts);
      }
      if (detail.mode === 'range' && Number.isFinite(detail.from) && Number.isFinite(detail.to)) {
        return handlePrintRange(documentRenderRef, detail.from, detail.to, directOpts);
      }
      if (detail.mode === 'advanced' && Array.isArray(detail.sequence) && detail.sequence.length) {
        return handlePrintSequence(documentRenderRef, detail.sequence, directOpts);
      }
      throw new Error('No pages were selected for printing.');
    };

    // A direct print shows no progress of its own, so the message of an earlier failure would stay
    // on top of a print that works.
    setPdfProgress((current) => (current.error ? EMPTY_PDF_PROGRESS : current));
    // A helper that cannot start the print throws or rejects; a later failure goes to onPrintError.
    new Promise((resolve) => { resolve(startDirectPrint()); }).catch(showDirectPrintError);
  }, [cancelScheduledReset, compareRef, dismissUnavailablePrintPages, documentRenderRef, executePreparedPdfOutput, getCachedPrebuiltPdfBlob, getLastPdfPrintBlob, isComparing, makePrintOptions, pdfPrintCacheKeyOptions, reportUnavailablePages, resolvePrintPageCount, resolvePrintPageNumbers, scheduleProgressReset, sessionTotalPages, submitUserPrintLog, t, visibleOriginalPageNumbers]);

  const clearComposedTarget = useCallback(() => {
    composedTargetRef.current = null;
    setComposedView(null);
  }, []);

  useEffect(() => {
    if (!isDocumentLoading) return;
    if (isPrintDialogOpen) closePrintDialog?.();
  }, [closePrintDialog, isDocumentLoading, isPrintDialogOpen]);

  // The print shortcut opens the dialog without asking the pipeline. While a PDF is being made or
  // waits to be opened it is closed again, like the disabled print button.
  useEffect(() => {
    if (isPdfOutputLocked && isPrintDialogOpen) closePrintDialog?.();
  }, [closePrintDialog, isPdfOutputLocked, isPrintDialogOpen]);

  // Whichever way the dialog closes, the next open starts without a compare-view target.
  useEffect(() => {
    if (!isPrintDialogOpen) clearComposedTarget();
  }, [clearComposedTarget, isPrintDialogOpen]);

  /**
   * Handle the dialog submit event and dispatch the correct print action. A compare-view print is
   * tagged as one composed page and its view state is read now, while the view is still open.
   * Nothing is printed or logged while an earlier PDF is being made or waits to be opened.
   * @param {PrintSubmitDetail} detail
   * @returns {void}
   */
  const handlePrintSubmit = useCallback((detail) => {
    if (isPdfOutputLocked) {
      closePrintDialog?.();
      return;
    }
    const target = composedTargetRef.current;
    if (target && !canPrintComposedView(target.view)) {
      closePrintDialog?.();
      return;
    }
    const composed = target ? { target, view: target.getView() } : null;
    const submitted = composed
      ? { ...(detail || {}), mode: 'active', activeScope: `compare-${target.view}` }
      : detail;
    closePrintDialog?.();

    if (submitted?.printBackend === 'pdf') submitUserPrintLog(submitted);

    window.setTimeout(() => {
      dispatchPrintRequest(submitted, composed);
    }, 30);
  }, [closePrintDialog, dispatchPrintRequest, isPdfOutputLocked, submitUserPrintLog]);

  /** Toolbar entry: the dialog for the viewer's own pages. */
  const openToolbarPrintDialog = useCallback(() => {
    clearComposedTarget();
    openPrintDialog?.();
  }, [clearComposedTarget, openPrintDialog]);

  /**
   * Compare-view entry: the same dialog, printing the view as one composed page.
   * @param {ComposedPrintTarget} target
   * @returns {boolean} False when printing is unavailable or the target is unknown.
   */
  const openComposedPrintDialog = useCallback((target) => {
    if (!toolbarPrintEnabled || isPdfOutputLocked) return false;
    if (!target || !COMPOSED_VIEW_PRINTERS[target.view] || typeof target.getView !== 'function') return false;
    if (!canPrintComposedView(target.view)) return false;
    composedTargetRef.current = target;
    setComposedView(target.view);
    openPrintDialog?.();
    return true;
  }, [isPdfOutputLocked, openPrintDialog, toolbarPrintEnabled]);

  const closeDialog = useCallback(() => {
    closePrintDialog?.();
  }, [closePrintDialog]);

  const dialogProps = useMemo(() => ({
    isOpen: !!isPrintDialogOpen && !isPdfOutputLocked,
    onClose: closeDialog,
    onSubmit: handlePrintSubmit,
    composedView,
    // Reusing the last generated PDF's settings does not apply to a composed compare page.
    lastPdfPrintAvailable: !composedView && !!lastPdfPrintInfo,
    lastPdfPrintDetail: lastPdfPrintInfo?.detail || null,
    lastPdfPrintPageCount: lastPdfPrintInfo?.total || 0,
    totalPages: totalPagesDisplay,
    isDocumentLoading,
    activePageNumber: pageNumberDisplay,
    comparePageNumber: comparePaneVisible ? compareNavigationPageDisplay : null,
    isComparing,
    hasActiveSelection,
    selectionSequenceLocked: printSelectionSequenceLocked,
    selectionIncludedCount,
    sessionTotalPages,
    listAdjustedPages,
  }), [closeDialog, compareNavigationPageDisplay, comparePaneVisible, composedView, listAdjustedPages, handlePrintSubmit, hasActiveSelection, isComparing, isDocumentLoading, isPdfOutputLocked, isPrintDialogOpen, lastPdfPrintInfo, pageNumberDisplay, printSelectionSequenceLocked, selectionIncludedCount, sessionTotalPages, totalPagesDisplay]);

  return {
    dialogProps,
    handlePrintSubmit,
    openPrintDialog: openToolbarPrintDialog,
    openComposedPrintDialog,
    toolbarPrintEnabled,
    isPdfOutputLocked,
    pdfPrebuildStatus,
    makePrintOptions,
    resolvePrintPageNumbers,
    pdfProgress,
    resetPdfProgress,
    minimizePdfProgress,
    requestCancelPdfProgress,
    finishPendingPdfOutput,
    unavailablePrintPages,
    dismissUnavailablePrintPages,
  };
}
