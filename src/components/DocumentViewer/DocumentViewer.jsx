// File: src/components/DocumentViewer/DocumentViewer.jsx
/**
 * File: src/components/DocumentViewer/DocumentViewer.jsx
 *
 * OpenDocViewer — Document Viewer (Container)
 *
 * PURPOSE
 *   Tie together:
 *     • Toolbar (actions, zoom, adjustments)
 *     • Thumbnails (navigation + selection reset)
 *     • Main renderer (canvas/img)
 *   This component wires ViewerContext state into the viewer UI and delegates
 *   heavy logic to the dedicated hook `useDocumentViewer`.
 *
 * ACCESSIBILITY
 *   - The scrollable viewer container remains focusable for scroll/assistive-tech workflows.
 *   - Viewer shortcuts are handled globally and are suspended only inside editable/form contexts
 *     or active modal dialogs.
 *
 * @returns {React.ReactElement}
 */
import React, { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import DocumentViewerToolbar from './DocumentViewerToolbar.jsx';
import ToolbarEndActions from '../DocumentToolbar/ToolbarEndActions.jsx';
import DocumentViewerThumbnails from './DocumentViewerThumbnails.jsx';
import DocumentViewerRender from './DocumentViewerRender.jsx';
import ReadAloudProvider from '../ReadAloudProvider.jsx';
import CompareOverlayView from './CompareOverlayView.jsx';
import CompareCurtainView from './CompareCurtainView.jsx';
import PrintSelectionWorkspace from '../PrintSelectionWorkspace.jsx';
import PrintPipelineDialogs from '../DocumentToolbar/PrintPipelineDialogs.jsx';
import usePrintPipeline from '../DocumentToolbar/usePrintPipeline.js';
import ThumbnailPaneEdge from './ThumbnailPaneEdge.jsx';
import logger from '../../logging/systemLogger.js';
import ViewerContext from '../../contexts/viewerContext.js';
import { useDocumentViewer } from './useDocumentViewer.js';
import { resolveShownCompareViews } from './hooks/useCompareOverlay.js';
import { usePaneWidth } from './hooks/usePaneWidth.js';
import { useLayerMouseMove } from './hooks/useLayerMouseMove.js';
import { COMPARE_SIDE_PANEL_WIDTH } from '../../utils/compareOverlay.js';
import { selectCompareTransform, splitTransformRotation } from '../../utils/compareTransform.js';
import useNavigationModifierState from '../../hooks/useNavigationModifierState.js';
import DocumentMetadataOverlayDialog from '../DocumentMetadataOverlayDialog.jsx';
import DocumentMetadataMatrixOverlayDialog from '../DocumentMetadataMatrixOverlayDialog.jsx';
import SignatureDetailsDialog from '../SignatureDetailsDialog.jsx';
import SignatureOverviewDialog from '../SignatureOverviewDialog.jsx';
import ViewerProblemNotice from '../ViewerProblemNotice.jsx';
import {
  buildDocumentMetadataMatrixView,
  buildDocumentMetadataView,
  getPageCountsByDocumentId,
} from '../../utils/documentMetadata.js';
import {
  buildSignatureDocuments,
  findSignatureDocumentBySourceKey,
  getPageSignatureDocumentKey,
  summarizeSignatureDocuments,
} from '../../utils/pdfSignatureDocuments.js';
import {
  getRuntimeConfig,
  getPdfSignatureUncheckedSeverity,
  getPrintSelectionWorkspaceConfig,
  getViewerEdgeScrollPageTurnConfig,
  isDocumentMetadataUiEnabled,
  isPageTextEnabled,
  isReadAloudEnabled,
} from '../../utils/runtimeConfig.js';

const DocumentViewer = () => {
  const {
    allPages,
    bundle,
    loadingRunActive,
    documentLoadingConfig,
    memoryPressureStage,
    error,
    pageLoadState,
    signatureReports,
    setSignaturePrioritySourceKey,
    getSignatureSourceFileName,
    setOcrFocusPageIndexes,
    setOcrSuspended,
    compareTransforms,
    compareOverlay,
    dispatchCompareOverlay,
  } = useContext(ViewerContext);
  const { t } = useTranslation('common');
  const navigationModifierState = useNavigationModifierState();

  const {
    pageNumber,
    pageNumberDisplay,
    renderPageNumber,
    setPageNumber,
    setVisiblePageNumber,
    thumbnailSelectionPageNumber,
    compareThumbnailPageNumber,
    zoom,
    setZoom,
    isComparing,
    activePane,
    setActivePane,
    comparePageNumber,
    renderComparePageNumber,
    setComparePageNumber,
    setVisibleComparePageNumber,
    isPrintDialogOpen,
    openPrintDialog,
    closePrintDialog,
    printSelectionWorkspaceOpen,
    openPrintSelectionWorkspace,
    cancelPrintSelectionWorkspace,
    savePrintSelectionWorkspace,
    customPrintSelectionActive,
    customPrintSelectionSequence,
    initialPrintSelectionWorkspaceSequence,
    primaryImageProperties,
    compareImageProperties,
    pageEdits,
    isExpanded,
    thumbnailWidth,
    thumbnailWidthMax,
    thumbnailCollapseHint,
    thumbnailPaneEdge,
    viewerContainerRef,
    thumbnailsContainerRef,
    documentRenderRef,
    compareRef,
    handlePrimaryDisplayStateChange,
    goToPreviousPage,
    goToNextPage,
    goToFirstPage,
    goToLastPage,
    goToPreviousDocument,
    goToNextDocument,
    goToFirstDocument,
    goToLastDocument,
    zoomIn,
    zoomOut,
    actualSize,
    fitToScreen,
    fitToCustomWidth,
    fitToWidth,
    toggleFitZoomMode,
    handleContainerClick,
    handleCompare,
    closeCompare,
    handleRotationChange,
    handleBrightnessChange,
    handleContrastChange,
    resetImageProperties,
    compareImageHandlers,
    selectForCompare,
    setIsExpanded,
    zoomState,
    setZoomMode,
    customFitWidthFactorPercent,
    customFitSizeLimits,
    configuredCustomFitSizeLimits,
    userCustomFitSizeLimits,
    configuredCustomFitWidthFactorPercent,
    userDefaultZoomMode,
    configuredDefaultZoomMode,
    setCustomFitWidthFactorPercent,
    setCustomFitSizeLimits,
    setDefaultZoomModePreference,
    postZoomLeft,
    postZoomRight,
    bumpPostZoomLeft,
    bumpPostZoomRight,
    primaryTransform,
    compareTransform,
    viewTransforms,
    dispatchCompareTransform,
    compareOverlayOpen,
    openCompareOverlay,
    closeCompareOverlay,
    compareCalibrated,
    compareCurtainOpen,
    openCompareCurtain,
    switchCompareCurtainToOverlay,
    leaveCompareViews,
    viewerPages,
    totalPages,
    totalPagesDisplay,
    visibleOriginalPageNumbers,
    documentNavigationEnabled,
    primaryDocumentNavigation,
    compareDocumentNavigation,
    selectionPanelEnabled,
    printEnabled,
    selectionActive,
    draftSelectionDirty,
    clearSelectionFilter,
    hidePageFromSelection,
    hideDocumentFromSelection,
  } = useDocumentViewer();
  // Render gate: a view disabled in the runtime config is never shown, even with a stale open flag.
  const shownCompareViews = resolveShownCompareViews({ overlayOpen: compareOverlayOpen, curtainOpen: compareCurtainOpen });
  // The overlay and curtain views replace the toolbar and the viewer surface while open.
  const compareViewOpen = shownCompareViews.overlay || shownCompareViews.curtain;
  // The width of the overlay view's side panel is kept here: the view is unmounted while the
  // curtain view is shown and whenever it is left, and comes back at the width it had.
  const compareSidePanel = usePaneWidth(COMPARE_SIDE_PANEL_WIDTH);
  // Whether dragging moves each layer in those views is kept here for the same reason: a choice
  // made in one view holds in the other and when the views are opened again.
  const compareMouseMove = useLayerMouseMove();
  // The overlay and curtain views have a rotation of their own (the alignment's, read from the
  // context as it is). Their canvases draw that quarter turn, not the ordinary viewer's, so a
  // page turned in one kind of view is never turned in the other (utils/compareTransform.js).
  const alignedQuarterTurnA = splitTransformRotation(selectCompareTransform(compareTransforms, 'primary').rotation).quarterTurn;
  const alignedQuarterTurnB = splitTransformRotation(selectCompareTransform(compareTransforms, 'compare').rotation).quarterTurn;
  const alignedImagePropertiesA = useMemo(
    () => ({ ...primaryImageProperties, rotation: alignedQuarterTurnA }),
    [alignedQuarterTurnA, primaryImageProperties]
  );
  const alignedImagePropertiesB = useMemo(
    () => ({ ...compareImageProperties, rotation: alignedQuarterTurnB }),
    [alignedQuarterTurnB, compareImageProperties]
  );

  const isDocumentLoading = useMemo(() => {
    if (loadingRunActive) return true;
    if (!pageLoadState) return false;
    if ((Number(pageLoadState.expectedPages) || 0) <= 0) return false;
    return !pageLoadState.allPagesReady;
  }, [loadingRunActive, pageLoadState]);

  const [metadataOverlayState, setMetadataOverlayState] = useState(null);
  const [isMetadataMatrixOpen, setIsMetadataMatrixOpen] = useState(false);
  const [signatureDialogState, setSignatureDialogState] = useState(null);
  const signatureOpenerRef = useRef(null);
  const [isSignatureOverviewOpen, setIsSignatureOverviewOpen] = useState(false);
  const signatureOverviewOpenerRef = useRef(null);
  const [printSelectionZoomPercent] = useState(120);
  const [printSelectionToolbarState, setPrintSelectionToolbarState] = useState(null);
  const metadataUiEnabled = useMemo(() => isDocumentMetadataUiEnabled(getRuntimeConfig()), []);
  const edgeScrollPageTurnConfig = useMemo(() => getViewerEdgeScrollPageTurnConfig(getRuntimeConfig()), []);
  const printSelectionWorkspaceConfig = useMemo(() => getPrintSelectionWorkspaceConfig(getRuntimeConfig()), []);

  // The page counts are read only while the table is open; the pages change with every render.
  const metadataPageCounts = useMemo(
    () => (metadataUiEnabled && isMetadataMatrixOpen ? getPageCountsByDocumentId(allPages) : null),
    [allPages, isMetadataMatrixOpen, metadataUiEnabled]
  );
  const metadataMatrixView = useMemo(
    () => (metadataUiEnabled ? buildDocumentMetadataMatrixView(bundle, metadataPageCounts) : null),
    [bundle, metadataPageCounts, metadataUiEnabled]
  );
  const canOpenMetadataMatrix = metadataUiEnabled
    && !!metadataMatrixView
    && Array.isArray(metadataMatrixView.columns)
    && metadataMatrixView.columns.length > 0;

  const openDocumentMetadataForOriginalIndex = useCallback((originalIndex) => {
    if (!metadataUiEnabled) return false;
    const safeOriginalIndex = Math.max(0, Math.floor(Number(originalIndex) || 0));
    const sourcePage = Array.isArray(allPages) ? (allPages[safeOriginalIndex] || null) : null;
    const documentId = String(sourcePage?.documentId || '').trim();
    if (!documentId) return false;

    const metadataView = buildDocumentMetadataView(bundle, documentId);
    if (!metadataView) return false;

    setMetadataOverlayState({
      metadataView,
      documentNumber: Math.max(0, Number(sourcePage?.documentNumber) || 0),
      totalDocuments: Math.max(0, Number(sourcePage?.totalDocuments) || 0),
    });
    return true;
  }, [allPages, bundle, metadataUiEnabled]);

  const closeMetadataOverlay = useCallback(() => {
    setMetadataOverlayState(null);
  }, []);

  const openMetadataMatrix = useCallback(() => {
    if (!canOpenMetadataMatrix) return false;
    setMetadataOverlayState(null);
    setIsMetadataMatrixOpen(true);
    return true;
  }, [canOpenMetadataMatrix]);

  const closeMetadataMatrix = useCallback(() => {
    setIsMetadataMatrixOpen(false);
  }, []);

  // Signature reports are cached per file; the strip, the dialogs and the toolbar overview work
  // per document (one document can consist of several files).
  // Site switch for not-checked signatures, read once; severity is presentation, never cached.
  const signatureUncheckedSeverity = useMemo(() => getPdfSignatureUncheckedSeverity(getRuntimeConfig()), []);
  const signatureDocuments = useMemo(
    () => buildSignatureDocuments(allPages, signatureReports, {
      getFileName: getSignatureSourceFileName,
      uncheckedSeverity: signatureUncheckedSeverity,
    }),
    [allPages, getSignatureSourceFileName, signatureReports, signatureUncheckedSeverity]
  );
  const signatureSummary = useMemo(
    () => summarizeSignatureDocuments(signatureDocuments, { uncheckedSeverity: signatureUncheckedSeverity }),
    [signatureDocuments, signatureUncheckedSeverity]
  );

  /**
   * Open the signature details dialog for the document that contains a file (sourceKey), with
   * that file's tab preselected. The opener element (the signature symbol or the overview's
   * "Details" button) is remembered so focus returns to it.
   * @param {string} sourceKey
   * @param {(HTMLElement|null)} [openerElement]
   * @returns {boolean}
   */
  const openSignatureDialog = useCallback((sourceKey, openerElement = null) => {
    const key = String(sourceKey || '');
    const signatureDocument = findSignatureDocumentBySourceKey(signatureDocuments, key);
    if (!signatureDocument) return false;
    signatureOpenerRef.current = openerElement || null;
    setSignatureDialogState({ documentKey: signatureDocument.key, sourceKey: key });
    return true;
  }, [signatureDocuments]);

  const closeSignatureDialog = useCallback(() => {
    setSignatureDialogState(null);
  }, []);

  const currentPage = useMemo(() => {
    const pages = Array.isArray(allPages) ? allPages : [];
    const index = Math.max(1, Number(pageNumberDisplay) || 1) - 1;
    return pages[index] || null;
  }, [allPages, pageNumberDisplay]);

  const signatureDialogDocument = useMemo(
    () => (signatureDialogState
      ? signatureDocuments.find((doc) => doc.key === signatureDialogState.documentKey) || null
      : null),
    [signatureDialogState, signatureDocuments]
  );

  useEffect(() => {
    setSignaturePrioritySourceKey?.(String(currentPage?.sourceKey || ''));
  }, [currentPage?.sourceKey, setSignaturePrioritySourceKey]);

  // OCR focus (no-op while OCR is off): the rendered page, and the compare page while comparing.
  // Nothing is recognised while comparing (see `pageTextSuspended` below); the focus is kept
  // current so the queue goes on from the right page when the compare mode is left.
  useEffect(() => {
    if (typeof setOcrFocusPageIndexes !== 'function') return;
    const focus = [];
    const primary = Number(renderPageNumber) - 1;
    if (Number.isInteger(primary) && primary >= 0) focus.push(primary);
    const compare = Number(renderComparePageNumber) - 1;
    if (isComparing && Number.isInteger(compare) && compare >= 0) focus.push(compare);
    setOcrFocusPageIndexes(focus);
  }, [isComparing, renderComparePageNumber, renderPageNumber, setOcrFocusPageIndexes]);

  // The pages' text is off in every compare mode: side by side, and the overlay and curtain
  // views. The provider then shows no text layer and starts no new recognition, the toolbar
  // offers no search and nothing is read aloud. A layout effect, so a text layer is never
  // painted over a compared page. A no-op in the provider while pages have no text.
  const pageTextSuspended = !!isComparing || compareViewOpen;
  useLayoutEffect(() => {
    if (typeof setOcrSuspended !== 'function') return undefined;
    setOcrSuspended(pageTextSuspended);
    return undefined;
  }, [pageTextSuspended, setOcrSuspended]);
  useEffect(() => () => {
    if (typeof setOcrSuspended === 'function') setOcrSuspended(false);
  }, [setOcrSuspended]);

  const openSignatureOverview = useCallback((openerElement = null) => {
    if (!signatureSummary) return false;
    signatureOverviewOpenerRef.current = openerElement || null;
    setIsSignatureOverviewOpen(true);
    return true;
  }, [signatureSummary]);

  const closeSignatureOverview = useCallback(() => {
    setIsSignatureOverviewOpen(false);
  }, []);

  /** Overview row activation: show the document's first page and keep the overview open. */
  const navigateToSignatureDocument = useCallback((signatureDocument) => {
    const firstPageNumber = Math.max(1, Number(signatureDocument?.firstPageNumber) || 1);
    setPageNumber(firstPageNumber);
  }, [setPageNumber]);

  const openSignatureDocumentDetails = useCallback((signatureDocument, openerElement = null) => {
    const sourceKey = String(signatureDocument?.signedFiles?.[0]?.sourceKey || '');
    return openSignatureDialog(sourceKey, openerElement);
  }, [openSignatureDialog]);

  useEffect(() => {
    if (!canOpenMetadataMatrix) {
      setIsMetadataMatrixOpen(false);
    }
  }, [canOpenMetadataMatrix]);

  useEffect(() => {
    if (!printSelectionWorkspaceOpen) setPrintSelectionToolbarState(null);
  }, [printSelectionWorkspaceOpen]);

  useEffect(() => {
    /** @param {*} target */
    const isEditableTarget = (target) => {
      if (!(target instanceof Element)) return false;
      if (target.isContentEditable) return true;
      return !!target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"], [data-odv-shortcuts="off"]');
    };

    /** @returns {boolean} */
    const hasActiveModalDialog = () => (typeof document !== 'undefined')
      && !!document.querySelector('[role="dialog"][aria-modal="true"], dialog[open][aria-modal="true"]');

    /** @param {KeyboardEvent} event */
    const onKeyDown = (event) => {
      if (printSelectionWorkspaceOpen || compareViewOpen) return;
      if (!canOpenMetadataMatrix) return;
      if (event.defaultPrevented || event.isComposing) return;
      const key = String(event.key || '').toLowerCase();
      if (key !== 'm') return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (hasActiveModalDialog()) return;
      if (isEditableTarget(event.target) || isEditableTarget(document.activeElement)) return;
      event.preventDefault();
      openMetadataMatrix();
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [canOpenMetadataMatrix, compareViewOpen, openMetadataMatrix, printSelectionWorkspaceOpen]);

  const viewerRuntimeStatus = useMemo(() => {
    if (error) {
      return {
        ledState: 'error',
        title: t('viewer.modeIndicator.error', { defaultValue: 'Viewer loading error' }),
      };
    }

    const currentStage = String(memoryPressureStage || 'normal').toLowerCase();
    if (currentStage === 'hard') {
      return {
        ledState: 'error',
        title: t('viewer.modeIndicator.hardMemory', { defaultValue: 'Hard memory protection active' }),
      };
    }

    const renderStrategy = String(documentLoadingConfig?.render?.strategy || 'eager-nearby').toLowerCase();
    const mode = String(documentLoadingConfig?.mode || 'auto').toLowerCase();
    if (currentStage !== 'normal' || mode === 'memory' || renderStrategy === 'lazy-viewport') {
      return {
        ledState: 'warning',
        title: t('viewer.modeIndicator.memory', { defaultValue: 'Memory-efficient mode active' }),
      };
    }

    return {
      ledState: 'ready',
      title: t('viewer.modeIndicator.performance', { defaultValue: 'Performance mode active' }),
    };
  }, [documentLoadingConfig?.mode, documentLoadingConfig?.render?.strategy, error, memoryPressureStage, t]);


  const hasVisiblePages = totalPages > 0;
  const effectivePrintSelectionPageNumbers = customPrintSelectionActive
    ? (customPrintSelectionSequence || [])
    : visibleOriginalPageNumbers;
  const hasPrintableSelection = customPrintSelectionActive
    ? effectivePrintSelectionPageNumbers.length > 0
    : selectionActive && visibleOriginalPageNumbers.length > 0;
  const showEmptySelectionState = selectionActive && !hasVisiblePages;
  const canOpenPrintSelectionWorkspace = printSelectionWorkspaceConfig.enabled
    && selectionPanelEnabled
    && !isDocumentLoading
    && Array.isArray(allPages)
    && allPages.length > 0
    && pageLoadState?.allPagesReady === true;
  const effectivePane = useMemo(() => {
    if (!isComparing) return 'primary';
    const basePane = activePane === 'compare' ? 'compare' : 'primary';
    if (!navigationModifierState.shift) return basePane;
    return basePane === 'compare' ? 'primary' : 'compare';
  }, [activePane, isComparing, navigationModifierState.shift]);

  // The ONE print pipeline: the toolbar and both compare views open the same dialog and submit
  // through the same path. It lives here so it stays mounted while a compare view replaces the toolbar.
  const printPipeline = usePrintPipeline({
    printEnabled: printEnabled && !printSelectionWorkspaceOpen,
    isDocumentLoading,
    memoryPressureStage,
    pageNumber,
    pageNumberDisplay,
    totalPages,
    totalPagesDisplay,
    comparePageNumber,
    comparePageNumberDisplay: renderComparePageNumber,
    setComparePageNumber,
    isComparing,
    sessionTotalPages: totalPagesDisplay,
    allPages: allPages || [],
    bundle: bundle || null,
    hasActiveSelection: hasPrintableSelection,
    visibleOriginalPageNumbers: effectivePrintSelectionPageNumbers,
    selectionIncludedCount: effectivePrintSelectionPageNumbers.length,
    printSelectionSequenceLocked: hasPrintableSelection,
    documentRenderRef,
    // Whether DocumentViewerRender, which fills documentRenderRef, is rendered below.
    pageViewShown: !compareViewOpen && !printSelectionWorkspaceOpen && !showEmptySelectionState,
    compareRef,
    viewerContainerRef,
    pageEdits,
    pageEditsZoom: zoom,
    isPrintDialogOpen,
    openPrintDialog,
    closePrintDialog,
  });
  const { openComposedPrintDialog } = printPipeline;
  // The compare views host the print dialog while they replace the toolbar (only one is shown).
  const comparePrintDialogs = <PrintPipelineDialogs pipeline={printPipeline} />;
  // The compare views' toolbars end as the ordinary one does, with settings and help. Without
  // the ordinary toolbar's print pipeline the About dialog offers no benchmarks there.
  const compareToolbarEnd = (
    <ToolbarEndActions
      statusLedState={viewerRuntimeStatus.ledState}
      statusLedTitle={viewerRuntimeStatus.title}
      userDefaultZoomMode={userDefaultZoomMode}
      configuredDefaultZoomMode={configuredDefaultZoomMode}
      onDefaultZoomModeChange={setDefaultZoomModePreference}
      userCustomFitSizeLimits={userCustomFitSizeLimits}
      onCustomFitWidthFactorChange={setCustomFitWidthFactorPercent}
      onCustomFitSizeLimitsChange={setCustomFitSizeLimits}
    />
  );
  const comparePrintDisabled = !printPipeline.toolbarPrintEnabled || printPipeline.isPdfOutputLocked;

  const prevPageDisabled = pageNumber <= 1;
  const nextPageDisabled = pageNumber >= totalPages;
  const firstPageDisabled = pageNumber <= 1;
  const lastPageDisabled = pageNumber >= totalPages;
  logger.debug('Rendering DocumentViewer', {
    totalSessionPages: Array.isArray(allPages) ? allPages.length : 0,
    totalVisiblePages: totalPages,
    readyPages: pageLoadState?.readyPages,
    expectedPages: pageLoadState?.expectedPages,
    isDocumentLoading,
    selectionActive,
  });

  const handleViewerContextMenu = useMemo(() => {
    /**
     * @param {*} target
     * @returns {boolean}
     */
    const allowNativeContextMenu = (target) => {
      if (!(target instanceof Element)) return false;
      return !!target.closest(
        'input, textarea, select, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"], [data-odv-allow-native-contextmenu="true"]'
      );
    };

    /**
     * @param {*} event
     * @returns {void}
     */
    return (event) => {
      if (allowNativeContextMenu(event?.target)) return;
      event?.preventDefault?.();
    };
  }, []);

  // Read-aloud state for the page's context menu and the settings dialog, only while pages can
  // have a text layer (OCR, or a PDF page's own text without it) and read-aloud is on; otherwise the children render as they are and nothing follows the
  // selection or touches speech synthesis.
  // While two pages are compared the provider stays mounted (the tree below must not remount)
  // but is told to stand down: a reading stops and the context menu offers none.
  const readAloudOn = isPageTextEnabled() && isReadAloudEnabled();
  const ReadAloudScope = readAloudOn ? ReadAloudProvider : React.Fragment;
  const readAloudScopeProps = readAloudOn ? { suspended: pageTextSuspended } : {};

  return (
    <ReadAloudScope {...readAloudScopeProps}>
    <div
      className="document-viewer-container"
      onClick={handleContainerClick}
      onContextMenu={handleViewerContextMenu}
      role="region"
      aria-label={t('viewer.aria.containerRegion')}
    >
      {shownCompareViews.overlay ? (
        <CompareOverlayView
          pageNumberA={renderPageNumber}
          pageNumberB={renderComparePageNumber}
          allPages={allPages}
          zoom={zoom}
          setZoom={setZoom}
          zoomMode={zoomState?.mode}
          customFitSizeLimits={customFitSizeLimits}
          imagePropertiesA={alignedImagePropertiesA}
          imagePropertiesB={alignedImagePropertiesB}
          transforms={compareTransforms}
          onTransformAction={dispatchCompareTransform}
          imageHandlers={compareImageHandlers}
          overlay={compareOverlay}
          onOverlayAction={dispatchCompareOverlay}
          sidePanel={compareSidePanel}
          mouseMove={compareMouseMove}
          onClose={closeCompareOverlay}
          onOpenCurtain={openCompareCurtain}
          onPrint={printEnabled ? openComposedPrintDialog : undefined}
          printDisabled={comparePrintDisabled}
          printDialogs={comparePrintDialogs}
          toolbarEnd={compareToolbarEnd}
        />
      ) : null}

      {shownCompareViews.curtain ? (
        <CompareCurtainView
          pageNumberA={renderPageNumber}
          pageNumberB={renderComparePageNumber}
          allPages={allPages}
          zoom={zoom}
          setZoom={setZoom}
          zoomMode={zoomState?.mode}
          customFitSizeLimits={customFitSizeLimits}
          imagePropertiesA={alignedImagePropertiesA}
          imagePropertiesB={alignedImagePropertiesB}
          transforms={compareTransforms}
          sidePanel={compareSidePanel}
          mouseMove={compareMouseMove}
          onClose={leaveCompareViews}
          onOpenOverlay={switchCompareCurtainToOverlay}
          onTransformAction={dispatchCompareTransform}
          imageHandlers={compareImageHandlers}
          onPrint={printEnabled ? openComposedPrintDialog : undefined}
          printDisabled={comparePrintDisabled}
          printDialogs={comparePrintDialogs}
          toolbarEnd={compareToolbarEnd}
        />
      ) : null}

      {compareViewOpen ? null : (
      <DocumentViewerToolbar
        runtimeStatusLedState={viewerRuntimeStatus.ledState}
        runtimeStatusLedTitle={viewerRuntimeStatus.title}
        pageNumber={pageNumber}
        pageNumberDisplay={pageNumberDisplay}
        setPageNumber={setPageNumber}
        setVisiblePageNumber={setVisiblePageNumber}
        setComparePageNumber={setComparePageNumber}
        setVisibleComparePageNumber={setVisibleComparePageNumber}
        totalPages={totalPages}
        isDocumentLoading={isDocumentLoading}
        pageLoadState={pageLoadState}

        zoom={zoom}
        setZoom={setZoom}
        zoomIn={zoomIn}
        zoomOut={zoomOut}
        actualSize={actualSize}
        fitToScreen={fitToScreen}
        fitToCustomWidth={fitToCustomWidth}
        fitToWidth={fitToWidth}
        zoomState={zoomState}
        setZoomMode={setZoomMode}
        customFitWidthFactorPercent={customFitWidthFactorPercent}
        customFitSizeLimits={customFitSizeLimits}
        configuredCustomFitSizeLimits={configuredCustomFitSizeLimits}
        userCustomFitSizeLimits={userCustomFitSizeLimits}
        configuredCustomFitWidthFactorPercent={configuredCustomFitWidthFactorPercent}
        userDefaultZoomMode={userDefaultZoomMode}
        configuredDefaultZoomMode={configuredDefaultZoomMode}
        setCustomFitWidthFactorPercent={setCustomFitWidthFactorPercent}
        setCustomFitSizeLimits={setCustomFitSizeLimits}
        setDefaultZoomModePreference={setDefaultZoomModePreference}

        printSelectionSequenceLocked={hasPrintableSelection}
        printSelectionWorkspaceEnabled={printSelectionWorkspaceConfig.enabled}
        printSelectionWorkspaceActive={printSelectionWorkspaceOpen}
        printSelectionWorkspaceToolbarState={printSelectionToolbarState}
        canOpenPrintSelectionWorkspace={canOpenPrintSelectionWorkspace}
        openPrintSelectionWorkspace={openPrintSelectionWorkspace}
        allPages={allPages || []}

        isComparing={isComparing}
        activePane={activePane}
        handleCompare={handleCompare}
        comparePageNumber={comparePageNumber}
        comparePageNumberDisplay={renderComparePageNumber}
        primaryImageProperties={primaryImageProperties}
        compareImageProperties={compareImageProperties}
        compareTransforms={viewTransforms}
        handleRotationChange={handleRotationChange}
        handleBrightnessChange={handleBrightnessChange}
        handleContrastChange={handleContrastChange}
        resetImageProperties={resetImageProperties}
        isExpanded={isExpanded}
        setIsExpanded={setIsExpanded}

        documentRenderRef={documentRenderRef}
        printPipeline={printPipeline}

        prevPageDisabled={prevPageDisabled}
        nextPageDisabled={nextPageDisabled}
        firstPageDisabled={firstPageDisabled}
        lastPageDisabled={lastPageDisabled}
        goToPreviousPage={goToPreviousPage}
        goToNextPage={goToNextPage}
        goToFirstPage={goToFirstPage}
        goToLastPage={goToLastPage}
        goToPreviousDocument={goToPreviousDocument}
        goToNextDocument={goToNextDocument}
        goToFirstDocument={goToFirstDocument}
        goToLastDocument={goToLastDocument}
        documentNavigationEnabled={documentNavigationEnabled}
        primaryDocumentNavigation={primaryDocumentNavigation}
        compareDocumentNavigation={compareDocumentNavigation}
        navigationModifierState={navigationModifierState}
        signatureSummary={signatureSummary}
        onOpenSignatureOverview={openSignatureOverview}
        canOpenCompareOverlay={isComparing && renderComparePageNumber != null}
        openCompareOverlay={openCompareOverlay}
        compareCalibrated={compareCalibrated}
        openCompareCurtain={openCompareCurtain}
      />
      )}

      <ViewerProblemNotice
        error={error}
        pageLoadState={pageLoadState}
        loadingRunActive={loadingRunActive}
      />

      {compareViewOpen ? null : printSelectionWorkspaceOpen ? (
        <PrintSelectionWorkspace
          allPages={allPages || []}
          bundle={bundle || null}
          initialSequence={initialPrintSelectionWorkspaceSequence}
          documentHeaderTemplate={printSelectionWorkspaceConfig.documentHeaderTemplate}
          previewInfoTemplate={printSelectionWorkspaceConfig.previewInfoTemplate}
          zoomPercent={printSelectionZoomPercent}
          onToolbarStateChange={setPrintSelectionToolbarState}
          onSave={savePrintSelectionWorkspace}
          onCancel={cancelPrintSelectionWorkspace}
          pageEdits={pageEdits}
        />
      ) : (
        <div
          className="document-viewer-wrapper"
          ref={viewerContainerRef}
          id="viewerContainer"
          tabIndex={0}
          aria-label={t('viewer.aria.main')}
        >
        {thumbnailWidth > 0 ? (
            <div className={`thumbnail-pane-column${thumbnailCollapseHint ? ' is-collapse-hint' : ''}`} style={{ width: `${thumbnailWidth}px`, minWidth: `${thumbnailWidth}px`, flexShrink: 0 }}>
              <DocumentViewerThumbnails
                allPages={viewerPages}
                pageNumber={thumbnailSelectionPageNumber}
                setPageNumber={setPageNumber}
                thumbnailsContainerRef={thumbnailsContainerRef}
                width={thumbnailWidth}
                selectForCompare={selectForCompare}
                isComparing={isComparing}
                comparePageNumber={compareThumbnailPageNumber}
                pageEdits={pageEdits}
                activePane={activePane}
                navigationModifierState={navigationModifierState}
                selectionPanelEnabled={selectionPanelEnabled}
                draftSelectionDirty={draftSelectionDirty}
                selectionActive={selectionActive}
                clearSelectionFilter={clearSelectionFilter}
                hidePageFromSelection={hidePageFromSelection}
                hideDocumentFromSelection={hideDocumentFromSelection}
                onOpenDocumentMetadata={metadataUiEnabled ? openDocumentMetadataForOriginalIndex : undefined}
                onOpenSignatures={openSignatureDialog}
                signatureDocuments={signatureDocuments}
              />
            </div>
        ) : null}
        {/* The pane's edge is its one width control and stays in place while the pane is hidden. */}
        <ThumbnailPaneEdge
          width={thumbnailWidth}
          maxWidth={thumbnailWidthMax}
          onDragStart={thumbnailPaneEdge.onDragStart}
          onDrag={thumbnailPaneEdge.onDrag}
          onDragEnd={thumbnailPaneEdge.onDragEnd}
          onKey={thumbnailPaneEdge.onKey}
          onResetWidth={thumbnailPaneEdge.onResetWidth}
          onShow={thumbnailPaneEdge.onShow}
        />

        {showEmptySelectionState ? (
          <div className="viewer-empty-state" role="status" aria-live="polite">
            <div className="viewer-empty-state-card">
              <span className="material-icons viewer-empty-state-icon" aria-hidden="true">filter_alt_off</span>
              <h2>{t('viewer.selectionEmpty.title', { defaultValue: 'No pages remain in the current selection' })}</h2>
              <p>{t('viewer.selectionEmpty.description', { defaultValue: 'The active selection currently hides every page. Reset the selection to show the full session again.' })}</p>
              <div className="viewer-empty-state-actions">
                <button
                  type="button"
                  className="viewer-empty-state-button primary"
                  onClick={clearSelectionFilter}
                >
                  {t('viewer.selectionEmpty.showAll', { defaultValue: 'Show all pages' })}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <DocumentViewerRender
            pageNumber={renderPageNumber}
            zoom={zoom}
            setZoom={setZoom}
            isComparing={isComparing}
            activePane={activePane}
            effectivePane={effectivePane}
            onSetActivePane={setActivePane}
            primaryImageProperties={primaryImageProperties}
            compareImageProperties={compareImageProperties}
            pageEdits={pageEdits}
            documentRenderRef={documentRenderRef}
            comparePageNumber={renderComparePageNumber}
            primaryVisiblePageNumber={pageNumber}
            compareVisiblePageNumber={comparePageNumber}
            totalVisiblePages={totalPages}
            compareRef={compareRef}
            allPages={allPages}
            zoomMode={zoomState?.mode}
            customFitSizeLimits={customFitSizeLimits}
            onToggleFitZoomMode={toggleFitZoomMode}
            edgeScrollPageTurnConfig={edgeScrollPageTurnConfig}
            onEdgeScrollPreviousPage={goToPreviousPage}
            onEdgeScrollNextPage={goToNextPage}
            postZoomLeft={postZoomLeft}
            postZoomRight={postZoomRight}
            bumpPostZoomLeft={bumpPostZoomLeft}
            bumpPostZoomRight={bumpPostZoomRight}
            primaryTransform={primaryTransform}
            compareTransform={compareTransform}
            onCompareTransformAction={dispatchCompareTransform}
            compareImageHandlers={compareImageHandlers}
            onPrimaryDisplayStateChange={handlePrimaryDisplayStateChange}
            selectionPanelEnabled={selectionPanelEnabled}
            onHidePageFromSelection={hidePageFromSelection}
            onHideDocumentFromSelection={hideDocumentFromSelection}
            onOpenDocumentMetadata={metadataUiEnabled ? openDocumentMetadataForOriginalIndex : undefined}
            closeCompare={closeCompare}
          />
        )}
      </div>
      )}

      <DocumentMetadataOverlayDialog
        isOpen={metadataUiEnabled && !!metadataOverlayState}
        onClose={closeMetadataOverlay}
        metadataView={metadataOverlayState?.metadataView || null}
        documentNumber={metadataOverlayState?.documentNumber ?? null}
        totalDocuments={metadataOverlayState?.totalDocuments ?? null}
        canOpenMatrix={canOpenMetadataMatrix}
        onOpenMatrix={openMetadataMatrix}
      />

      <DocumentMetadataMatrixOverlayDialog
        isOpen={metadataUiEnabled && isMetadataMatrixOpen}
        onClose={closeMetadataMatrix}
        matrixView={metadataMatrixView}
      />

      <SignatureOverviewDialog
        isOpen={isSignatureOverviewOpen && !!signatureSummary}
        onClose={closeSignatureOverview}
        documents={signatureDocuments}
        activeDocumentKey={getPageSignatureDocumentKey(currentPage)}
        onNavigate={navigateToSignatureDocument}
        onOpenDetails={openSignatureDocumentDetails}
        suspended={!!signatureDialogDocument}
        returnFocusRef={signatureOverviewOpenerRef}
        uncheckedSeverity={signatureUncheckedSeverity}
      />

      <SignatureDetailsDialog
        isOpen={!!signatureDialogDocument}
        onClose={closeSignatureDialog}
        document={signatureDialogDocument}
        initialSourceKey={signatureDialogState?.sourceKey || ''}
        returnFocusRef={signatureOpenerRef}
        uncheckedSeverity={signatureUncheckedSeverity}
      />
    </div>
    </ReadAloudScope>
  );
};

export default React.memo(DocumentViewer);
