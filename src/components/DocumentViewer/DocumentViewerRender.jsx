// File: src/components/DocumentViewer/DocumentViewerRender.jsx
/**
 * File: src/components/DocumentViewer/DocumentViewerRender.jsx
 *
 * OpenDocViewer — Main Viewer Rendering Wrapper
 *
 * PURPOSE
 *   Render the primary document pane (and optional comparison pane) by delegating
 *   all heavy lifting to <DocumentRender />. This wrapper keeps layout decisions
 *   and prop wiring in one place so the parent viewer stays clean.
 *
 * ACCESSIBILITY
 *   - The actual canvas/img elements are labeled and handled inside <DocumentRender />.
 *   - This wrapper simply provides a flexible container layout.
 *
 * DESIGN NOTES / GOTCHAS
 *   - Base zoom remains global/shared. Each page also has a transform of its own
 *     (utils/compareTransform.js, docs-src/compare-transform.md). This viewer is handed its
 *     ordinary view of it: the page's pane zoom as `scale`, its pane rotation as `rotation`,
 *     and no offset (the offset belongs to the overlay and curtain views, which also have a
 *     rotation of their own).
 *   - The pane zoom (compare mode only, see below) multiplies the size the page is laid out at
 *     (DocumentRender's `paneScale`),
 *     so the pane scrolls over the whole zoomed page. Only a fine angle is a CSS transform on
 *     the page stage. The pane's zone changes them: its zoom buttons step the pane zoom by 0.1
 *     (10 %), its rotation buttons turn the page by 90°.
 *   - The pane zoom is compare mode's. With one page shown the zone has no zoom buttons and the
 *     page is laid out at the shared zoom alone, whatever pane zoom it was given while compared.
 *   - Dragging a page always scrolls its pane, and Ctrl+wheel changes the shared zoom.
 *   - Each pane frame says which way its page is turned in `data-odv-page-rotation` (degrees,
 *     0 to below 360): the ordinary viewer has no other read-out of the rotation.
 *   - Sticky fit modes are still honored after each pane renders.
 *   - Per-pane floating zoom controls are rendered above the pane viewport so the
 *     scrollable document surface never overlaps the controls.
 *   - Each pane has an image button at its top-left corner: under the pane marker ring in
 *     compare mode, alone otherwise. It opens the floating image panel (ImageAdjustPanel.jsx)
 *     for that pane's page. One panel is open at a time; the other pane's button points the
 *     open panel at that pane, and the same button closes it. The button belongs to the
 *     fine-tuning capability (`isFineTuneEnabled`): with it off there is none.
 *   - The same zone ends with the page's resolution control, on a PDF page only
 *     (utils/pdfResolutionBoost.js), and with the reset of the page's rotation and image (and of its
 *     own zoom in compare mode, where the zone has one).
 */

