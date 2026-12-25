// File: src/components/DocumentRender.jsx
/**
 * OpenDocViewer — Active page renderer.
 *
 * The old implementation waited until every page in the load run had been rasterized before it
 * displayed anything. That amplified both memory and CPU usage for large batches.
 *
 * This renderer instead requests the active page on demand, keeps the last successfully displayed
 * page visible while the next target page is loading, and optionally prefetches a few neighboring
 * pages for smoother navigation. That avoids the distracting "loading page" blink during normal
 * page-to-page navigation.
 */

import React, {
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import ViewerContext from '../contexts/viewerContext.js';
import logger from '../logging/systemLogger.js';
import ImageRenderer from './ImageRenderer.jsx';
import CanvasRenderer from './CanvasRenderer.jsx';
import LoadingMessage from './LoadingMessage.jsx';
import OcrTextLayer from './OcrTextLayer.jsx';
import { ocrPageKeyOf } from '../utils/ocrPageKey.js';
import {
  calculateFitToScreenZoom,
  calculateFitToWidthZoom,
  handleZoomIn,
  handleZoomOut,
} from '../utils/zoomUtils.js';
import { getDocumentLoadingConfig } from '../utils/documentLoadingConfig.js';
import { clampRenderSurfaceSize } from '../utils/renderSurfaceBounds.js';
import { drawPageSurface } from '../utils/pageEditRaster.js';
import { composePagePrintCanvas } from '../utils/printCore.js';
import { isIdentityCompareTransform } from '../utils/compareTransform.js';
import { isTrackedObjectUrl } from '../utils/objectUrlRegistry.js';

/**
 * Shared default for the optional callbacks. It must be one stable function: the canvas draw
 * effect depends on `onRender` and `initialRenderDone` and sets state, so a fresh default per
 * render (e.g. the overlay's and curtain's page B, which pass no `onRender`) redraws forever as
 * soon as that page needs the canvas. Callers pass these props stable or not at all; an inline
 * `() => {}` redraws the canvas on every parent render (tests/ui/compare-transform.spec.mjs).
 *
 * @returns {void}
 */
const NOOP = () => {};

/**
 * @param {Array<any>} allPages
 * @param {number} pageNumber
 * @returns {any}
 */
function getCurrentPage(allPages, pageNumber) {
  if (!Array.isArray(allPages) || allPages.length === 0) return null;
  return allPages[Math.max(0, Number(pageNumber) - 1)] || null;
}

/**
 * @param {{ width:number, height:number }} size
 * @returns {{ width:number, height:number }}
 */
function normalizeSize(size) {
  return {
    width: Math.max(0, Number(size?.width) || 0),
    height: Math.max(0, Number(size?.height) || 0),
  };
}

/**
 * @param {{ width:number, height:number }} size
 * @returns {boolean}
 */
function hasUsableSize(size) {
  return Number(size?.width) > 0 && Number(size?.height) > 0;
}

/**
 * @param {(string|null|undefined)} url
 * @returns {boolean}
 */
function isBlobAssetUrl(url) {
  return /^blob:/i.test(String(url || '').trim());
}

/**
 * Raster width the free (CUSTOM) zoom refers to, for the pages shown in it so far: a page's raster
 * can be replaced by one of another resolution, also while another page is shown. The zoom counts
 * raster pixels and is shared by both panes, so it cannot carry one page's correction. The widths
 * belong to that shared zoom and are therefore kept by its setter, which is the same function in
 * both panes for as long as the viewer lives.
 *
 * @type {WeakMap<Function, Map<string, number>>}
 */
const zoomBaseWidths = new WeakMap();

/**
 * @param {Array<any>} allPages
 * @param {number} pageIndex
 * @returns {string} '' when there is no such page.
 */
function zoomBaseKeyOf(allPages, pageIndex) {
  const page = pageIndex >= 0 ? getCurrentPage(allPages, pageIndex + 1) : null;
  return page ? ocrPageKeyOf(page) || String(pageIndex) : '';
}

/**
 * Keep the first width seen for a page: the other pane may report the same replaced raster.
 *
 * @param {Function} setZoom
 * @param {string} pageKey
 * @param {number} width
 * @returns {void}
 */
function rememberZoomBaseWidth(setZoom, pageKey, width) {
  const widths = zoomBaseWidths.get(setZoom) || new Map();
  if (!widths.has(pageKey)) widths.set(pageKey, width);
  zoomBaseWidths.set(setZoom, widths);
}

/**
 * The overlay and curtain views correct a replaced raster in the shared zoom itself. A width known
 * for that page then follows, or the ordinary panes would correct the same raster once more.
 *
 * @param {Function} setZoom
 * @param {string} pageKey
 * @param {number} ratio What the shared zoom is multiplied by.
 * @returns {void}
 */
function rescaleZoomBaseWidth(setZoom, pageKey, ratio) {
  const widths = zoomBaseWidths.get(setZoom);
  const width = widths?.get(pageKey);
  if (width > 0) widths.set(pageKey, width / ratio);
}

/**
 * @typedef {Object} DisplayedAsset
 * @property {string} url
 * @property {number} pageIndex
 * @property {number} pageNumber
 */

/**
 * @param {Object} props
 * @param {number} props.pageNumber
 * @param {number} props.zoom
 * @param {function(): void=} props.initialRenderDone
 * @param {function(): void=} props.onRender Called when the page has been drawn. A page given
 *   neither this nor `pageTransform` does not fit the shared zoom to itself when it loads.
 * @param {function(number): void} props.setZoom
 * @param {{ rotation:number, brightness:number, contrast:number, grayscale:number, invert:boolean }} props.imageProperties
 * @param {boolean} props.isCanvasEnabled
 * @param {boolean=} props.forceRender
 * @param {Array<any>} props.allPages
 * @param {('FIT_PAGE'|'FIT_WIDTH'|'FIT_CUSTOM'|'ACTUAL_SIZE'|'CUSTOM')=} props.zoomMode
 * @param {{ widthFactorPercent:number, heightFactorPercent:(number|null), actualSizeFactorPercent:(number|null) }=} props.customFitSizeLimits
 * @param {function(): void=} props.onToggleFitZoomMode
 * @param {function({ requestedPageNumber:number, displayedPageNumber:number, pending:boolean, blockingLoading:boolean, hasError:boolean }): void=} props.onDisplayStateChange
 * @param {Object=} props.pageTransform Fine transform for active-page print/export within the page
 *   frame: the page's rotation. The page's own zoom (`paneScale`) is not part of it, a zoomed
 *   page is printed whole. Only the ordinary viewer's panes pass it, and only they correct the size
 *   of a page whose raster was replaced per page; the overlay and curtain views are composed for
 *   print from raster pixels and the shared zoom, so their pages are laid out the same way.
 * @param {Map<number, Object>=} props.pageEdits Session edits by original page number (utils/pageEdits.js);
 *   the pages this pane hands to a multi-page print carry them. Only the primary pane passes it.
 * @param {number=} props.paneScale The page's own zoom in compare mode (default 1, which is also
 *   what a page shown alone is given: the toolbar's zoom is the only one there). It
 *   multiplies the size the page is laid out at, so the scroll area covers the whole zoomed page.
 *   `zoom` stays the shared base zoom, which is what the fit modes and the print surfaces read.
 * @param {string=} props.surfaceTransform CSS transform for the page stage (compare view, see
 *   utils/compareTransform.js); applied around the page centre without re-rasterising the page.
 * @returns {React.ReactElement}
 */
const DocumentRender = React.forwardRef(function DocumentRender(
  {
    pageNumber,
    zoom,
    initialRenderDone = NOOP,
    onRender = NOOP,
    setZoom,
    imageProperties,
    isCanvasEnabled,
    forceRender,
    allPages,
    zoomMode = 'FIT_PAGE',
    customFitSizeLimits = null,
    onToggleFitZoomMode,
    onDisplayStateChange = NOOP,
    paneScale = 1,
    surfaceTransform = '',
    pageTransform,
    pageEdits = null,
  },
  ref
) {
  const { t } = useTranslation('common');
  const {
    ensurePageAsset,
    touchPageAsset,
    pinPageAsset,
    unpinPageAsset,
    getPrintablePageUrls,
    releasePrintablePageUrls,
    leasePrintablePageUrl,
    documentLoadingConfig,
    ocrPages,
    ocrSearch,
    ocrSuspended,
  } = useContext(ViewerContext);

  const fallbackLoadingConfig = useMemo(() => getDocumentLoadingConfig(), []);
  const activeLoadingConfig = documentLoadingConfig || fallbackLoadingConfig;
  const currentIndex = Math.max(0, Number(pageNumber) - 1);
  const currentPage = useMemo(() => getCurrentPage(allPages, pageNumber), [allPages, pageNumber]);
  const currentSourceKey = currentPage?.sourceKey || '';
  const currentPageStatus = Number(currentPage?.status || 0);
  const currentFullStatus = Number(currentPage?.fullSizeStatus || 0);

  const canvasRef = useRef(/** @type {(HTMLCanvasElement|null)} */ (null));
  const imgRef = useRef(/** @type {(HTMLImageElement|null)} */ (null));
  const pendingImgRef = useRef(/** @type {(HTMLImageElement|null)} */ (null));
  const renderViewportRef = useRef(/** @type {(HTMLDivElement|null)} */ (null));
  const requestSeqRef = useRef(0);
  const initialRenderRef = useRef(false);
  /** Natural size of the last finalized asset, per page index, for boost zoom compensation. */
  const lastNaturalSizeRef = useRef({ pageIndex: -1, width: 0, height: 0 });
  const initialFitPendingRef = useRef(true);
  const displayedAssetRef = useRef(/** @type {DisplayedAsset} */ ({ url: '', pageIndex: -1, pageNumber: 0 }));
  const pendingAssetRef = useRef(/** @type {(DisplayedAsset|null)} */ (null));
  const assetRetryRef = useRef({ key: '', count: 0 });
  const loadingOverlayTimerRef = useRef(/** @type {(number|null)} */ (null));
  const imageLoadedRef = useRef(false);
  const totalPageCountRef = useRef(Array.isArray(allPages) ? allPages.length : 0);

  const [displayedAsset, setDisplayedAsset] = useState(/** @type {DisplayedAsset} */ ({
    url: '',
    pageIndex: -1,
    pageNumber: 0,
  }));
  const [pendingAsset, setPendingAsset] = useState(/** @type {(DisplayedAsset|null)} */ (null));
  const [imageRevision, setImageRevision] = useState(0);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [assetFailed, setAssetFailed] = useState(false);
  const [transitionPending, setTransitionPending] = useState(false);
  const [blockingLoading, setBlockingLoading] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [canvasRenderSize, setCanvasRenderSize] = useState({
    width: 0,
    height: 0,
    pageIndex: -1,
    url: '',
  });
  const [naturalSize, setNaturalSize] = useState({
    width: 0,
    height: 0,
    pageIndex: -1,
    url: '',
  });

  useEffect(() => {
    displayedAssetRef.current = displayedAsset;
  }, [displayedAsset]);

  useEffect(() => {
    pendingAssetRef.current = pendingAsset;
  }, [pendingAsset]);

  useEffect(() => {
    imageLoadedRef.current = imageLoaded;
  }, [imageLoaded]);

  useEffect(() => {
    totalPageCountRef.current = Array.isArray(allPages) ? allPages.length : 0;
  }, [allPages]);

  /**
   * Reset the per-page blob-URL retry tracker after a successful load or when the target page changes.
   *
   * @returns {void}
   */
  const resetAssetRetry = useCallback(() => {
    assetRetryRef.current = { key: '', count: 0 };
  }, []);

  /**
   * @returns {void}
   */
  const clearLoadingOverlayTimer = useCallback(() => {
    const timerId = loadingOverlayTimerRef.current;
    if (!timerId) return;
    loadingOverlayTimerRef.current = null;
    try { window.clearTimeout(timerId); } catch {}
  }, []);

  /**
   * @param {number} pageIndex
   * @param {string} url
   * @returns {boolean}
   */
  const claimAssetRetry = useCallback((pageIndex, url) => {
    const normalizedUrl = String(url || '').trim();
    if (!isBlobAssetUrl(normalizedUrl)) return false;

    const key = `${Math.max(0, Number(pageIndex) || 0)}:${normalizedUrl}`;
    const current = assetRetryRef.current;
    if (current.key === key) {
      if (current.count >= 1) return false;
      assetRetryRef.current = { key, count: current.count + 1 };
      return true;
    }

    assetRetryRef.current = { key, count: 1 };
    return true;
  }, []);

  const normalizedRotation = ((Number(imageProperties?.rotation || 0) % 360) + 360) % 360;
  const normalizedCustomFitSizeLimits = useMemo(() => {
    const normalizeRequired = (value, fallback) => {
      const numeric = Math.round(Number(value));
      if (!Number.isFinite(numeric)) return fallback;
      return Math.max(1, Math.min(100, numeric));
    };
    const normalizeOptional = (value, max) => {
      if (value == null || String(value).trim?.() === '') return null;
      const numeric = Math.round(Number(value));
      if (!Number.isFinite(numeric)) return null;
      return Math.max(1, Math.min(max, numeric));
    };
    return {
      widthFactorPercent: normalizeRequired(customFitSizeLimits?.widthFactorPercent, 70),
      heightFactorPercent: normalizeOptional(customFitSizeLimits?.heightFactorPercent, 500),
      actualSizeFactorPercent: normalizeOptional(customFitSizeLimits?.actualSizeFactorPercent, 200),
    };
  }, [customFitSizeLimits]);

  /**
   * @param {*} limits
   * @returns {{ widthFactor:number, heightFactor:(number|null), actualSizeFactor:(number|null) }}
   */
  const resolveCustomFitOptions = useCallback((limits = normalizedCustomFitSizeLimits) => {
    const normalizedLimits = typeof limits === 'number'
      ? { ...normalizedCustomFitSizeLimits, widthFactorPercent: limits }
      : limits && typeof limits === 'object'
        ? limits
        : normalizedCustomFitSizeLimits;
    const widthPercent = Math.round(Number(normalizedLimits.widthFactorPercent));
    const safeWidthPercent = Number.isFinite(widthPercent) ? Math.max(1, Math.min(100, widthPercent)) : 70;

    const resolveOptionalFactor = (percent, max) => {
      if (percent == null) return null;
      const numeric = Math.round(Number(percent));
      if (!Number.isFinite(numeric)) return null;
      return Math.max(1, Math.min(max, numeric)) / 100;
    };

    return {
      widthFactor: safeWidthPercent / 100,
      heightFactor: resolveOptionalFactor(normalizedLimits.heightFactorPercent, 500),
      actualSizeFactor: resolveOptionalFactor(normalizedLimits.actualSizeFactorPercent, 200),
    };
  }, [normalizedCustomFitSizeLimits]);

  const fallbackRenderSize = useMemo(() => {
    const naturalSizeMatchesDisplayedAsset = naturalSize.pageIndex === displayedAsset.pageIndex
      && String(naturalSize.url || '') === String(displayedAsset.url || '');
    return normalizeSize({
      width: naturalSizeMatchesDisplayedAsset ? naturalSize.width : currentPage?.realWidth,
      height: naturalSizeMatchesDisplayedAsset ? naturalSize.height : currentPage?.realHeight,
    });
  }, [
    currentPage?.realHeight,
    currentPage?.realWidth,
    displayedAsset.pageIndex,
    displayedAsset.url,
    naturalSize.height,
    naturalSize.pageIndex,
    naturalSize.url,
    naturalSize.width,
  ]);

  const effectiveRenderSize = useMemo(() => {
    if (!isCanvasEnabled) return fallbackRenderSize;

    const canvasSizeMatchesDisplayedAsset = canvasRenderSize.pageIndex === displayedAsset.pageIndex
      && String(canvasRenderSize.url || '') === String(displayedAsset.url || '');
    if (canvasSizeMatchesDisplayedAsset && hasUsableSize(canvasRenderSize)) {
      return normalizeSize(canvasRenderSize);
    }

    const swapAxes = normalizedRotation === 90 || normalizedRotation === 270;
    const rotatedFallbackSize = swapAxes
      ? { width: fallbackRenderSize.height, height: fallbackRenderSize.width }
      : fallbackRenderSize;
    const boundedFallbackSize = clampRenderSurfaceSize(
      rotatedFallbackSize.width,
      rotatedFallbackSize.height
    );
    return {
      width: boundedFallbackSize.width,
      height: boundedFallbackSize.height,
    };
  }, [canvasRenderSize, displayedAsset.pageIndex, displayedAsset.url, fallbackRenderSize, isCanvasEnabled, normalizedRotation]);

  // Below 1 for a page shown with a larger raster than the one the free zoom refers to, so that it
  // gets sharper and not larger. Fit modes and actual size count the pixels of the raster shown.
  const keepsPageSize = !!pageTransform;
  // The overlay's and curtain's page B follows the zoom that page A is fitted to. It is the one
  // page given neither `pageTransform` nor `onRender`.
  const fitsSharedZoom = keepsPageSize || onRender !== NOOP;
  const zoomBaseWidth = keepsPageSize && zoomMode === 'CUSTOM'
    ? Number(zoomBaseWidths.get(setZoom)?.get(zoomBaseKeyOf(allPages, displayedAsset.pageIndex))) || 0
    : 0;
  const rasterScale = zoomBaseWidth > 0 && fallbackRenderSize.width > 0
    ? zoomBaseWidth / fallbackRenderSize.width
    : 1;

  // The base widths hold for one stretch of free zooming: a fit or actual size sets the shared zoom
  // from the rasters as they are now.
  useLayoutEffect(() => {
    if (zoomMode !== 'CUSTOM' || !currentPage) zoomBaseWidths.delete(setZoom);
  }, [currentPage, setZoom, zoomMode]);

  // Remember the width of a page as soon as it is shown in the free zoom: its raster may be replaced
  // while another page is shown. A raster that is already superseded is left to
  // `finalizeDisplayedAsset`, which sees both widths.
  useLayoutEffect(() => {
    if (!keepsPageSize || zoomMode !== 'CUSTOM' || !displayedAsset.url || !hasUsableSize(naturalSize)) return;
    if (naturalSize.pageIndex !== displayedAsset.pageIndex || naturalSize.url !== displayedAsset.url) return;
    if (getCurrentPage(allPages, displayedAsset.pageIndex + 1)?.fullSizeUrl !== displayedAsset.url) return;
    rememberZoomBaseWidth(setZoom, zoomBaseKeyOf(allPages, displayedAsset.pageIndex), naturalSize.width);
  }, [allPages, displayedAsset, keepsPageSize, naturalSize, setZoom, zoomMode]);

  // The zoom the page is shown at: the shared base zoom times the page's own pane zoom and its
  // raster scale. Only the size on screen follows it; everything that sets or reads the base zoom
  // keeps `zoom`.
  const displayZoom = useMemo(() => {
    const base = Number(zoom || 0);
    const own = Number(paneScale);
    if (!Number.isFinite(base) || base <= 0) return zoom;
    return (Number.isFinite(own) && own > 0 && own !== 1 ? base * own : base) * rasterScale;
  }, [paneScale, rasterScale, zoom]);

  const stageWidthPx = useMemo(() => {
    const width = Number(effectiveRenderSize.width || 0);
    const scale = Number(displayZoom || 0);
    if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(scale) || scale <= 0) return null;
    return Math.max(1, Math.round(width * scale * 1000) / 1000);
  }, [displayZoom, effectiveRenderSize.width]);

  const stageHeightPx = useMemo(() => {
    const height = Number(effectiveRenderSize.height || 0);
    const scale = Number(displayZoom || 0);
    if (!Number.isFinite(height) || height <= 0 || !Number.isFinite(scale) || scale <= 0) return null;
    return Math.max(1, Math.round(height * scale * 1000) / 1000);
  }, [displayZoom, effectiveRenderSize.height]);

  const stageStyle = useMemo(
    () => ({
      width: stageWidthPx ? `${stageWidthPx}px` : '100%',
      height: stageHeightPx ? `${stageHeightPx}px` : '100%',
      minWidth: '100%',
      minHeight: '100%',
      ...(surfaceTransform
        ? {
            transform: surfaceTransform,
            // The page sits at the stage's top-left, so its centre is half the scaled page size.
            transformOrigin: stageWidthPx && stageHeightPx
              ? `${stageWidthPx / 2}px ${stageHeightPx / 2}px`
              : '50% 50%',
            willChange: 'transform',
          }
        : null),
    }),
    [stageHeightPx, stageWidthPx, surfaceTransform]
  );

  useLayoutEffect(() => {
    setCanvasReady(false);
    setCanvasRenderSize({ width: 0, height: 0, pageIndex: -1, url: '' });
  }, [currentIndex, displayedAsset.url, isCanvasEnabled]);

  useEffect(() => {
    const pageIndex = Number(displayedAsset?.pageIndex);
    const url = String(displayedAsset?.url || '');
    if (pageIndex < 0 || !url) return undefined;

    pinPageAsset(pageIndex, 'full');
    return () => {
      unpinPageAsset(pageIndex, 'full');
    };
  }, [displayedAsset?.pageIndex, displayedAsset?.url, pinPageAsset, unpinPageAsset]);

  useEffect(() => {
    const pageIndex = Number(pendingAsset?.pageIndex);
    const url = String(pendingAsset?.url || '');
    if (pageIndex < 0 || !url) return undefined;

    pinPageAsset(pageIndex, 'full');
    return () => {
      unpinPageAsset(pageIndex, 'full');
    };
  }, [pendingAsset?.pageIndex, pendingAsset?.url, pinPageAsset, unpinPageAsset]);

  /**
   * @param {HTMLImageElement} image
   * @returns {void}
   */
  const drawImageOnCanvas = useCallback((image) => {
    const canvas = canvasRef.current;
    // The shared draw (utils/pageEditRaster.js): the multi-page print rasters an edited page that
    // is not on screen with the same function, so both show the same pixels.
    const size = drawPageSurface(canvas, image, {
      rotation: normalizedRotation,
      imageProperties,
      fallbackWidth: currentPage?.realWidth,
      fallbackHeight: currentPage?.realHeight,
    });
    if (!size) return;
    setCanvasRenderSize({
      width: size.width,
      height: size.height,
      pageIndex: displayedAssetRef.current.pageIndex,
      url: String(displayedAssetRef.current.url || image.currentSrc || image.src || ''),
    });
    setCanvasReady(true);
  }, [currentPage?.realHeight, currentPage?.realWidth, imageProperties, normalizedRotation]);

  /**
   * Returns the surface whose intrinsic size should drive fit calculations.
   * In edit mode that is the canvas; otherwise it is the visible image.
   *
   * @returns {(HTMLImageElement|HTMLCanvasElement|null)}
   */
  const getActiveRenderSurface = useCallback(() => {
    const canvas = canvasRef.current;
    if (isCanvasEnabled && canvas && canvas.width > 0 && canvas.height > 0) return canvas;

    const image = imgRef.current;
    if (image && image.complete) return image;

    return null;
  }, [isCanvasEnabled]);

  /**
   * @returns {void}
   */
  const fitToScreen = useCallback(() => {
    const surface = getActiveRenderSurface();
    if (!surface) return;
    calculateFitToScreenZoom(surface, renderViewportRef, setZoom);
  }, [getActiveRenderSurface, setZoom]);

  /**
   * @returns {void}
   */
  const fitToWidth = useCallback(() => {
    const surface = getActiveRenderSurface();
    if (!surface) return;
    calculateFitToWidthZoom(surface, renderViewportRef, setZoom);
  }, [getActiveRenderSurface, setZoom]);

  /**
   * @param {(*|number)=} limits Custom-fit limit object, or a legacy width-factor percent.
   * @returns {void}
   */
  const fitToCustomWidth = useCallback((limits = normalizedCustomFitSizeLimits) => {
    const surface = getActiveRenderSurface();
    if (!surface) return;
    calculateFitToWidthZoom(surface, renderViewportRef, setZoom, resolveCustomFitOptions(limits));
  }, [getActiveRenderSurface, normalizedCustomFitSizeLimits, resolveCustomFitOptions, setZoom]);

  /**
   * Apply sticky fit modes before a newly loaded page becomes visible. That avoids a one-frame jump
   * when two pages have the same proportions but different raster resolution.
   *
   * @param {{ width:number, height:number }} renderSize
   * @returns {void}
   */
  const applyFitZoomForKnownSize = useCallback((renderSize) => {
    if (!fitsSharedZoom) return;
    const size = normalizeSize(renderSize);
    if (!hasUsableSize(size)) return;

    const boundedSize = isCanvasEnabled
      ? clampRenderSurfaceSize(size.width, size.height)
      : size;
    const syntheticSurface = {
      width: boundedSize.width,
      height: boundedSize.height,
    };
    if (zoomMode === 'FIT_WIDTH') {
      calculateFitToWidthZoom(syntheticSurface, renderViewportRef, setZoom);
    } else if (zoomMode === 'FIT_CUSTOM') {
      calculateFitToWidthZoom(syntheticSurface, renderViewportRef, setZoom, resolveCustomFitOptions());
    } else if (zoomMode === 'FIT_PAGE') {
      calculateFitToScreenZoom(syntheticSurface, renderViewportRef, setZoom);
    }
  }, [fitsSharedZoom, isCanvasEnabled, resolveCustomFitOptions, setZoom, zoomMode]);

  /**
   * A free zoom (CUSTOM) is the user's own and is kept when a page is mounted again.
   *
   * @returns {void}
   */
  const applyInitialZoomMode = useCallback(() => {
    if (zoomMode === 'CUSTOM') return;
    if (!fitsSharedZoom) return;

    if (zoomMode === 'FIT_WIDTH') {
      fitToWidth();
      return;
    }

    if (zoomMode === 'FIT_CUSTOM') {
      fitToCustomWidth();
      return;
    }

    if (zoomMode === 'ACTUAL_SIZE') {
      setZoom(1);
      return;
    }

    fitToScreen();
  }, [fitToCustomWidth, fitToScreen, fitToWidth, fitsSharedZoom, setZoom, zoomMode]);

  /**
   * @param {React.MouseEvent<HTMLDivElement>} event
   * @returns {void}
   */
  const handleViewportDoubleClick = useCallback((event) => {
    if (typeof onToggleFitZoomMode !== 'function') return;
    event.preventDefault();
    event.stopPropagation();
    onToggleFitZoomMode();
  }, [onToggleFitZoomMode]);

  useEffect(() => {
    let cancelled = false;
    const requestId = requestSeqRef.current + 1;
    requestSeqRef.current = requestId;

    clearLoadingOverlayTimer();
    pinPageAsset(currentIndex, 'full');
    setAssetFailed(false);
    setPendingAsset(null);

    const beginTransition = () => {
      const expectedUrl = String(currentPage?.fullSizeUrl || '').trim();
      const displayedUrl = String(displayedAssetRef.current.url || '').trim();
      const targetAlreadyDisplayed = (
        displayedAssetRef.current.pageIndex === currentIndex
        && !!displayedUrl
        // A PDF resolution boost replaces the page URL without changing the page index. Treat that
        // as a real asset transition so the hidden preloader can load the new bitmap and recompute
        // sticky fit zoom from its larger natural size.
        && (!expectedUrl || displayedUrl === expectedUrl)
        && imageLoadedRef.current
      );
      if (targetAlreadyDisplayed) {
        setTransitionPending(false);
        setBlockingLoading(false);
        return;
      }

      setTransitionPending(true);
      setBlockingLoading(false);
      setImageLoaded(false);

      const delayMs = Math.max(0, Number(activeLoadingConfig?.render?.loadingOverlayDelayMs) || 0);
      if (delayMs <= 0) {
        setBlockingLoading(true);
        return;
      }

      const timerId = window.setTimeout(() => {
        if (cancelled || requestSeqRef.current !== requestId) return;
        const targetVisible = displayedAssetRef.current.pageIndex === currentIndex
          && !!String(displayedAssetRef.current.url || '')
          && imageLoadedRef.current;
        if (!targetVisible) setBlockingLoading(true);
      }, delayMs);
      loadingOverlayTimerRef.current = timerId;
    };

    if (!currentPage) {
      setTransitionPending(false);
      setBlockingLoading(false);
      setPendingAsset(null);
      setDisplayedAsset({ url: '', pageIndex: -1, pageNumber: 0 });
      setImageLoaded(false);
      setNaturalSize({ width: 0, height: 0, pageIndex: -1, url: '' });
      lastNaturalSizeRef.current = { pageIndex: -1, width: 0, height: 0 };
      return () => {
        cancelled = true;
        clearLoadingOverlayTimer();
        unpinPageAsset(currentIndex, 'full');
      };
    }

    if (currentPageStatus === -1 || currentFullStatus === -1) {
      setTransitionPending(false);
      setBlockingLoading(false);
      setPendingAsset(null);
      setDisplayedAsset({ url: '', pageIndex: currentIndex, pageNumber });
      setImageLoaded(false);
      setAssetFailed(true);
      return () => {
        cancelled = true;
        clearLoadingOverlayTimer();
        unpinPageAsset(currentIndex, 'full');
      };
    }

    beginTransition();

    void ensurePageAsset(currentIndex, 'full', { priority: 'critical' })
      .then((url) => {
        if (cancelled || requestSeqRef.current !== requestId) return;
        if (!url) {
          clearLoadingOverlayTimer();
          setTransitionPending(false);
          setBlockingLoading(false);
          setPendingAsset(null);
          setDisplayedAsset({ url: '', pageIndex: currentIndex, pageNumber });
          setImageLoaded(false);
          setAssetFailed(true);
          return;
        }

        touchPageAsset(currentIndex, 'full');

        const alreadyDisplayed =
          displayedAssetRef.current.url === url
          && displayedAssetRef.current.pageIndex === currentIndex;

        if (alreadyDisplayed) {
          clearLoadingOverlayTimer();
          setTransitionPending(false);
          setBlockingLoading(false);
          setPendingAsset(null);
          setImageLoaded(true);
          setAssetFailed(false);
        } else {
          setPendingAsset({ url, pageIndex: currentIndex, pageNumber });
          setImageLoaded(false);
          setAssetFailed(false);
        }

        const lookBehind = Math.max(0, Number(activeLoadingConfig?.render?.lookBehindPageCount) || 0);
        const lookAhead = Math.max(0, Number(activeLoadingConfig?.render?.lookAheadPageCount) || 0);
        for (let i = 1; i <= lookBehind; i += 1) {
          const idx = currentIndex - i;
          if (idx >= 0) void ensurePageAsset(idx, 'full', { priority: 'low' }).catch(() => {});
        }
        for (let i = 1; i <= lookAhead; i += 1) {
          const idx = currentIndex + i;
          if (idx < totalPageCountRef.current) void ensurePageAsset(idx, 'full', { priority: 'low' }).catch(() => {});
        }
      })
      .catch((error) => {
        if (cancelled || requestSeqRef.current !== requestId) return;
        logger.error('Failed to request current page asset', {
          pageNumber,
          error: String(error?.message || error),
        });
        clearLoadingOverlayTimer();
        setTransitionPending(false);
        setBlockingLoading(false);
        setPendingAsset(null);
        setDisplayedAsset({ url: '', pageIndex: currentIndex, pageNumber });
        setImageLoaded(false);
        setAssetFailed(true);
      });

    return () => {
      cancelled = true;
      clearLoadingOverlayTimer();
      unpinPageAsset(currentIndex, 'full');
    };
  }, [
    activeLoadingConfig?.render?.loadingOverlayDelayMs,
    activeLoadingConfig?.render?.lookAheadPageCount,
    activeLoadingConfig?.render?.lookBehindPageCount,
    clearLoadingOverlayTimer,
    currentFullStatus,
    currentIndex,
    currentPage,
    currentPageStatus,
    currentSourceKey,
    ensurePageAsset,
    pageNumber,
    pinPageAsset,
    touchPageAsset,
    unpinPageAsset,
  ]);

  useEffect(() => {
    if (!forceRender) return;
    if (isCanvasEnabled && imgRef.current?.complete) {
      drawImageOnCanvas(imgRef.current);
      onRender();
      return;
    }
    setImageRevision((prev) => prev + 1);
  }, [drawImageOnCanvas, forceRender, isCanvasEnabled, onRender]);

  useLayoutEffect(() => {
    if (!isCanvasEnabled || !imageLoaded || !imgRef.current?.complete) return;
    drawImageOnCanvas(imgRef.current);

    if (!initialRenderRef.current) {
      initialRenderRef.current = true;
      initialRenderDone();
    }

    onRender();

    if (initialFitPendingRef.current) {
      initialFitPendingRef.current = false;
      applyInitialZoomMode();
    }
  }, [applyInitialZoomMode, drawImageOnCanvas, imageLoaded, imageProperties, initialRenderDone, isCanvasEnabled, onRender, displayedAsset.url]);

  /**
   * @param {HTMLImageElement} image
   * @param {{ pageIndex:number, pageNumber:number }} target
   * @returns {void}
   */
  const finalizeDisplayedAsset = useCallback((image, target) => {
    const nextSize = normalizeSize({
      width: Number(image?.naturalWidth || currentPage?.realWidth || 0),
      height: Number(image?.naturalHeight || currentPage?.realHeight || 0),
    });
    const nextLayoutSize = isCanvasEnabled && (normalizedRotation === 90 || normalizedRotation === 270)
      ? { width: nextSize.height, height: nextSize.width }
      : nextSize;

    clearLoadingOverlayTimer();
    // A resolution boost replaces the raster of the SAME page with a larger one. In the free CUSTOM
    // zoom mode the zoom factor is relative to raster pixels, so keep the on-screen size by
    // remembering the width it referred to (`rasterScale`); the page then gets sharper instead of
    // larger, and the page in the other pane keeps its size. The overlay and curtain views scale
    // the shared zoom down instead. Fit modes are recomputed at the end, and ACTUAL_SIZE means
    // raster pixels by definition.
    const previousNatural = lastNaturalSizeRef.current;
    if (
      zoomMode === 'CUSTOM'
      && previousNatural.pageIndex === target.pageIndex
      && previousNatural.width > 0
      && nextSize.width > 0
      && Math.abs(previousNatural.width - nextSize.width) > 1
    ) {
      if (keepsPageSize) {
        rememberZoomBaseWidth(setZoom, zoomBaseKeyOf(allPages, target.pageIndex), previousNatural.width);
      } else {
        const ratio = previousNatural.width / nextSize.width;
        const currentZoom = Number(zoom) || 0;
        if (currentZoom > 0 && Number.isFinite(ratio) && ratio > 0) {
          setZoom(currentZoom * ratio);
          rescaleZoomBaseWidth(setZoom, zoomBaseKeyOf(allPages, target.pageIndex), ratio);
        }
      }
    }
    lastNaturalSizeRef.current = { pageIndex: target.pageIndex, width: nextSize.width, height: nextSize.height };
    setDisplayedAsset({
      url: String(image?.currentSrc || image?.src || ''),
      pageIndex: target.pageIndex,
      pageNumber: target.pageNumber,
    });
    setPendingAsset(null);
    setTransitionPending(false);
    setBlockingLoading(false);
    setNaturalSize({
      ...nextSize,
      pageIndex: target.pageIndex,
      url: String(image?.currentSrc || image?.src || ''),
    });
    setImageLoaded(true);
    setAssetFailed(false);
    resetAssetRetry();
    touchPageAsset(target.pageIndex, 'full');

    if (!isCanvasEnabled) {
      if (!initialRenderRef.current) {
        initialRenderRef.current = true;
        initialRenderDone();
      }

      onRender();

      if (initialFitPendingRef.current) {
        initialFitPendingRef.current = false;
        applyInitialZoomMode();
      }
    }
    // Last: the fits above measure the image that is still mounted, which is the page left. The new
    // page then has its final size in the same commit that shows it.
    applyFitZoomForKnownSize(nextLayoutSize);
  }, [
    allPages,
    applyInitialZoomMode,
    clearLoadingOverlayTimer,
    currentPage?.realHeight,
    currentPage?.realWidth,
    initialRenderDone,
    isCanvasEnabled,
    keepsPageSize,
    normalizedRotation,
    onRender,
    applyFitZoomForKnownSize,
    touchPageAsset,
    resetAssetRetry,
    setZoom,
    zoom,
    zoomMode,
  ]);

  /**
   * @param {*} event
   * @returns {void}
   */
  const handleVisibleImageLoad = useCallback((event) => {
    const image = event?.currentTarget;
    if (!(image instanceof HTMLImageElement)) return;

    const nextSize = normalizeSize({
      width: Number(image.naturalWidth || currentPage?.realWidth || 0),
      height: Number(image.naturalHeight || currentPage?.realHeight || 0),
    });

    setNaturalSize({
      ...nextSize,
      pageIndex: displayedAssetRef.current.pageIndex,
      url: String(image.currentSrc || image.src || ''),
    });
    setImageLoaded(true);
    resetAssetRetry();
    touchPageAsset(displayedAssetRef.current.pageIndex, 'full');

    if (displayedAssetRef.current.pageIndex === currentIndex) {
      clearLoadingOverlayTimer();
      setPendingAsset(null);
      setTransitionPending(false);
      setBlockingLoading(false);
      setAssetFailed(false);
    }

    if (!isCanvasEnabled) {
      if (!initialRenderRef.current) {
        initialRenderRef.current = true;
        initialRenderDone();
      }

      onRender();

      if (initialFitPendingRef.current) {
        initialFitPendingRef.current = false;
        applyInitialZoomMode();
      }
    }
  }, [
    applyInitialZoomMode,
    clearLoadingOverlayTimer,
    currentIndex,
    currentPage?.realHeight,
    currentPage?.realWidth,
    initialRenderDone,
    isCanvasEnabled,
    onRender,
    touchPageAsset,
    resetAssetRetry,
  ]);

  /**
   * @param {*} event
   * @param {(DisplayedAsset|null)=} targetOverride
   * @returns {void}
   */
  const handlePendingImageLoad = useCallback((event, targetOverride = null) => {
    const image = event?.currentTarget;
    const target = targetOverride || pendingAssetRef.current;
    if (!(image instanceof HTMLImageElement) || !target) return;

    const imageUrl = String(image.currentSrc || image.src || '');
    if (!imageUrl || imageUrl !== String(target.url || '')) return;

    finalizeDisplayedAsset(image, target);
  }, [finalizeDisplayedAsset]);

  useLayoutEffect(() => {
    const target = pendingAsset;
    const image = pendingImgRef.current;
    if (!target || !(image instanceof HTMLImageElement)) return;
    const imageUrl = String(image.currentSrc || image.src || '');
    if (!image.complete || Number(image.naturalWidth || 0) <= 0 || imageUrl !== String(target.url || '')) return;
    finalizeDisplayedAsset(image, target);
  }, [finalizeDisplayedAsset, pendingAsset]);

  /**
   * @param {{ pageIndex:number, pageNumber:number }} target
   * @param {string} failedUrl
   * @param {boolean} preserveDisplayedAsset
   * @returns {Promise<boolean>}
   */
  const recoverPageAsset = useCallback(async (target, failedUrl, preserveDisplayedAsset) => {
    const normalizedFailedUrl = String(failedUrl || '').trim();
    if (!claimAssetRetry(target.pageIndex, normalizedFailedUrl)) return false;

    const requestId = requestSeqRef.current;
    try {
      const nextUrl = await ensurePageAsset(target.pageIndex, 'full', {
        priority: 'critical',
        forceRefresh: true,
      });

      if (requestSeqRef.current !== requestId) return true;
      if (!nextUrl || !String(nextUrl || '').trim() || nextUrl === normalizedFailedUrl) return false;

      if (!preserveDisplayedAsset) {
        setDisplayedAsset({ url: '', pageIndex: target.pageIndex, pageNumber: target.pageNumber });
      }
      setTransitionPending(true);
      if (!preserveDisplayedAsset) setBlockingLoading(true);
      setPendingAsset({ url: nextUrl, pageIndex: target.pageIndex, pageNumber: target.pageNumber });
      setImageLoaded(false);
      setAssetFailed(false);
      touchPageAsset(target.pageIndex, 'full');
      return true;
    } catch (error) {
      if (requestSeqRef.current === requestId) {
        logger.warn('Retrying page asset after image load failure failed', {
          pageNumber: target.pageNumber,
          pageIndex: target.pageIndex,
          error: String(error?.message || error),
        });
      }
      return requestSeqRef.current !== requestId;
    }
  }, [claimAssetRetry, ensurePageAsset, touchPageAsset]);

  /**
   * @param {*} event
   * @param {(DisplayedAsset|null)=} targetOverride
   * @returns {void}
   */
  const handlePendingImageError = useCallback((event, targetOverride = null) => {
    const image = event?.currentTarget;
    const target = targetOverride || pendingAssetRef.current;
    const imageUrl = String(image?.currentSrc || image?.src || '');
    const targetUrl = String(target?.url || '');

    if (!target || !imageUrl || imageUrl !== targetUrl) return;

    logger.error('Pending page image failed to load', {
      pageNumber: target.pageNumber || pageNumber,
      url: imageUrl,
    });

    clearLoadingOverlayTimer();
    setPendingAsset(null);
    setTransitionPending(false);
    setBlockingLoading(false);
    void recoverPageAsset(target, imageUrl, true).then((recovered) => {
      if (recovered) return;
      setDisplayedAsset({ url: '', pageIndex: currentIndex, pageNumber });
      setImageLoaded(false);
      setAssetFailed(true);
    });
  }, [clearLoadingOverlayTimer, currentIndex, pageNumber, recoverPageAsset]);

  /**
   * @returns {void}
   */
  const handleVisibleImageError = useCallback((event) => {
    const imageUrl = String(event?.currentTarget?.currentSrc || event?.currentTarget?.src || '');
    const activeAsset = displayedAssetRef.current;
    const activeUrl = String(activeAsset.url || '');
    if (!imageUrl || imageUrl !== activeUrl) return;

    logger.error('Active page image failed to load', {
      pageNumber: activeAsset.pageNumber || pageNumber,
      url: activeUrl,
    });

    clearLoadingOverlayTimer();
    setTransitionPending(false);
    setBlockingLoading(false);
    setDisplayedAsset({ url: '', pageIndex: currentIndex, pageNumber });
    setImageLoaded(false);
    void recoverPageAsset({
      pageIndex: Math.max(0, Number(activeAsset.pageIndex) || 0),
      pageNumber: activeAsset.pageNumber || pageNumber,
    }, activeUrl, false).then((recovered) => {
      if (recovered) return;
      setAssetFailed(true);
    });
  }, [clearLoadingOverlayTimer, currentIndex, pageNumber, recoverPageAsset]);

  const displayedPageNumber = Math.max(0, Number(displayedAsset.pageNumber) || 0);
  const showErrorState = assetFailed || currentPageStatus === -1 || currentFullStatus === -1;

  useEffect(() => {
    onDisplayStateChange({
      requestedPageNumber: Math.max(1, Number(pageNumber) || 1),
      displayedPageNumber,
      pending: !!transitionPending,
      blockingLoading: !!blockingLoading,
      hasError: !!showErrorState,
    });
  }, [blockingLoading, displayedPageNumber, onDisplayStateChange, pageNumber, showErrorState, transitionPending]);

  // No object at all for an unedited session: the provider then returns the source pages as before.
  const printEditOptions = useMemo(
    () => (pageEdits && pageEdits.size > 0 ? { pageEdits, zoom } : undefined),
    [pageEdits, zoom]
  );

  const imperativeHandle = useMemo(() => ({
    updateImageSourceAndFit() {
      if (imgRef.current?.complete) {
        if (isCanvasEnabled) drawImageOnCanvas(imgRef.current);
        fitToScreen();
      } else {
        setImageRevision((prev) => prev + 1);
      }
    },
    getActiveCanvas() {
      return isCanvasEnabled ? canvasRef.current : imgRef.current;
    },
    /** True when the requested page failed to load and is not on screen: print gives a stand-in sheet. */
    isPageUnavailable() {
      return showErrorState && !(displayedAsset.pageIndex === currentIndex && displayedAsset.url && imageLoaded);
    },
    getPrintableSurface() {
      // During a page switch the previous page is still on screen; it must not be printed as this one.
      if (displayedAsset.url && displayedAsset.pageIndex !== currentIndex) return null;
      const node = isCanvasEnabled ? canvasRef.current : imgRef.current;
      // After a resolution boost the old raster stays on screen until the new one has loaded, but its
      // address may already be released and cannot be read again. Hand out the decoded image instead.
      const isReleasedImage = !isCanvasEnabled && !!node?.complete && node.naturalWidth > 0
        && displayedAsset.url !== currentPage?.fullSizeUrl
        && !isTrackedObjectUrl(displayedAsset.url);
      return node && (isReleasedImage || (pageTransform && !isIdentityCompareTransform(pageTransform)))
        ? composePagePrintCanvas(node, pageTransform, zoom) : node;
    },
    fitToScreen() {
      fitToScreen();
    },
    fitToWidth() {
      fitToWidth();
    },
    fitToCustomWidth(limits) {
      fitToCustomWidth(limits);
    },
    zoomIn() {
      handleZoomIn(setZoom);
    },
    zoomOut() {
      handleZoomOut(setZoom);
    },
    forceRender() {
      if (isCanvasEnabled && imgRef.current?.complete) {
        drawImageOnCanvas(imgRef.current);
        onRender();
      } else {
        setImageRevision((prev) => prev + 1);
      }
    },
    // The returned URLs are leased: the caller owns them and must call
    // releasePrintableDataUrls(urls) when done, or the blobs stay pinned.
    // Edited pages come back as rasters with their edits (ViewerProvider.getPrintablePageUrls),
    // unless the caller asks for the source pages with `{ includePageEdits: false }`. The caller's
    // `signal` stops the collection between pages.
    async getAllPrintableDataUrls(pageIndexes, options) {
      return getPrintablePageUrls(pageIndexes, { ...(options?.includePageEdits === false ? {} : printEditOptions), signal: options?.signal });
    },
    releasePrintableDataUrls(urls) {
      if (typeof releasePrintablePageUrls === 'function') releasePrintablePageUrls(urls);
    },
    leasePrintablePageUrl(url) {
      if (typeof leasePrintablePageUrl === 'function') leasePrintablePageUrl(url);
    },
    // Backward-compatible alias for older print callers; prefer getAllPrintableDataUrls().
    // Same lease contract: the caller must call releasePrintableDataUrls(urls) when done.
    async exportAllPagesAsDataUrls(pageIndexes, options) {
      return getPrintablePageUrls(pageIndexes, { ...(options?.includePageEdits === false ? {} : printEditOptions), signal: options?.signal });
    },
  }), [
    currentIndex,
    currentPage?.fullSizeUrl,
    displayedAsset.pageIndex,
    displayedAsset.url,
    drawImageOnCanvas,
    fitToScreen,
    fitToCustomWidth,
    fitToWidth,
    getPrintablePageUrls,
    releasePrintablePageUrls,
    leasePrintablePageUrl,
    imageLoaded,
    isCanvasEnabled,
    onRender,
    pageTransform,
    printEditOptions,
    setZoom,
    showErrorState,
    zoom,
  ]);

  useImperativeHandle(ref, () => imperativeHandle, [imperativeHandle]);

  const displayedUrl = displayedAsset.url;

  // OCR outcome of the displayed page (empty map while neither ocr.enabled nor
  // pdfTextLayer.enabled is the literal true, so nothing below mounts on the default code path). The page's status is shown by the toolbar's
  // search button (DocumentToolbar/OcrSearchBar.jsx, utils/ocrStatus.js).
  const displayedPage = (Array.isArray(allPages) && allPages[displayedAsset.pageIndex]) || null;
  const displayedPageKey = displayedPage ? ocrPageKeyOf(displayedPage) : '';
  const ocrEntry = displayedPageKey && ocrPages ? ocrPages[displayedPageKey] || null : null;
  const isRequestedAssetVisible = displayedAsset.pageIndex === currentIndex && !!displayedUrl && !!imageLoaded;

  useEffect(() => {
    if (!isRequestedAssetVisible) return;
    clearLoadingOverlayTimer();
    if (blockingLoading) setBlockingLoading(false);
    if (transitionPending) setTransitionPending(false);
  }, [blockingLoading, clearLoadingOverlayTimer, isRequestedAssetVisible, transitionPending]);

  const hideDisplayedSurface = !!blockingLoading && displayedAsset.pageIndex !== currentIndex;
  const showLoadingOverlay = !showErrorState && !isRequestedAssetVisible && !!blockingLoading;
  const hiddenImageStyle = isCanvasEnabled && canvasReady
    ? {
        visibility: 'hidden',
        opacity: 0,
        pointerEvents: 'none',
      }
    : {
        visibility: 'visible',
      };

  useEffect(() => {
    resetAssetRetry();
  }, [currentIndex, currentSourceKey, resetAssetRetry]);

  useEffect(() => () => {
    clearLoadingOverlayTimer();
  }, [clearLoadingOverlayTimer]);

  // No text layer while two pages are compared (`ocrSuspended`, set by the viewer): the panes
  // and the overlay and curtain views show the pages only.
  const ocrLayerVisible = !ocrSuspended && !!displayedUrl && !hideDisplayedSurface && !showErrorState
    && ocrEntry?.status === 'done'
    && Number(effectiveRenderSize.width) > 0 && Number(effectiveRenderSize.height) > 0;

  return (
    <div
      ref={renderViewportRef}
      className="document-render-viewport"
      onDoubleClick={handleViewportDoubleClick}
    >
      <div className="document-render-container" style={stageStyle}>
        {displayedUrl && !hideDisplayedSurface && (
          <ImageRenderer
            key={`${displayedAsset.pageIndex}:${imageRevision}:${displayedUrl}`}
            ref={imgRef}
            src={displayedUrl}
            zoom={displayZoom}
            pageNumber={displayedAsset.pageNumber || pageNumber}
            style={hiddenImageStyle}
            onLoad={handleVisibleImageLoad}
            onError={handleVisibleImageError}
            draggable={false}
          />
        )}

        {pendingAsset?.url && pendingAsset.url !== displayedUrl && (
          <img
            key={`${pendingAsset.pageIndex}:${pendingAsset.url}`}
            ref={pendingImgRef}
            src={pendingAsset.url}
            alt=""
            aria-hidden="true"
            decoding="async"
            style={{ display: 'none' }}
            onLoad={(event) => handlePendingImageLoad(event, pendingAsset)}
            onError={(event) => handlePendingImageError(event, pendingAsset)}
          />
        )}

        {isCanvasEnabled && !!displayedUrl && !hideDisplayedSurface && !showErrorState && (
          <CanvasRenderer
            ref={canvasRef}
            naturalWidth={effectiveRenderSize.width || currentPage?.realWidth || 0}
            naturalHeight={effectiveRenderSize.height || currentPage?.realHeight || 0}
            zoom={displayZoom}
            pageNumber={displayedAsset.pageNumber || pageNumber}
          />
        )}

        {ocrLayerVisible && (
          <OcrTextLayer
            outcome={ocrEntry}
            renderWidth={effectiveRenderSize.width}
            renderHeight={effectiveRenderSize.height}
            zoom={displayZoom}
            rotation={normalizedRotation}
            pageNumber={displayedAsset.pageNumber || pageNumber}
            pageKey={displayedPageKey}
            search={ocrSearch || null}
            label={ocrEntry.source === 'pdf-text'
              ? t('ocr.pdfTextLayerLabel', { page: displayedAsset.pageNumber || pageNumber, defaultValue: "The page's own text, page {page}" })
              : t('ocr.textLayerLabel', { page: displayedAsset.pageNumber || pageNumber, defaultValue: 'Recognised text, page {page}' })}
          />
        )}
      </div>

      {showErrorState && (
        <div className="document-render-status-overlay error-state">
          <LoadingMessage pageStatus={-1} className="document-render-loading-message" />
        </div>
      )}

      {!showErrorState && showLoadingOverlay && (
        <div className="document-render-status-overlay">
          <LoadingMessage
            pageStatus={0}
            className="document-render-loading-message"
            loadingText={t('viewer.loadingPagesWait', { defaultValue: 'Loading pages… Please wait.' })}
          />
        </div>
      )}
    </div>
  );
});

DocumentRender.displayName = 'DocumentRender';

export default DocumentRender;