import React, { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import DocumentRender from '../DocumentRender.jsx';
import CompareZoomOverlay from './CompareZoomOverlay.jsx';
import ImageAdjustPanel from './ImageAdjustPanel.jsx';
import ViewerContext from '../../contexts/viewerContext.js';
import { IDENTITY_COMPARE_TRANSFORM, buildCompareTransformCss, isIdentityCompareTransform } from '../../utils/compareTransform.js';
import { hasImageAdjustment, needsCanvas } from '../../utils/imageAdjustments.js';
import { readPdfResolutionBoostStatus } from '../../utils/pdfResolutionBoost.js';
import { isFineTuneEnabled } from '../../utils/runtimeConfig.js';
import { hasActiveModalDialog, isEditableTarget } from './hooks/useViewerEffects.js';
import { bundleDocumentHasMetadata } from '../../utils/documentMetadata.js';
import KeyTips from '../KeyTips.jsx';
import ReadAloudContext from '../../contexts/readAloudContext.js';
import ReadAloudMenuItem from '../ReadAloudMenuItem.jsx';

/**
 * @typedef {'primary'|'compare'} ViewerPaneKey
 */

/**
 * @typedef {Object} ViewerContextMenuState
 * @property {number} x
 * @property {number} y
 * @property {number} originalIndex
 * @property {number} documentNumber
 * @property {number} totalDocuments
 * @property {(string|undefined)} [documentId]
 * @property {ViewerPaneKey} pane
 */

/**
 * A page turn made at the scroll edge: where the page turned to is placed, and which page that is
 * (null until the pane's page number has changed).
 * @typedef {Object} EdgeScrollTurn
 * @property {('top'|'bottom')} position
 * @property {(number|null)} page
 */

/**
 * @param {Array<any>} allPages
 * @param {number} originalPageNumber
 * @returns {{ originalIndex:number, documentNumber:number, totalDocuments:number, documentId:(string|undefined) } | null}
 */
function getPageSelectionContext(allPages, originalPageNumber) {
  const safePageNumber = Math.max(1, Math.floor(Number(originalPageNumber) || 0));
  const page = Array.isArray(allPages) ? (allPages[safePageNumber - 1] || null) : null;
  if (!page) return null;

  return {
    originalIndex: safePageNumber - 1,
    documentNumber: Math.max(1, Number(page?.documentNumber) || 1),
    totalDocuments: Math.max(1, Number(page?.totalDocuments) || 1),
    documentId: String(page?.documentId || '').trim() || undefined,
  };
}

const EDGE_SCROLL_DIRECTION_PREVIOUS = 'previous';
const EDGE_SCROLL_DIRECTION_NEXT = 'next';
const PAN_POINTER_MOVE_THRESHOLD_PX = 3;

/**
 * @param {*} target
 * @returns {boolean}
 */
function isPaneInteractiveTarget(target) {
  if (!(target instanceof Element)) return false;
  // OCR words (components/OcrTextLayer.jsx) are selectable text: a drag that starts on one
  // must select, not pan.
  return !!target.closest(
    '.compare-zoom-zone, .odv-pane-selector, button, output, input, textarea, select, [contenteditable="true"], [data-odv-shortcuts="off"], [data-odv-allow-native-contextmenu="true"], .ocr-text-layer-word'
  );
}

/**
 * @param {(HTMLElement|null)} viewport
 * @returns {boolean}
 */
function isPannableViewport(viewport) {
  if (!(viewport instanceof HTMLElement)) return false;
  return viewport.scrollWidth > viewport.clientWidth + 1
    || viewport.scrollHeight > viewport.clientHeight + 1;
}

/**
 * @param {*} event
 * @param {(HTMLElement|null)} viewport
 * @returns {boolean}
 */
function isPointerOnViewportScrollbar(event, viewport) {
  if (!(viewport instanceof HTMLElement)) return false;
  const rect = viewport.getBoundingClientRect();
  const verticalScrollbarWidth = Math.max(0, viewport.offsetWidth - viewport.clientWidth);
  const horizontalScrollbarHeight = Math.max(0, viewport.offsetHeight - viewport.clientHeight);
  const clientX = Number(event?.clientX) || 0;
  const clientY = Number(event?.clientY) || 0;

  const onVerticalScrollbar = verticalScrollbarWidth > 0
    && clientX >= rect.right - verticalScrollbarWidth
    && clientX <= rect.right
    && clientY >= rect.top
    && clientY <= rect.bottom - horizontalScrollbarHeight;
  const onHorizontalScrollbar = horizontalScrollbarHeight > 0
    && clientY >= rect.bottom - horizontalScrollbarHeight
    && clientY <= rect.bottom
    && clientX >= rect.left
    && clientX <= rect.right - verticalScrollbarWidth;

  return onVerticalScrollbar || onHorizontalScrollbar;
}

/**
 * @param {WheelEvent|React.WheelEvent} event
 * @param {HTMLElement} viewport
 * @returns {number}
 */
function getWheelDeltaYPx(event, viewport) {
  const raw = Number(event?.deltaY || 0);
  if (!Number.isFinite(raw) || raw === 0) return 0;
  if (event?.deltaMode === 1) return raw * 48;
  if (event?.deltaMode === 2) return raw * Math.max(1, Number(viewport?.clientHeight) || 1);
  return raw;
}

/**
 * @param {HTMLElement} viewport
 * @returns {boolean}
 */
function isAtScrollTop(viewport) {
  return Number(viewport?.scrollTop || 0) <= 1;
}

/**
 * @param {HTMLElement} viewport
 * @returns {boolean}
 */
function isAtScrollBottom(viewport) {
  const scrollTop = Number(viewport?.scrollTop || 0);
  const clientHeight = Number(viewport?.clientHeight || 0);
  const scrollHeight = Number(viewport?.scrollHeight || 0);
  return scrollTop + clientHeight >= scrollHeight - 1;
}

/**
 * @param {*} event
 * @returns {void}
 */
function preventDefaultIfCancelable(event) {
  if (typeof event?.preventDefault !== 'function') return;
  if (event?.cancelable === false) return;
  event.preventDefault();
}

/**
 * DocumentViewerRender
 * Renders the main document pane and, if enabled, a comparison pane.
 *
 * @param {Object} props
 * @param {number} props.pageNumber
 * @param {number} props.zoom
 * @param {SetNumberState} props.setZoom
 * @param {boolean} props.isComparing
 * @param {ViewerPaneKey=} props.activePane
 * @param {ViewerPaneKey=} props.effectivePane
 * @param {function(ViewerPaneKey): void=} props.onSetActivePane
 * @param {{ rotation:number, brightness:number, contrast:number, grayscale:number, invert:boolean }} props.primaryImageProperties
 * @param {{ rotation:number, brightness:number, contrast:number, grayscale:number, invert:boolean }} props.compareImageProperties
 * @param {RefLike} props.documentRenderRef
 * @param {(number|null)} props.comparePageNumber
 * @param {number} props.primaryVisiblePageNumber
 * @param {(number|null)} props.compareVisiblePageNumber
 * @param {number} props.totalVisiblePages
 * @param {RefLike} props.compareRef
 * @param {Array} props.allPages
 * @param {'FIT_PAGE'|'FIT_WIDTH'|'FIT_CUSTOM'|'ACTUAL_SIZE'|'CUSTOM'} [props.zoomMode='CUSTOM']
 * @param {{ widthFactorPercent:number, heightFactorPercent:(number|null), actualSizeFactorPercent:(number|null) }=} props.customFitSizeLimits
 * @param {function(): void=} props.onToggleFitZoomMode
 * @param {{ enabled:boolean, thresholdPx:number, quietMs:number, decayMs:number }=} props.edgeScrollPageTurnConfig
 * @param {function(ViewerPaneKey): void=} props.onEdgeScrollPreviousPage
 * @param {function(ViewerPaneKey): void=} props.onEdgeScrollNextPage
 * @param {number} props.postZoomLeft
 * @param {number} props.postZoomRight
 * @param {function(number): void} props.bumpPostZoomLeft
 * @param {function(number): void} props.bumpPostZoomRight
 * @param {Object=} props.compareImageHandlers Image adjustment handlers for the per-page compare
 *   panels (hooks/usePaneImageAdjustments.js).
 * @param {function(Object): void=} props.onPrimaryDisplayStateChange
 * @param {boolean=} props.selectionPanelEnabled
 * @param {function(number): boolean=} props.onHidePageFromSelection
 * @param {function(number): boolean=} props.onHideDocumentFromSelection
 * @param {function(number): boolean=} [props.onOpenDocumentMetadata]
 * @param {function(): void=} props.closeCompare
 * @returns {React.ReactElement}
 */
const DocumentViewerRender = ({
  pageNumber,
  zoom,
  setZoom,
  isComparing,
  activePane = 'primary',
  effectivePane = 'primary',
  onSetActivePane,
  primaryImageProperties,
  compareImageProperties,
  documentRenderRef,
  comparePageNumber,
  primaryVisiblePageNumber,
  compareVisiblePageNumber,
  totalVisiblePages,
  compareRef,
  allPages,
  zoomMode = 'CUSTOM',
  customFitSizeLimits = null,
  onToggleFitZoomMode,
  edgeScrollPageTurnConfig,
  onEdgeScrollPreviousPage,
  onEdgeScrollNextPage,
  postZoomLeft = 1.0,
  postZoomRight = 1.0,
  bumpPostZoomLeft,
  bumpPostZoomRight,
  primaryTransform = IDENTITY_COMPARE_TRANSFORM,
  pageEdits = null,
  compareTransform = IDENTITY_COMPARE_TRANSFORM,
  onCompareTransformAction,
  compareImageHandlers,
  onPrimaryDisplayStateChange,
  selectionPanelEnabled = false,
  onHidePageFromSelection,
  onHideDocumentFromSelection,
  onOpenDocumentMetadata,
  closeCompare,
}) => {
  const { t } = useTranslation('common');
  const { bundle, enhancePdfPageResolution, pdfResolutionBoostState } = useContext(ViewerContext);
  // Null unless OCR and read-aloud are on (ReadAloudProvider is mounted by DocumentViewer).
  const readAloud = useContext(ReadAloudContext);
  const contextMenuRef = useRef(/** @type {(HTMLDivElement|null)} */ (null));
  const primaryPaneRef = useRef(/** @type {(HTMLDivElement|null)} */ (null));
  const comparePaneRef = useRef(/** @type {(HTMLDivElement|null)} */ (null));
  const edgeScrollQuietTimerRef = useRef(0);
  const edgeScrollDecayRafRef = useRef(0);
  const edgeScrollProgressRef = useRef(0);
  // The page turn at the scroll edge that a pane still has to place, and what each pane shows.
  const edgeScrollTurnRef = useRef(/** @type {Partial<Record<ViewerPaneKey, EdgeScrollTurn>>} */ ({}));
  const paneDisplayRef = useRef(/** @type {Partial<Record<ViewerPaneKey, { page:number, pending:boolean }>>} */ ({}));
  const handlePaneWheelCaptureRef = useRef(/** @type {(null|function(WheelEvent, ViewerPaneKey): void)} */ (null));
  const panStateRef = useRef(/** @type {(null|{
    pane: ViewerPaneKey,
    pointerId: number,
    viewport: HTMLElement,
    captureElement: HTMLElement,
    startX: number,
    startY: number,
    startScrollLeft: number,
    startScrollTop: number,
    moved: boolean
  })} */ (null));
  const [contextMenuState, setContextMenuState] = useState(
    /** @type {(ViewerContextMenuState|null)} */ (null)
  );
  const [edgeScrollState, setEdgeScrollState] = useState(
    /** @type {{ pane:(ViewerPaneKey|null), direction:('previous'|'next'|null), progress:number }} */ ({
      pane: null,
      direction: null,
      progress: 0,
    })
  );
  const [pannablePanes, setPannablePanes] = useState(
    /** @type {Record<ViewerPaneKey, boolean>} */ ({ primary: false, compare: false })
  );
  const [activePanPane, setActivePanPane] = useState(/** @type {(ViewerPaneKey|null)} */ (null));
  // The floating image panel: which pane it adjusts and where it opened. Null while closed, so
  // the place it was moved to is forgotten with it.
  const [imagePanel, setImagePanel] = useState(
    /** @type {({ pane:ViewerPaneKey, anchor:{ left:number, top:number } }|null)} */ (null)
  );
  const imagePanelOpenerRef = useRef(/** @type {(HTMLElement|null)} */ (null));
  // With the compare pane gone, a panel that adjusted it adjusts the page that is left. The state
  // follows in an effect; the derived pane covers the render in between.
  const hasComparePane = isComparing && comparePageNumber !== null;
  // The pane zoom is compare mode's. One page shown is laid out at the toolbar's zoom alone;
  // the page keeps its pane zoom, which shows again when the page is compared.
  const shownZoomLeft = isComparing ? postZoomLeft : 1;
  const imagePanelPane = imagePanel ? (hasComparePane ? imagePanel.pane : 'primary') : null;
  useEffect(() => {
    if (hasComparePane) return;
    setImagePanel((current) => (current && current.pane !== 'primary' ? { ...current, pane: 'primary' } : current));
  }, [hasComparePane]);
  const primaryCanvasEnabled = needsCanvas(primaryImageProperties);
  const compareCanvasEnabled = needsCanvas(compareImageProperties);

  const handlePrimaryRendered = useCallback(() => {
    if (zoomMode === 'FIT_PAGE') {
      documentRenderRef?.current?.fitToScreen?.();
    } else if (zoomMode === 'FIT_WIDTH') {
      documentRenderRef?.current?.fitToWidth?.();
    } else if (zoomMode === 'FIT_CUSTOM') {
      documentRenderRef?.current?.fitToCustomWidth?.();
    }
  }, [documentRenderRef, zoomMode]);

  const handleCompareRendered = useCallback(() => {
    if (zoomMode === 'FIT_PAGE') {
      compareRef?.current?.fitToScreen?.();
    } else if (zoomMode === 'FIT_WIDTH') {
      compareRef?.current?.fitToWidth?.();
    } else if (zoomMode === 'FIT_CUSTOM') {
      compareRef?.current?.fitToCustomWidth?.();
    }
  }, [compareRef, zoomMode]);

  const resetEdgeScrollProgress = useCallback(() => {
    if (edgeScrollQuietTimerRef.current) {
      window.clearTimeout(edgeScrollQuietTimerRef.current);
      edgeScrollQuietTimerRef.current = 0;
    }
    if (edgeScrollDecayRafRef.current) {
      window.cancelAnimationFrame(edgeScrollDecayRafRef.current);
      edgeScrollDecayRafRef.current = 0;
    }
    edgeScrollProgressRef.current = 0;
    setEdgeScrollState({ pane: null, direction: null, progress: 0 });
  }, []);

  const getPaneElement = useCallback((pane) => (
    pane === 'compare' ? comparePaneRef.current : primaryPaneRef.current
  ), []);

  const getPaneViewport = useCallback((pane) => {
    const paneElement = getPaneElement(pane);
    const viewport = paneElement?.querySelector?.('.document-render-viewport');
    return viewport instanceof HTMLElement ? viewport : null;
  }, [getPaneElement]);

  const setPanePannable = useCallback((pane, nextValue) => {
    const next = !!nextValue;
    setPannablePanes((current) => (
      current[pane] === next ? current : { ...current, [pane]: next }
    ));
  }, []);

  const updatePanePannability = useCallback((pane) => {
    const next = isPannableViewport(getPaneViewport(pane));
    setPanePannable(pane, next);
    return next;
  }, [getPaneViewport, setPanePannable]);

  // A pane zoom step keeps the middle of the view where it was: the page grows and shrinks
  // around what the user is looking at, not around its top-left corner. The page has its new
  // size when this runs (the page renderer is a child, so its layout comes first). Another page
  // coming into the pane with another zoom is not a zoom step: the scroll position is then left
  // to the navigation. Nor is compare mode going on or off, which shows or hides the page's own
  // zoom and changes the pane's width with it: the step's arithmetic holds for one pane size.
  const paneScaleRef = useRef({
    comparing: isComparing,
    primary: { scale: shownZoomLeft, page: pageNumber },
    compare: { scale: postZoomRight, page: comparePageNumber },
  });
  useLayoutEffect(() => {
    const previous = paneScaleRef.current;
    const next = {
      comparing: isComparing,
      primary: { scale: shownZoomLeft, page: pageNumber },
      compare: { scale: postZoomRight, page: comparePageNumber },
    };
    paneScaleRef.current = next;
    if (previous.comparing !== next.comparing) return;
    for (const pane of /** @type {Array<ViewerPaneKey>} */ (['primary', 'compare'])) {
      const from = Number(previous[pane].scale);
      const to = Number(next[pane].scale);
      if (previous[pane].page !== next[pane].page) continue;
      if (!(from > 0) || !(to > 0) || from === to) continue;
      const viewport = getPaneViewport(pane);
      const stage = viewport?.querySelector('.document-render-container');
      if (!viewport || !(stage instanceof HTMLElement)) continue;
      const ratio = to / from;
      /**
       * The scroll position that keeps the page point in the middle of the pane, on one axis.
       * @param {number} scroll The scroll position before the step.
       * @param {number} client The pane's size.
       * @param {number} size The page's size after the step.
       * @returns {number}
       */
      const anchor = (scroll, client, size) => {
        const before = size / ratio;
        // A page that fitted in the pane was shown whole, centred or not: its middle stays in
        // the middle.
        const fraction = before <= client ? 0.5 : (scroll + client / 2) / before;
        return fraction * size - client / 2;
      };
      viewport.scrollLeft = anchor(viewport.scrollLeft, viewport.clientWidth, stage.offsetWidth);
      viewport.scrollTop = anchor(viewport.scrollTop, viewport.clientHeight, stage.offsetHeight);
    }
  }, [comparePageNumber, getPaneViewport, isComparing, pageNumber, postZoomRight, shownZoomLeft]);

  // Does nothing for a turn that is no longer the pane's current one.
  const applyPaneTurn = useCallback((pane, turn) => {
    if (edgeScrollTurnRef.current[pane] !== turn) return;
    const viewport = getPaneViewport(pane);
    if (!viewport) return;
    viewport.scrollTop = turn.position === 'bottom'
      ? Math.max(0, Number(viewport.scrollHeight || 0))
      : 0;
  }, [getPaneViewport]);

  // The page left stays in the pane until the page turned to has loaded. The attempts here place
  // the page left, so that a wheel still rolling does not meet the edge again at once;
  // `settlePaneTurn` places the page turned to when it is shown, however long that takes.
  const schedulePaneScrollPosition = useCallback((pane, position) => {
    const turn = { position, page: null };
    edgeScrollTurnRef.current[pane] = turn;
    const apply = () => applyPaneTurn(pane, turn);
    window.requestAnimationFrame(apply);
    window.setTimeout(apply, 80);
    window.setTimeout(apply, 220);
  }, [applyPaneTurn]);

  const settlePaneTurn = useCallback((pane) => {
    const turn = edgeScrollTurnRef.current[pane];
    const shown = paneDisplayRef.current[pane];
    if (!turn || turn.page === null || !shown || shown.pending || shown.page !== turn.page) return;
    applyPaneTurn(pane, turn);
    // Once more when the page has been laid out, and then the scroll position is the user's.
    window.requestAnimationFrame(() => {
      applyPaneTurn(pane, turn);
      if (edgeScrollTurnRef.current[pane] === turn) edgeScrollTurnRef.current[pane] = undefined;
    });
  }, [applyPaneTurn]);

  // The first page the pane changes to after a turn is the turn's page. Any other page after that
  // was chosen in another way and ends the turn.
  const followPaneTurn = useCallback((pane, page) => {
    const turn = edgeScrollTurnRef.current[pane];
    if (!turn) return;
    if (turn.page === null) turn.page = page;
    else if (turn.page !== page) edgeScrollTurnRef.current[pane] = undefined;
    settlePaneTurn(pane);
  }, [settlePaneTurn]);

  const handlePaneDisplayState = useCallback((pane, state) => {
    paneDisplayRef.current[pane] = { page: state.displayedPageNumber, pending: state.pending };
    settlePaneTurn(pane);
  }, [settlePaneTurn]);

  const handlePrimaryDisplayState = useCallback((state) => {
    handlePaneDisplayState('primary', state);
    onPrimaryDisplayStateChange?.(state);
  }, [handlePaneDisplayState, onPrimaryDisplayStateChange]);

  const handleCompareDisplayState = useCallback((state) => {
    handlePaneDisplayState('compare', state);
  }, [handlePaneDisplayState]);

  const startEdgeScrollDecay = useCallback(() => {
    if (edgeScrollDecayRafRef.current) {
      window.cancelAnimationFrame(edgeScrollDecayRafRef.current);
      edgeScrollDecayRafRef.current = 0;
    }

    const startProgress = edgeScrollProgressRef.current;
    if (startProgress <= 0) {
      resetEdgeScrollProgress();
      return;
    }

    const startTime = performance.now();
    const decayMs = Math.max(100, Number(edgeScrollPageTurnConfig?.decayMs) || 650);
    const tick = (now) => {
      const ratio = Math.max(0, 1 - ((now - startTime) / decayMs));
      const nextProgress = startProgress * ratio;
      edgeScrollProgressRef.current = nextProgress;
      setEdgeScrollState((current) => ({
        pane: current.pane,
        direction: current.direction,
        progress: nextProgress,
      }));

      if (nextProgress > 0.01) {
        edgeScrollDecayRafRef.current = window.requestAnimationFrame(tick);
      } else {
        resetEdgeScrollProgress();
      }
    };

    edgeScrollDecayRafRef.current = window.requestAnimationFrame(tick);
  }, [edgeScrollPageTurnConfig?.decayMs, resetEdgeScrollProgress]);

  useEffect(() => () => {
    if (edgeScrollQuietTimerRef.current) window.clearTimeout(edgeScrollQuietTimerRef.current);
    if (edgeScrollDecayRafRef.current) window.cancelAnimationFrame(edgeScrollDecayRafRef.current);
  }, []);

  const canTurnFromPaneEdge = useCallback((pane, direction) => {
    const total = Math.max(0, Number(totalVisiblePages) || 0);
    const page = pane === 'compare'
      ? Math.max(0, Number(compareVisiblePageNumber) || 0)
      : Math.max(0, Number(primaryVisiblePageNumber) || 0);
    if (total <= 0 || page <= 0) return false;
    if (direction === EDGE_SCROLL_DIRECTION_PREVIOUS) return page > 1;
    return page < total;
  }, [compareVisiblePageNumber, primaryVisiblePageNumber, totalVisiblePages]);

  /**
   * @param {*} event
   * @param {ViewerPaneKey} pane
   * @returns {void}
   */
  const handlePaneWheelCapture = useCallback((event, pane) => {
    if (edgeScrollPageTurnConfig?.enabled !== true) return;
    if (event?.ctrlKey || event?.metaKey || event?.altKey) return;
    if (event?.target?.closest?.('.compare-zoom-zone, button, input, textarea, select, [contenteditable="true"]')) return;

    const paneElement = getPaneElement(pane);
    const viewport = getPaneViewport(pane);
    if (!paneElement || !viewport) return;

    const absX = Math.abs(Number(event?.deltaX || 0));
    const deltaY = getWheelDeltaYPx(event, viewport);
    const absY = Math.abs(deltaY);
    if (absY <= 0 || absX > absY) return;

    const direction = deltaY < 0 ? EDGE_SCROLL_DIRECTION_PREVIOUS : EDGE_SCROLL_DIRECTION_NEXT;
    const atRelevantEdge = direction === EDGE_SCROLL_DIRECTION_PREVIOUS
      ? isAtScrollTop(viewport)
      : isAtScrollBottom(viewport);

    if (!atRelevantEdge || !canTurnFromPaneEdge(pane, direction)) {
      if (!atRelevantEdge) resetEdgeScrollProgress();
      return;
    }

    preventDefaultIfCancelable(event);
    event.stopPropagation?.();

    if (edgeScrollQuietTimerRef.current) {
      window.clearTimeout(edgeScrollQuietTimerRef.current);
      edgeScrollQuietTimerRef.current = 0;
    }
    if (edgeScrollDecayRafRef.current) {
      window.cancelAnimationFrame(edgeScrollDecayRafRef.current);
      edgeScrollDecayRafRef.current = 0;
    }

    const thresholdPx = Math.max(120, Number(edgeScrollPageTurnConfig?.thresholdPx) || 720);
    const sameGesture = edgeScrollState.pane === pane && edgeScrollState.direction === direction;
    const baseProgress = sameGesture ? edgeScrollProgressRef.current : 0;
    const nextProgress = Math.min(1, baseProgress + (Math.min(absY, thresholdPx * 0.45) / thresholdPx));
    edgeScrollProgressRef.current = nextProgress;
    setEdgeScrollState({ pane, direction, progress: nextProgress });

    if (nextProgress >= 1) {
      resetEdgeScrollProgress();
      if (direction === EDGE_SCROLL_DIRECTION_PREVIOUS) {
        onEdgeScrollPreviousPage?.(pane);
        schedulePaneScrollPosition(pane, 'bottom');
      } else {
        onEdgeScrollNextPage?.(pane);
        schedulePaneScrollPosition(pane, 'top');
      }
      return;
    }

    // 0 is a valid value: the progress then starts to fall back at once.
    const quietMs = Number(edgeScrollPageTurnConfig?.quietMs ?? 140);
    edgeScrollQuietTimerRef.current = window.setTimeout(
      startEdgeScrollDecay,
      Number.isFinite(quietMs) ? Math.max(0, quietMs) : 140
    );
  }, [
    canTurnFromPaneEdge,
    edgeScrollPageTurnConfig?.enabled,
    edgeScrollPageTurnConfig?.quietMs,
    edgeScrollPageTurnConfig?.thresholdPx,
    edgeScrollState.direction,
    edgeScrollState.pane,
    getPaneElement,
    getPaneViewport,
    onEdgeScrollNextPage,
    onEdgeScrollPreviousPage,
    resetEdgeScrollProgress,
    schedulePaneScrollPosition,
    startEdgeScrollDecay,
  ]);

  useEffect(() => {
    handlePaneWheelCaptureRef.current = handlePaneWheelCapture;
  }, [handlePaneWheelCapture]);

  // Compare panes: expose the page viewport's scrollbar width so the centred page-turn indicator
  // stays clear of the scrollbar (layout.css, .odv-edge-scroll-page-turn).
  useEffect(() => {
    if (!isComparing || typeof ResizeObserver !== 'function') return undefined;
    const frames = [primaryPaneRef.current, comparePaneRef.current].filter((frame) => frame instanceof HTMLElement);
    const update = () => {
      frames.forEach((frame) => {
        const viewport = frame.querySelector('.document-render-viewport');
        const width = viewport ? Math.max(0, viewport.offsetWidth - viewport.clientWidth) : 0;
        frame.style.setProperty('--odv-pane-scrollbar-width', `${width}px`);
      });
    };
    update();
    const observer = new ResizeObserver(update);
    frames.forEach((frame) => {
      const viewport = frame.querySelector('.document-render-viewport');
      if (!viewport) return;
      observer.observe(viewport);
      Array.from(viewport.children).forEach((child) => observer.observe(child));
    });
    return () => observer.disconnect();
  }, [comparePageNumber, isComparing, pageNumber]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const listenerOptions = { capture: true, passive: false };
    const removeOptions = { capture: true };
    const entries = [
      { pane: 'primary', element: primaryPaneRef.current },
      ...(isComparing && comparePageNumber !== null
        ? [{ pane: 'compare', element: comparePaneRef.current }]
        : []),
    ];
    const listeners = entries
      .filter((entry) => entry.element instanceof HTMLElement)
      .map((entry) => {
        const listener = (event) => {
          handlePaneWheelCaptureRef.current?.(event, entry.pane);
        };
        entry.element.addEventListener('wheel', listener, listenerOptions);
        return { element: entry.element, listener };
      });

    return () => {
      for (const { element, listener } of listeners) {
        element.removeEventListener('wheel', listener, removeOptions);
      }
    };
  }, [comparePageNumber, isComparing]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const frameId = window.requestAnimationFrame(() => {
      updatePanePannability('primary');
      if (isComparing) updatePanePannability('compare');
      else setPanePannable('compare', false);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [
    compareImageProperties?.rotation,
    comparePageNumber,
    isComparing,
    pageNumber,
    postZoomRight,
    primaryImageProperties?.rotation,
    setPanePannable,
    shownZoomLeft,
    updatePanePannability,
    zoom,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleResize = () => {
      updatePanePannability('primary');
      if (isComparing) updatePanePannability('compare');
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isComparing, updatePanePannability]);

  // The element that had the focus when the menu opened (the menu takes it); a choice or
  // Escape gives it back, a click elsewhere does not (the click decides the focus).
  const contextMenuReturnFocusRef = useRef(/** @type {(HTMLElement|null)} */ (null));
  const closeContextMenu = useCallback(() => {
    contextMenuReturnFocusRef.current = null;
    setContextMenuState(null);
  }, []);
  const closeContextMenuRestoringFocus = useCallback(() => {
    const target = contextMenuReturnFocusRef.current;
    contextMenuReturnFocusRef.current = null;
    setContextMenuState(null);
    if (target instanceof HTMLElement && target.isConnected) {
      try { target.focus({ preventScroll: true }); } catch { /* not focusable any more */ }
    }
  }, []);

  /** The menu's entries in order; greyed ones included, so their reason can be reached. */
  const contextMenuItems = () => (contextMenuRef.current
    ? /** @type {Array<HTMLElement>} */ ([...contextMenuRef.current.querySelectorAll('.odv-context-menu-item')])
    : []);

  // Keyboard inside the menu: the arrows move between the entries (wrapping), Home/End to the
  // first/last, Tab leaves (closes); Enter/Space activate the focused entry as buttons do.
  // The menu is marked off for the viewer's shortcuts, so the arrows never turn the page.
  /** @param {React.KeyboardEvent<HTMLDivElement>} event */
  const handleContextMenuKeyDown = (event) => {
    const items = contextMenuItems();
    if (items.length === 0) return;
    const index = items.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    let next;
    switch (event.key) {
      case 'ArrowDown': next = index < 0 ? 0 : (index + 1) % items.length; break;
      case 'ArrowUp': next = index < 0 ? items.length - 1 : (index - 1 + items.length) % items.length; break;
      case 'Home': next = 0; break;
      case 'End': next = items.length - 1; break;
      case 'Tab':
        event.preventDefault();
        closeContextMenuRestoringFocus();
        return;
      default:
        return;
    }
    event.preventDefault();
    items[next]?.focus({ preventScroll: true });
  };

  // The menu takes the focus as it opens: its first entry, so Shift+F10 or the Menu key lead
  // straight into it and the arrows work from the start.
  useEffect(() => {
    if (!contextMenuState) return;
    const [first] = contextMenuItems();
    first?.focus({ preventScroll: true });
  }, [contextMenuState]);

  const handlePanePointerDown = useCallback((event, pane) => {
    if (event?.button !== 0) return;
    if (event?.pointerType === 'touch') return;
    if (event?.isPrimary === false) return;
    if (isPaneInteractiveTarget(event?.target)) return;

    closeContextMenu();
    if (isComparing) onSetActivePane?.(pane);

    const paneElement = getPaneElement(pane);
    const viewport = getPaneViewport(pane);

    // A drag pans the pane by scrolling it: this viewer
    // shows no page offset to drag.
    const canPan = isPannableViewport(viewport);
    setPanePannable(pane, canPan);
    if (!paneElement || !viewport || !canPan) return;
    if (isPointerOnViewportScrollbar(event, viewport)) return;

    panStateRef.current = {
      pane,
      pointerId: Number(event.pointerId),
      viewport,
      captureElement: paneElement,
      startX: Number(event.clientX) || 0,
      startY: Number(event.clientY) || 0,
      startScrollLeft: Number(viewport.scrollLeft) || 0,
      startScrollTop: Number(viewport.scrollTop) || 0,
      moved: false,
      captured: false,
    };
  }, [closeContextMenu, getPaneElement, getPaneViewport, isComparing, onSetActivePane, setPanePannable]);

  const handlePanePointerMove = useCallback((event, pane) => {
    const state = panStateRef.current;
    if (!state || state.pane !== pane || state.pointerId !== Number(event?.pointerId)) return;

    const dx = (Number(event.clientX) || 0) - state.startX;
    const dy = (Number(event.clientY) || 0) - state.startY;
    if (!state.moved && Math.hypot(dx, dy) < PAN_POINTER_MOVE_THRESHOLD_PX) return;

    state.moved = true;
    if (!state.captured) {
      state.captured = true;
      setActivePanPane(pane);
      try { state.captureElement?.setPointerCapture?.(state.pointerId); } catch {}
    }
    state.viewport.scrollLeft = state.startScrollLeft - dx;
    state.viewport.scrollTop = state.startScrollTop - dy;
    event?.preventDefault?.();
    event?.stopPropagation?.();
  }, []);

  const finishPanePan = useCallback((event, pane) => {
    const state = panStateRef.current;
    if (!state || state.pane !== pane || state.pointerId !== Number(event?.pointerId)) return;

    panStateRef.current = null;
    setActivePanPane(null);
    updatePanePannability(pane);

    try {
      if (state.captureElement?.hasPointerCapture?.(state.pointerId)) {
        state.captureElement.releasePointerCapture(state.pointerId);
      }
    } catch {}

    if (state.moved) {
      event?.preventDefault?.();
      event?.stopPropagation?.();
    }
  }, [updatePanePannability]);

  // A native drag-and-drop started under the pointer (e.g. the loading indicator image) makes Chromium send
  // pointercancel, which would end a pan after its first step.
  const handlePaneDragStart = useCallback((event) => {
    if (panStateRef.current) event.preventDefault();
  }, []);

  useEffect(() => {
    followPaneTurn('primary', pageNumber);
  }, [followPaneTurn, pageNumber]);

  useEffect(() => {
    followPaneTurn('compare', comparePageNumber);
  }, [comparePageNumber, followPaneTurn]);

  useEffect(() => {
    closeContextMenu();
  }, [closeContextMenu, comparePageNumber, pageNumber]);

  useEffect(() => {
    if (!contextMenuState) return undefined;

    /** @param {*} event */
    const handlePointerDown = (event) => {
      if (contextMenuRef.current && contextMenuRef.current.contains(event?.target)) return;
      closeContextMenu();
    };

    /** @param {KeyboardEvent} event */
    const handleKeyDown = (event) => {
      if (String(event?.key || '') !== 'Escape') return;
      // Taken: a reading in progress keeps going (its own Escape listener skips a cancelled key).
      event.preventDefault();
      closeContextMenuRestoringFocus();
    };

    window.addEventListener('mousedown', handlePointerDown, true);
    window.addEventListener('touchstart', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', closeContextMenu, true);
    window.addEventListener('scroll', closeContextMenu, true);

    return () => {
      window.removeEventListener('mousedown', handlePointerDown, true);
      window.removeEventListener('touchstart', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', closeContextMenu, true);
      window.removeEventListener('scroll', closeContextMenu, true);
    };
  }, [closeContextMenu, closeContextMenuRestoringFocus, contextMenuState]);

  /**
   * @param {*} event
   * @param {(number|null|undefined)} originalPageNumber
   * @param {ViewerPaneKey} pane
   * @returns {void}
   */
  const handlePaneContextMenu = useCallback((event, originalPageNumber, pane) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();

    const hasSelectionActions = !!selectionPanelEnabled
      && (typeof onHidePageFromSelection === 'function' || typeof onHideDocumentFromSelection === 'function');
    const hasCompareCloseAction = pane === 'compare' && isComparing && typeof closeCompare === 'function';
    const hasMetadataAction = typeof onOpenDocumentMetadata === 'function'
      && bundleDocumentHasMetadata(bundle, Array.isArray(allPages) ? allPages[Math.max(0, (Number(originalPageNumber) || 1) - 1)]?.documentId : undefined);
    // Read-aloud (OCR on, read-aloud on): the entry is always listed, greyed when nothing can
    // be read, so the feature is found even before anything is selected. Not while two pages
    // are compared: the pages' text is off there.
    const hasReadAloudAction = !!readAloud && !readAloud.suspended;

    if (!hasSelectionActions && !hasCompareCloseAction && !hasMetadataAction && !hasReadAloudAction) {
      closeContextMenu();
      return;
    }

    const selectionContext = getPageSelectionContext(allPages, Number(originalPageNumber) || 0);
    if (!selectionContext) {
      closeContextMenu();
      return;
    }

    contextMenuReturnFocusRef.current = typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    setContextMenuState({
      x: Math.max(8, Number(event?.clientX) || 0),
      y: Math.max(8, Number(event?.clientY) || 0),
      pane,
      ...selectionContext,
    });
  }, [allPages, bundle, closeCompare, closeContextMenu, isComparing, onHideDocumentFromSelection, onHidePageFromSelection, onOpenDocumentMetadata, readAloud, selectionPanelEnabled]);

  // Shift+F10 and the Menu key open the menu for the shown pane from the keyboard (a browser
  // fires its contextmenu event at the focused element, the viewer's container, which the panes
  // never see). Taken while the focus lies in the viewer or nowhere; left alone in text fields,
  // the toolbar's menus and modal dialogs. The menu lands at the selection when there is one in
  // the pane, else near the pane's top-left corner; pressed again while open it closes.
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    /** @param {KeyboardEvent} event */
    const onKeyDown = (event) => {
      const isMenuKey = event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey);
      if (!isMenuKey || event.repeat || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
      if (hasActiveModalDialog()) return;
      const active = document.activeElement;
      const inMenu = !!contextMenuRef.current && contextMenuRef.current.contains(active);
      if (!inMenu && isEditableTarget(active)) return;
      const container = primaryPaneRef.current?.closest?.('.document-viewer-container') || null;
      if (active && active !== document.body && container && !container.contains(active)) return;
      // The toolbar and the thumbnail list have menus of their own (the thumbnails their own
      // context menu): a focus there is left alone.
      if (active instanceof Element && active.closest('.toolbar, .thumbnail-option-frame, [data-thumbnail-row]')) return;
      event.preventDefault();
      if (contextMenuState) {
        closeContextMenuRestoringFocus();
        return;
      }
      // The pane the user works in, not the one Shift aims the viewer's shortcuts at: Shift+F10
      // must not open the other pane's menu.
      const pane = isComparing && activePane === 'compare' ? 'compare' : 'primary';
      const frame = pane === 'compare' ? comparePaneRef.current : primaryPaneRef.current;
      if (!frame) return;
      let x = 0;
      let y = 0;
      const selection = window.getSelection?.();
      if (selection && !selection.isCollapsed && selection.rangeCount > 0) {
        const rect = selection.getRangeAt(0).getBoundingClientRect();
        if ((rect.width > 0 || rect.height > 0) && frame.contains(selection.anchorNode)) {
          x = rect.left + Math.min(rect.width, 24);
          y = rect.bottom;
        }
      }
      if (!x && !y) {
        const rect = frame.getBoundingClientRect();
        x = rect.left + 24;
        y = rect.top + 24;
      }
      handlePaneContextMenu({ clientX: x, clientY: y }, pane === 'compare' ? comparePageNumber : pageNumber, pane);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => { window.removeEventListener('keydown', onKeyDown); };
  }, [activePane, closeContextMenuRestoringFocus, comparePageNumber, contextMenuState, handlePaneContextMenu, isComparing, pageNumber]);

  const handleHidePageFromContextMenu = useCallback(() => {
    if (!contextMenuState || typeof onHidePageFromSelection !== 'function') return;
    onHidePageFromSelection(contextMenuState.originalIndex);
    closeContextMenuRestoringFocus();
  }, [closeContextMenuRestoringFocus, contextMenuState, onHidePageFromSelection]);

  const handleHideDocumentFromContextMenu = useCallback(() => {
    if (!contextMenuState || typeof onHideDocumentFromSelection !== 'function') return;
    onHideDocumentFromSelection(contextMenuState.originalIndex);
    closeContextMenuRestoringFocus();
  }, [closeContextMenuRestoringFocus, contextMenuState, onHideDocumentFromSelection]);

  const handleOpenMetadataFromContextMenu = useCallback(() => {
    if (!contextMenuState || typeof onOpenDocumentMetadata !== 'function') return;
    const opened = onOpenDocumentMetadata(contextMenuState.originalIndex);
    if (opened !== false) closeContextMenu();
  }, [closeContextMenu, contextMenuState, onOpenDocumentMetadata]);

  const handleCloseCompareFromContextMenu = useCallback(() => {
    if (!contextMenuState || contextMenuState.pane !== 'compare' || typeof closeCompare !== 'function') return;
    closeCompare();
    closeContextMenuRestoringFocus();
  }, [closeCompare, closeContextMenuRestoringFocus, contextMenuState]);

  // A page's pane zoom is the size it is laid out at (DocumentRender's `paneScale`), so the pane
  // scrolls over all of it. Only a fine angle is left as a CSS transform on the page stage, and
  // no offset is shown here: that belongs to the overlay and curtain views.
  // What a print of the page on screen carries of the pane's reading: the rotation. The page's
  // own zoom is how the pane looks at the page, so the page is printed whole whatever it is.
  const primaryPrintTransform = useMemo(
    () => ({ ...IDENTITY_COMPARE_TRANSFORM, rotation: Number(primaryTransform.rotation) || 0 }),
    [primaryTransform.rotation]
  );
  const comparePrintTransform = useMemo(
    () => ({ ...IDENTITY_COMPARE_TRANSFORM, rotation: Number(compareTransform.rotation) || 0 }),
    [compareTransform.rotation]
  );
  const primarySurfaceTransform = buildCompareTransformCss({ rotation: primaryTransform.rotation });
  const compareSurfaceTransform = isComparing ? buildCompareTransformCss({ rotation: compareTransform.rotation }) : '';
  const normalizedActivePane = isComparing && activePane === 'compare' ? 'compare' : 'primary';
  const normalizedEffectivePane = isComparing && effectivePane === 'compare' ? 'compare' : 'primary';
  const canHidePageFromSelection = !!selectionPanelEnabled && typeof onHidePageFromSelection === 'function';
  const canHideDocumentFromSelection = !!selectionPanelEnabled && typeof onHideDocumentFromSelection === 'function';
  const canOpenMetadataFromContextMenu = !!contextMenuState
    && typeof onOpenDocumentMetadata === 'function'
    && bundleDocumentHasMetadata(bundle, contextMenuState.documentId);
  const canCloseCompareFromContextMenu = !!contextMenuState && contextMenuState.pane === 'compare' && isComparing && typeof closeCompare === 'function';
  const contextMenuLeft = contextMenuState
    ? Math.max(8, Math.min(contextMenuState.x, Math.max(8, (typeof window !== 'undefined' ? window.innerWidth : contextMenuState.x + 240) - 248)))
    : 0;
  const contextMenuTop = contextMenuState
    ? Math.max(8, Math.min(contextMenuState.y, Math.max(8, (typeof window !== 'undefined' ? window.innerHeight : contextMenuState.y + 256) - 256)))
    : 0;

  /**
   * @param {ViewerPaneKey} pane
   * @returns {(React.ReactElement|null)}
   */
  const renderEdgeScrollIndicator = (pane) => {
    if (edgeScrollPageTurnConfig?.enabled !== true) return null;
    if (edgeScrollState.pane !== pane || !edgeScrollState.direction || edgeScrollState.progress <= 0) return null;
    const progress = Math.max(0, Math.min(1, Number(edgeScrollState.progress) || 0));
    return (
      <div
        className={`odv-edge-scroll-page-turn ${edgeScrollState.direction === EDGE_SCROLL_DIRECTION_PREVIOUS ? 'is-previous' : 'is-next'}`}
        aria-hidden="true"
      >
        <div
          className="odv-edge-scroll-page-turn-track"
          style={{ '--odv-edge-scroll-progress': progress }}
        >
          <div className="odv-edge-scroll-page-turn-fill" />
        </div>
      </div>
    );
  };

  /**
   * @param {ViewerPaneKey} pane
   * @returns {React.ReactElement}
   */
  /**
   * The pane's image button was pressed: open the panel beside it, point the open panel at this
   * pane, or close it when it already adjusts this pane.
   * @param {ViewerPaneKey} pane
   * @param {HTMLElement} opener
   * @returns {void}
   */
  const toggleImagePanel = (pane, opener) => {
    const rect = opener?.getBoundingClientRect?.();
    const anchor = rect ? { left: rect.right + 12, top: rect.top } : { left: 72, top: 96 };
    imagePanelOpenerRef.current = opener || null;
    setImagePanel((current) => {
      if (current && current.pane === pane) return null;
      if (current) return { ...current, pane };
      return { pane, anchor };
    });
  };

  const closeImagePanel = () => {
    setImagePanel(null);
    // The button that opened the panel is gone when its pane closed under it: the button of the
    // page that is left stands in.
    const opener = imagePanelOpenerRef.current?.isConnected
      ? imagePanelOpenerRef.current
      : /** @type {HTMLElement|null} */ (primaryPaneRef.current?.querySelector('[data-odv-image-button]') || null);
    imagePanelOpenerRef.current = null;
    if (!opener) return;
    opener.focus?.({ preventScroll: true });
    // A collapsed zone has the button tucked away, where it cannot take focus: the zone's ring,
    // its first control, takes it then.
    if (document.activeElement !== opener) {
      /** @type {HTMLElement|null} */ (opener.closest('.compare-zoom-zone')?.querySelector('button'))?.focus?.({ preventScroll: true });
    }
  };

  /**
   * @param {ViewerPaneKey} pane
   * @returns {(React.ReactElement|null)}
   */
  const renderImageButton = (pane) => {
    if (!compareImageHandlers || !isFineTuneEnabled()) return null;
    const open = imagePanelPane === pane;
    const adjusted = hasImageAdjustment(pane === 'compare' ? compareImageProperties : primaryImageProperties);
    // A short name, as the zone's other controls have; the panel's own title says which page.
    const label = t('imagePanel.open', { defaultValue: 'Color settings' });
    return (
      <button
        type="button"
        className={[
          'odv-btn',
          'icon',
          'odv-pane-image-button',
          pane === 'compare' ? 'is-compare' : 'is-primary',
          open ? 'is-open' : '',
          adjusted ? 'is-adjusted' : '',
        ].filter(Boolean).join(' ')}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={label}
        data-odv-image-button={pane}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          toggleImagePanel(pane, event.currentTarget);
        }}
      >
        <span className="material-icons" aria-hidden="true">exposure</span>
      </button>
    );
  };

  // A page with anything its zone's reset takes back: the reset is lit, and the ring of the one
  // shown page's zone is filled. In compare mode that is the page's own zoom, its rotation and
  // its image. With one page shown the zoom is not on screen, so it does not count there and the
  // reset leaves it alone (`onResetShown`).
  const primaryAdjusted = hasImageAdjustment(primaryImageProperties)
    || (isComparing ? !isIdentityCompareTransform(primaryTransform) : (Number(primaryTransform.rotation) || 0) !== 0);
  const compareAdjusted = !isIdentityCompareTransform(compareTransform) || hasImageAdjustment(compareImageProperties);

  /**
   * The last two controls of a pane's zone: the resolution control of the page the pane shows
   * (a PDF page only) and the reset of what the pane shows of that page: its rotation and image,
   * and in compare mode its own zoom.
   * @param {ViewerPaneKey} pane
   * @returns {{ adjusted:boolean, resolutionBoost:(string|null), onBoostResolution:function():void, onReset:(function():void|undefined) }}
   */
  const paneZoneActions = (pane) => {
    const originalPageNumber = pane === 'compare' ? comparePageNumber : pageNumber;
    const pageIndex = Math.max(0, Math.floor(Number(originalPageNumber) || 1) - 1);
    const shownPage = Array.isArray(allPages) ? (allPages[pageIndex] || null) : null;
    const resetPane = compareImageHandlers?.onResetShown || compareImageHandlers?.onResetPane;
    return {
      adjusted: pane === 'compare' ? compareAdjusted : primaryAdjusted,
      resolutionBoost: typeof enhancePdfPageResolution === 'function'
        ? readPdfResolutionBoostStatus(shownPage, pdfResolutionBoostState)
        : null,
      onBoostResolution: () => { void enhancePdfPageResolution?.(pageIndex); },
      onReset: typeof resetPane === 'function' ? () => resetPane(pane) : undefined,
    };
  };

  const renderPaneSelector = (pane) => {
    const isComparePane = pane === 'compare';
    const isActivePane = normalizedActivePane === pane;
    const isEffectivePane = normalizedEffectivePane === pane;
    const label = isComparePane
      ? t('viewer.paneSelector.compare', { defaultValue: 'Use right compare pane' })
      : t('viewer.paneSelector.primary', { defaultValue: 'Use primary / left pane' });
    const activeLabel = isComparePane
      ? t('viewer.paneSelector.compareActive', { defaultValue: 'Right compare pane is the default target' })
      : t('viewer.paneSelector.primaryActive', { defaultValue: 'Primary / left pane is the default target' });
    const temporaryLabel = isEffectivePane && !isActivePane
      ? t('viewer.paneSelector.temporaryTarget', { defaultValue: 'Shift is temporarily targeting this pane' })
      : '';
    const title = [isActivePane ? activeLabel : label, temporaryLabel].filter(Boolean).join(' - ');

    return (
      <button
        type="button"
        className={[
          'odv-pane-selector',
          isComparePane ? 'is-compare' : 'is-primary',
          isActivePane ? 'is-active' : '',
          isEffectivePane ? 'is-effective' : '',
        ].filter(Boolean).join(' ')}
        aria-label={title}
        aria-pressed={isActivePane}
        title={title}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onSetActivePane?.(pane);
        }}
      >
        <span className="material-icons" aria-hidden="true">
          {isActivePane ? 'radio_button_checked' : 'radio_button_unchecked'}
        </span>
      </button>
    );
  };

  return (
    <>
      {/* Key tips: hold `?` for the toolbar buttons' names (nothing runs until the key is pressed). */}
      <KeyTips />
      <div className="viewer-section" style={{ display: 'flex', padding: '15px' }}>
        {/* LEFT / PRIMARY PANE */}
        <div
          className={isComparing ? 'document-render-container-comparison' : 'document-render-container-single'}
          style={{ position: 'relative' }}
        >
          <div
            ref={primaryPaneRef}
            className={[
              'document-pane-frame',
              isComparing ? 'is-primary-pane' : 'is-single-pane',
              pannablePanes.primary ? 'is-pannable' : '',
              activePanPane === 'primary' ? 'is-panning' : '',
            ].filter(Boolean).join(' ')}
            data-odv-page-rotation={Number(primaryTransform.rotation) || 0}
            onContextMenu={(event) => handlePaneContextMenu(event, pageNumber, 'primary')}
            onPointerEnter={() => updatePanePannability('primary')}
            onPointerDownCapture={(event) => handlePanePointerDown(event, 'primary')}
            onDragStart={handlePaneDragStart}
            onPointerMoveCapture={(event) => handlePanePointerMove(event, 'primary')}
            onPointerUpCapture={(event) => finishPanePan(event, 'primary')}
            onPointerCancelCapture={(event) => finishPanePan(event, 'primary')}
            onLostPointerCapture={(event) => finishPanePan(event, 'primary')}
          >
            {/* Compare mode: the zone opens from the pane marker ring and holds the pane's own
                zoom. One page shown: it has a ring of its own and no zoom, the toolbar's zoom is
                the only one there. */}
            <CompareZoomOverlay
              pane="primary"
              marker={isComparing ? renderPaneSelector('primary') : null}
              extra={renderImageButton('primary')}
              {...paneZoneActions('primary')}
              value={shownZoomLeft}
              onInc={isComparing ? () => bumpPostZoomLeft?.(1) : undefined}
              onDec={isComparing ? () => bumpPostZoomLeft?.(-1) : undefined}
              onAction={onCompareTransformAction}
            />
            {renderEdgeScrollIndicator('primary')}

            <DocumentRender
              ref={documentRenderRef}
              pageNumber={pageNumber}
              zoom={zoom}
              paneScale={shownZoomLeft}
              surfaceTransform={primarySurfaceTransform}
              pageTransform={primaryPrintTransform}
              pageEdits={pageEdits}
              onRender={handlePrimaryRendered}
              setZoom={setZoom}
              imageProperties={primaryImageProperties}
              isCanvasEnabled={primaryCanvasEnabled}
              allPages={allPages}
              zoomMode={zoomMode}
              customFitSizeLimits={customFitSizeLimits}
              onToggleFitZoomMode={onToggleFitZoomMode}
              onDisplayStateChange={handlePrimaryDisplayState}
            />
          </div>
        </div>

        {/* RIGHT / COMPARE PANE */}
        {isComparing && comparePageNumber !== null && (
          <div className="document-render-container-comparison" style={{ position: 'relative' }}>
            <div
              ref={comparePaneRef}
              className={[
                'document-pane-frame',
                'is-compare-pane',
                pannablePanes.compare ? 'is-pannable' : '',
                activePanPane === 'compare' ? 'is-panning' : '',
              ].filter(Boolean).join(' ')}
              data-odv-page-rotation={Number(compareTransform.rotation) || 0}
              onContextMenu={(event) => handlePaneContextMenu(event, comparePageNumber, 'compare')}
              onPointerEnter={() => updatePanePannability('compare')}
              onPointerDownCapture={(event) => handlePanePointerDown(event, 'compare')}
              onDragStart={handlePaneDragStart}
              onPointerMoveCapture={(event) => handlePanePointerMove(event, 'compare')}
              onPointerUpCapture={(event) => finishPanePan(event, 'compare')}
              onPointerCancelCapture={(event) => finishPanePan(event, 'compare')}
              onLostPointerCapture={(event) => finishPanePan(event, 'compare')}
            >
              <CompareZoomOverlay
                pane="compare"
                marker={renderPaneSelector('compare')}
                extra={renderImageButton('compare')}
                {...paneZoneActions('compare')}
                value={postZoomRight}
                onInc={() => bumpPostZoomRight?.(1)}
                onDec={() => bumpPostZoomRight?.(-1)}
                onAction={onCompareTransformAction}
              />
              {renderEdgeScrollIndicator('compare')}

              <DocumentRender
                ref={compareRef}
                pageNumber={comparePageNumber}
                zoom={zoom}
                paneScale={postZoomRight}
                surfaceTransform={compareSurfaceTransform}
                pageTransform={comparePrintTransform}
                onRender={handleCompareRendered}
                setZoom={setZoom}
                imageProperties={compareImageProperties}
                isCanvasEnabled={compareCanvasEnabled}
                allPages={allPages}
                zoomMode={zoomMode}
                customFitSizeLimits={customFitSizeLimits}
                onToggleFitZoomMode={onToggleFitZoomMode}
                onDisplayStateChange={handleCompareDisplayState}
              />
            </div>
          </div>
        )}
      </div>

      {imagePanelPane && compareImageHandlers ? (
        <ImageAdjustPanel
          pane={imagePanelPane}
          pageKey={(imagePanelPane === 'compare' ? comparePageNumber : pageNumber) ?? ''}
          showPaneName={hasComparePane}
          imageProperties={imagePanelPane === 'compare' ? compareImageProperties : primaryImageProperties}
          imageHandlers={compareImageHandlers}
          anchor={imagePanel?.anchor}
          onClose={closeImagePanel}
        />
      ) : null}

      {contextMenuState ? (
        <div
          ref={contextMenuRef}
          className="odv-context-menu"
          role="menu"
          data-odv-shortcuts="off"
          style={{ left: `${contextMenuLeft}px`, top: `${contextMenuTop}px` }}
          onKeyDown={handleContextMenuKeyDown}
        >
          {/* Read the selection aloud / stop: only with the read-aloud state provided. */}
          <ReadAloudMenuItem onDone={closeContextMenuRestoringFocus} />
          {canOpenMetadataFromContextMenu ? (
            <button
              type="button"
              className="odv-context-menu-item"
              role="menuitem"
              onClick={handleOpenMetadataFromContextMenu}
              title={t('thumbnails.contextMenu.showDocumentMetadata', {
                defaultValue: 'Show metadata for this document',
              })}
            >
              <span className="material-icons" aria-hidden="true">table_view</span>
              <span>
                {t('thumbnails.contextMenu.showDocumentMetadataLabel', {
                  defaultValue: 'Show document metadata',
                })}
              </span>
            </button>
          ) : null}
          {canHidePageFromSelection ? (
            <button
              type="button"
              className="odv-context-menu-item"
              role="menuitem"
              onClick={handleHidePageFromContextMenu}
              title={t('thumbnails.contextMenu.hidePageFromSelection', {
                defaultValue: 'Hide this page from the current selection',
              })}
            >
              <span className="material-icons" aria-hidden="true">remove_circle_outline</span>
              <span>
                {t('thumbnails.contextMenu.hidePageFromSelectionLabel', {
                  defaultValue: 'Hide this page',
                })}
              </span>
            </button>
          ) : null}
          {canHideDocumentFromSelection ? (
            <button
              type="button"
              className="odv-context-menu-item"
              role="menuitem"
              onClick={handleHideDocumentFromContextMenu}
              title={t('thumbnails.contextMenu.hideDocumentFromSelection', {
                document: contextMenuState.documentNumber || 1,
                total: contextMenuState.totalDocuments || 1,
                defaultValue: `Hide document ${contextMenuState.documentNumber || 1}/${contextMenuState.totalDocuments || 1} from the current selection`,
              })}
            >
              <span className="material-icons" aria-hidden="true">folder_off</span>
              <span>
                {`${t('thumbnails.contextMenu.hideDocumentFromSelectionLabelPrefix', {
                  defaultValue: 'Hide document',
                })} ${contextMenuState.documentNumber || 1}/${contextMenuState.totalDocuments || 1}`}
              </span>
            </button>
          ) : null}
          {canCloseCompareFromContextMenu ? (
            <button
              type="button"
              className="odv-context-menu-item"
              role="menuitem"
              onClick={handleCloseCompareFromContextMenu}
              title={t('thumbnails.contextMenu.closeCompare', {
                defaultValue: 'Close compare view',
              })}
            >
              <span className="material-icons" aria-hidden="true">close_fullscreen</span>
              <span>
                {t('thumbnails.contextMenu.closeCompareLabel', {
                  defaultValue: 'Close comparison',
                })}
              </span>
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
};

DocumentViewerRender.propTypes = {
  pageNumber: PropTypes.number.isRequired,
  zoom: PropTypes.number.isRequired,
  setZoom: PropTypes.func.isRequired,
  isComparing: PropTypes.bool.isRequired,
  activePane: PropTypes.oneOf(['primary', 'compare']),
  effectivePane: PropTypes.oneOf(['primary', 'compare']),
  onSetActivePane: PropTypes.func,
  pageEdits: PropTypes.instanceOf(Map),
  primaryImageProperties: PropTypes.shape({
    rotation: PropTypes.number.isRequired,
    brightness: PropTypes.number.isRequired,
    contrast: PropTypes.number.isRequired,
    grayscale: PropTypes.number,
    invert: PropTypes.bool,
  }).isRequired,
  compareImageProperties: PropTypes.shape({
    rotation: PropTypes.number.isRequired,
    brightness: PropTypes.number.isRequired,
    contrast: PropTypes.number.isRequired,
    grayscale: PropTypes.number,
    invert: PropTypes.bool,
  }).isRequired,
  documentRenderRef: PropTypes.shape({ current: PropTypes.any }).isRequired,
  comparePageNumber: PropTypes.oneOfType([PropTypes.number, PropTypes.oneOf([null])]),
  primaryVisiblePageNumber: PropTypes.number.isRequired,
  compareVisiblePageNumber: PropTypes.oneOfType([PropTypes.number, PropTypes.oneOf([null])]),
  totalVisiblePages: PropTypes.number.isRequired,
  compareRef: PropTypes.shape({ current: PropTypes.any }).isRequired,
  allPages: PropTypes.array.isRequired,
  zoomMode: PropTypes.oneOf(['FIT_PAGE', 'FIT_WIDTH', 'FIT_CUSTOM', 'ACTUAL_SIZE', 'CUSTOM']),
  customFitSizeLimits: PropTypes.shape({
    widthFactorPercent: PropTypes.number,
    heightFactorPercent: PropTypes.number,
    actualSizeFactorPercent: PropTypes.number,
  }),
  onToggleFitZoomMode: PropTypes.func,
  edgeScrollPageTurnConfig: PropTypes.shape({
    enabled: PropTypes.bool.isRequired,
    thresholdPx: PropTypes.number.isRequired,
    quietMs: PropTypes.number.isRequired,
    decayMs: PropTypes.number.isRequired,
  }),
  onEdgeScrollPreviousPage: PropTypes.func,
  onEdgeScrollNextPage: PropTypes.func,
  postZoomLeft: PropTypes.number.isRequired,
  postZoomRight: PropTypes.number.isRequired,
  bumpPostZoomLeft: PropTypes.func.isRequired,
  bumpPostZoomRight: PropTypes.func.isRequired,
  primaryTransform: PropTypes.shape({
    scale: PropTypes.number.isRequired,
    dx: PropTypes.number.isRequired,
    dy: PropTypes.number.isRequired,
    rotation: PropTypes.number.isRequired,
  }),
  compareTransform: PropTypes.shape({
    scale: PropTypes.number.isRequired,
    dx: PropTypes.number.isRequired,
    dy: PropTypes.number.isRequired,
    rotation: PropTypes.number.isRequired,
  }),
  onCompareTransformAction: PropTypes.func,
  compareImageHandlers: PropTypes.object,
  onPrimaryDisplayStateChange: PropTypes.func,
  selectionPanelEnabled: PropTypes.bool,
  onHidePageFromSelection: PropTypes.func,
  onHideDocumentFromSelection: PropTypes.func,
  onOpenDocumentMetadata: PropTypes.func,
  closeCompare: PropTypes.func,
};

export default React.memo(DocumentViewerRender);
