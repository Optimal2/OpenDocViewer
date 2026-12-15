// File: src/components/DocumentViewer/CompareOverlayView.jsx
/**
 * File: src/components/DocumentViewer/CompareOverlayView.jsx
 *
 * Overlay view of the compare mode: the two compared pages stacked in one coordinate space,
 * page A (left/primary) below and page B (right/compare) above, so differences show through.
 *
 *   [leave] [swap] [reset] [copy] [print] | Opacity [——●——] 50 % | [Transparency|Curtain]   [gear] [help]
 *   ┌ side panel ─────┐ ║ ┌ stage ───────────────────────────────────────────────────────┐
 *   │ Layer 1 (page A)│ ║ │ page A with its transform, below; page B with its transform,  │
 *   │ Layer 2 (page B)│ ║ │ above at 50 % opacity                                         │
 *   └─────────────────┘ ║ └───────────────────────────────────────────────────────────────┘
 *
 * - Each page is drawn with its own transform from the viewer context (utils/compareTransform.js).
 * - The side panel holds one card per layer (CompareLayerPanel.jsx): layer 1 is page A, layer 2
 *   page B. Both cards are shown at once, each with its settings on tabs. The panel's edge is the
 *   thumbnail pane's edge (ThumbnailPaneEdge.jsx, hooks/usePaneWidth.js): it is dragged for the
 *   width, snaps away when dragged far to the left, and shows the panel again from its button.
 * - A card's header selects its layer. The selected layer is the one that dragging the stage
 *   moves, that Ctrl+wheel zooms 1 % per notch and that the arrow keys move (1 px, Shift 10 px).
 *   The arrow keys always do so, except from a control that uses them itself (a field, a slider,
 *   the tabs, the panel's edge): there is no separate nudge mode. Which layer is selected and
 *   which lies on top are separate: the layer that opens on top is selected at first.
 * - The slider sets the opacity of the layer on top (0 = invisible, 100 = opaque); Left/Right step
 *   1 %, Shift 10 %, Home/End go to the bounds. Swap exchanges which layer lies on top.
 * - "Reset" clears both layers: alignment, rotation and color, as the reset of each card does for
 *   its own layer. "Copy calibration" writes `{ A, B }` as JSON to the clipboard for support cases.
 * - Escape or Leave returns to the compare view (Escape also from a slider; text fields keep
 *   Escape for themselves). The calibration (transforms, top page, opacity) lives in the viewer
 *   context, so it survives closing and reopening the view.
 * - The mode switch shows which of the two views this is; "Curtain" opens the curtain view
 *   (CompareCurtainView.jsx) with this calibration, and its Close returns here.
 * - The buttons of the toolbar are icons alone, with the name as tooltip and accessible name; the
 *   mode switch is the exception and is written out. Leave has a red fill.
 * - The toolbar ends where the ordinary one does: with the settings button and the help menu
 *   (`toolbarEnd`, DocumentToolbar/ToolbarEndActions.jsx), so the manual and the settings are
 *   reached from here too.
 * - "Print" opens the viewer's one print dialog (DocumentToolbar/usePrintPipeline.js) for this view
 *   and prints both pages composed onto ONE page with the current opacity, top page, transforms,
 *   zoom and stage size. Hidden when compare.overlay.print.enabled is false.
 *
 * Design note: docs-src/compare-transform.md (section "Overlay view").
 *
 * @component
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import DocumentRender from '../DocumentRender.jsx';
import CompareLayerPanel from './CompareLayerPanel.jsx';
import ThumbnailPaneEdge from './ThumbnailPaneEdge.jsx';
import { usePaneWidth } from './hooks/usePaneWidth.js';
import {
  INITIAL_COMPARE_TRANSFORM_STATE,
  buildCompareTransformCss,
  isIdentityCompareTransform,
  selectCompareTransform,
  selectViewTransform,
} from '../../utils/compareTransform.js';
import { hasImageAdjustment, needsCanvas } from '../../utils/imageAdjustments.js';
import {
  COMPARE_OVERLAY_OPACITY,
  COMPARE_SIDE_PANEL_WIDTH,
  clampOverlayOpacity,
  resolveOverlayNudgeKeyAction,
  resolveOverlayOpacityKeyAction,
  serializeCompareCalibration,
} from '../../utils/compareOverlay.js';
import { hasActiveModalDialog, isOwnKeyTarget, shouldEscapeCloseView } from './compareViewKeys.js';
import { isCompareCurtainEnabled, isCompareOverlayEnabled, isCompareOverlayPrintEnabled } from '../../utils/runtimeConfig.js';

/** @typedef {'primary'|'compare'} OverlayTarget */

const TARGETS = /** @type {Array<OverlayTarget>} */ (['primary', 'compare']);
const DRAG_THRESHOLD_PX = 3;
const COPY_STATUS_MS = 4000;

/**
 * The stage's visible size in CSS px, so the printed page shows the same window as the screen.
 *
 * @param {(HTMLElement|null)} stage
 * @returns {({ width:number, height:number }|undefined)}
 */
function measureStage(stage) {
  const rect = stage?.getBoundingClientRect?.();
  const width = Number(rect?.width) || 0;
  const height = Number(rect?.height) || 0;
  return width > 0 && height > 0 ? { width, height } : undefined;
}

/**
 * @param {Object} props
 * @param {number} props.pageNumberA Original page number of page A (primary/left).
 * @param {number} props.pageNumberB Original page number of page B (compare/right).
 * @param {Array<any>} props.allPages
 * @param {number} props.zoom Shared base zoom.
 * @param {function(number): void} props.setZoom
 * @param {('FIT_PAGE'|'FIT_WIDTH'|'FIT_CUSTOM'|'ACTUAL_SIZE'|'CUSTOM')=} props.zoomMode
 * @param {Object=} props.customFitSizeLimits
 * @param {{ rotation:number, brightness:number, contrast:number, grayscale:number, invert:boolean }} props.imagePropertiesA
 * @param {{ rotation:number, brightness:number, contrast:number, grayscale:number, invert:boolean }} props.imagePropertiesB
 * @param {{ primary:Object, compare:Object }} props.transforms Per-page transforms (viewer context).
 * @param {function(Object): void} props.onTransformAction compareTransformReducer action dispatcher.
 * @param {Object=} props.imageHandlers Image adjustment handlers for the layers' Color tabs
 *   (hooks/usePaneImageAdjustments.js `compareImageHandlers`).
 * @param {{ opacity:number, top:OverlayTarget }} props.overlay Overlay settings (viewer context).
 * @param {function(Object): void} props.onOverlayAction compareOverlayReducer action dispatcher.
 * @param {{ width:number, collapseHint:boolean, edge:Object }=} props.sidePanel The side panel's
 *   width state (hooks/usePaneWidth.js) when the caller keeps it, so that the width outlives the
 *   view. Without it the view keeps its own.
 * @param {function(): void} props.onClose
 * @param {function(): void=} props.onOpenCurtain Opens the curtain view with this calibration.
 * @param {function(Object): *=} props.onPrint Opens the shared print dialog for this view (usePrintPipeline).
 * @param {boolean=} props.printDisabled True while printing is unavailable (loading, PDF in progress).
 * @param {React.ReactNode=} props.printDialogs The shared print dialog host, rendered in this toolbar.
 * @param {React.ReactNode=} props.toolbarEnd The toolbar's end group (settings and help), last in
 *   the toolbar.
 * @returns {React.ReactElement}
 */
const CompareOverlayView = ({
  pageNumberA,
  pageNumberB,
  allPages,
  zoom,
  setZoom,
  zoomMode = 'CUSTOM',
  customFitSizeLimits = null,
  imagePropertiesA,
  imagePropertiesB,
  transforms = INITIAL_COMPARE_TRANSFORM_STATE,
  onTransformAction,
  imageHandlers,
  overlay,
  onOverlayAction,
  sidePanel,
  onClose,
  onOpenCurtain,
  onPrint,
  printDisabled = false,
  printDialogs = null,
  toolbarEnd = null,
}) => {
  const { t } = useTranslation('common');
  const top = overlay?.top === 'primary' ? 'primary' : 'compare';
  const opacity = clampOverlayOpacity(overlay?.opacity);
  const transformA = selectCompareTransform(transforms, 'primary');
  const transformB = selectCompareTransform(transforms, 'compare');

  const ownSidePanel = usePaneWidth(COMPARE_SIDE_PANEL_WIDTH);
  const panel = sidePanel || ownSidePanel;
  // The layer the pointer, Ctrl+wheel and the arrow keys move. The layer on top is selected when
  // the view opens; swapping the layers afterwards leaves the selection where it is.
  const [selected, setSelected] = useState(/** @type {OverlayTarget} */ (top));
  const [copyStatus, setCopyStatus] = useState(/** @type {(''|'copied'|'failed')} */ (''));
  const [dragging, setDragging] = useState(false);

  const stageRef = useRef(/** @type {(HTMLDivElement|null)} */ (null));
  const layerRefs = useRef(/** @type {Record<OverlayTarget, (HTMLDivElement|null)>} */ ({ primary: null, compare: null }));
  const renderRefA = useRef(/** @type {any} */ (null));
  const renderRefB = useRef(/** @type {any} */ (null));
  const copyTimerRef = useRef(0);
  const dragRef = useRef(/** @type {(null|{
    pointerId: number,
    target: OverlayTarget,
    stage: HTMLElement,
    transform: { scale:number, dx:number, dy:number, rotation:number },
    startX: number,
    startY: number,
    dx: number,
    dy: number,
    moved: boolean
  })} */ (null));

  // Window listeners read the latest props without re-subscribing on every transform change.
  const latestRef = useRef({ top, selected, opacity, zoom, transforms, onTransformAction, onClose });
  latestRef.current = { top, selected, opacity, zoom, transforms, onTransformAction, onClose };

  // Escape closes the view; the arrow keys move the selected layer.
  useEffect(() => {
    /** @param {KeyboardEvent} event */
    const onKeyDown = (event) => {
      if (!isCompareOverlayEnabled()) return;
      if (event.defaultPrevented || event.isComposing) return;
      if (hasActiveModalDialog()) return;
      const latest = latestRef.current;
      if (event.key === 'Escape') {
        if (!shouldEscapeCloseView(event.target)) return;
        event.preventDefault();
        latest.onClose();
        return;
      }
      if (isOwnKeyTarget(event.target)) return;
      const action = resolveOverlayNudgeKeyAction(event, latest.selected);
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      latest.onTransformAction(action);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Ctrl/Cmd+wheel over the stage: ±1 % scale on the selected layer (native listener, so it can cancel).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    /** @param {WheelEvent} event */
    const onWheel = (event) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      event.stopPropagation();
      const deltaY = Number(event.deltaY) || 0;
      if (deltaY === 0) return;
      const latest = latestRef.current;
      latest.onTransformAction({ type: 'nudge', target: latest.selected, field: 'scale', delta: deltaY < 0 ? 0.01 : -0.01 });
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => () => {
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
  }, []);

  // Dragging the stage moves the selected layer. The layer's stage style is updated directly
  // while dragging and the offset is committed to the viewer context on release.
  const handlePointerDown = (event) => {
    if (event.button !== 0 || event.isPrimary === false) return;
    const latest = latestRef.current;
    const layer = layerRefs.current[latest.selected];
    const pageStage = layer?.querySelector?.('.document-render-container');
    if (!(pageStage instanceof HTMLElement)) return;
    const transform = selectCompareTransform(latest.transforms, latest.selected);
    dragRef.current = {
      pointerId: Number(event.pointerId),
      target: latest.selected,
      stage: pageStage,
      transform,
      startX: Number(event.clientX) || 0,
      startY: Number(event.clientY) || 0,
      dx: transform.dx,
      dy: transform.dy,
      moved: false,
    };
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== Number(event.pointerId)) return;
    const moveX = (Number(event.clientX) || 0) - drag.startX;
    const moveY = (Number(event.clientY) || 0) - drag.startY;
    if (!drag.moved && Math.hypot(moveX, moveY) < DRAG_THRESHOLD_PX) return;
    if (!drag.moved) {
      drag.moved = true;
      setDragging(true);
      try { stageRef.current?.setPointerCapture?.(drag.pointerId); } catch {}
    }
    // dx/dy are CSS px at transform scale 1, so a screen move of N px is N / scale.
    const scale = drag.transform.scale || 1;
    drag.dx = drag.transform.dx + moveX / scale;
    drag.dy = drag.transform.dy + moveY / scale;
    drag.stage.style.transform = buildCompareTransformCss({ ...drag.transform, dx: drag.dx, dy: drag.dy }) || 'none';
    event.preventDefault();
  };

  const finishDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== Number(event.pointerId)) return;
    dragRef.current = null;
    setDragging(false);
    try {
      if (stageRef.current?.hasPointerCapture?.(drag.pointerId)) stageRef.current.releasePointerCapture(drag.pointerId);
    } catch {}
    if (drag.moved) {
      latestRef.current.onTransformAction({ type: 'set', target: drag.target, transform: { dx: drag.dx, dy: drag.dy } });
    }
  };

  const handleOpacityKeyDown = (event) => {
    const action = resolveOverlayOpacityKeyAction(event);
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    onOverlayAction(action);
  };

  const showCopyStatus = useCallback((status) => {
    setCopyStatus(status);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      copyTimerRef.current = 0;
      setCopyStatus('');
    }, COPY_STATUS_MS);
  }, []);

  const handleCopy = async () => {
    const json = serializeCompareCalibration(transforms, { primary: imagePropertiesA, compare: imagePropertiesB });
    try {
      const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
      if (!clipboard || typeof clipboard.writeText !== 'function') throw new Error('Clipboard unavailable');
      await clipboard.writeText(json);
      showCopyStatus('copied');
    } catch {
      showCopyStatus('failed');
    }
  };

  // The shared pipeline reads the view state when the dialog is submitted, not when it opens.
  const handlePrint = () => {
    onPrint({
      view: 'overlay',
      primaryRenderRef: renderRefA,
      compareRenderRef: renderRefB,
      getView: () => {
        const latest = latestRef.current;
        return {
          opacity: latest.opacity,
          top: latest.top,
          transforms: latest.transforms,
          zoom: latest.zoom,
          stage: measureStage(stageRef.current),
        };
      },
    });
  };

  // Fit modes follow the overlay's own surface; page A sets the shared base zoom for both layers.
  const handleRenderedA = useCallback(() => {
    if (zoomMode === 'FIT_PAGE') renderRefA.current?.fitToScreen?.();
    else if (zoomMode === 'FIT_WIDTH') renderRefA.current?.fitToWidth?.();
    else if (zoomMode === 'FIT_CUSTOM') renderRefA.current?.fitToCustomWidth?.();
  }, [zoomMode]);

  const layerLabel = (target) => (target === 'primary'
    ? t('compareOverlay.layer1', { defaultValue: 'Layer 1' })
    : t('compareOverlay.layer2', { defaultValue: 'Layer 2' }));

  const opacityLabel = t('compareOverlay.opacity', {
    layer: layerLabel(top),
    defaultValue: `Opacity of the layer on top: ${layerLabel(top)}`,
  });
  const swapLabel = t('compareOverlay.swap', { defaultValue: 'Swap which layer is on top' });
  const resetLabel = t('compareOverlay.resetLayers', { defaultValue: 'Reset both layers: zoom, rotation, position and color' });
  const copyLabel = t('compareOverlay.copy', { defaultValue: 'Copy the calibration as JSON (for support)' });
  const closeLabel = t('compareOverlay.close', { defaultValue: 'Leave the overlay view and return to the compare view' });
  const printLabel = t('compareOverlay.print', { defaultValue: 'Print the overlay view as one page' });
  const curtainLabel = t('compareCurtain.open', { defaultValue: 'Curtain: show the calibrated pages with a draggable border' });
  const showPrint = typeof onPrint === 'function' && isCompareOverlayPrintEnabled();
  const showModeSwitch = typeof onOpenCurtain === 'function' && isCompareCurtainEnabled();

  // What the reset of both layers has to clear. The page's own zoom in the ordinary viewer may
  // ride along in a transform: it is not this view's.
  const adjusted = TARGETS.some((target) => (
    !isIdentityCompareTransform(selectViewTransform(target === 'primary' ? transformA : transformB, 'advanced'))
    || hasImageAdjustment(target === 'primary' ? imagePropertiesA : imagePropertiesB)
  ));
  const handleResetLayers = () => {
    for (const target of TARGETS) {
      if (imageHandlers) imageHandlers.onResetPane(target);
      else onTransformAction({ type: 'reset', target });
    }
  };

  const panelLabels = {
    edge: t('compareOverlay.panelEdge', { defaultValue: 'Layer panel width' }),
    edgeTitle: t('compareOverlay.panelEdgeTitle', {
      defaultValue: 'Drag to change the width of the layer panel; drag far to the left to hide it. Double-click for the default width.',
    }),
    edgeHiddenTitle: t('compareOverlay.panelEdgeHiddenTitle', { defaultValue: 'Drag to the right to show the layer panel' }),
    show: t('compareOverlay.showPanel', { defaultValue: 'Show the layer panel' }),
  };

  const renderLayer = (target) => {
    const isTop = target === top;
    const isA = target === 'primary';
    const imageProperties = isA ? imagePropertiesA : imagePropertiesB;
    return (
      <div
        key={target}
        ref={(node) => { layerRefs.current[target] = node; }}
        className={['compare-overlay-layer', `is-${target}`, isTop ? 'is-top' : ''].filter(Boolean).join(' ')}
        style={{ zIndex: isTop ? 2 : 1, opacity: isTop ? opacity / 100 : 1 }}
        data-odv-overlay-page={isA ? 'A' : 'B'}
      >
        <DocumentRender
          ref={isA ? renderRefA : renderRefB}
          pageNumber={isA ? pageNumberA : pageNumberB}
          zoom={zoom}
          surfaceTransform={buildCompareTransformCss(isA ? transformA : transformB)}
          onRender={isA ? handleRenderedA : undefined}
          setZoom={setZoom}
          imageProperties={imageProperties}
          isCanvasEnabled={needsCanvas(imageProperties)}
          allPages={allPages}
          zoomMode={zoomMode}
          customFitSizeLimits={customFitSizeLimits}
        />
      </div>
    );
  };

  if (!isCompareOverlayEnabled()) return null;
  return (
    <div
      className="compare-overlay-view"
      role="region"
      aria-label={t('compareOverlay.region', { defaultValue: 'Overlay view: page B over page A' })}
    >
      <div
        className="toolbar compare-overlay-toolbar"
        role="toolbar"
        aria-label={t('compareOverlay.toolbar', { defaultValue: 'Overlay view controls' })}
      >
        {/* Leave comes first, where the button that opened the view is in the ordinary toolbar. */}
        <button
          type="button"
          className="odv-btn compare-view-leave compare-overlay-close"
          title={closeLabel}
          aria-label={closeLabel}
          onClick={onClose}
        >
          <span className="material-icons" aria-hidden="true">exit_to_app</span>
        </button>

        <button
          type="button"
          className="odv-btn compare-overlay-swap"
          title={swapLabel}
          aria-label={swapLabel}
          onClick={() => onOverlayAction({ type: 'swap' })}
        >
          <span className="material-icons" aria-hidden="true">swap_vert</span>
        </button>

        <button
          type="button"
          className="odv-btn compare-overlay-reset"
          title={resetLabel}
          aria-label={resetLabel}
          disabled={!adjusted}
          onClick={handleResetLayers}
        >
          <span className="material-icons" aria-hidden="true">restart_alt</span>
        </button>

        <button
          type="button"
          className="odv-btn compare-overlay-copy"
          title={copyLabel}
          aria-label={copyLabel}
          onClick={handleCopy}
        >
          <span className="material-icons" aria-hidden="true">content_copy</span>
        </button>

        {/* Print entry: hidden when compare.overlay.print.enabled is false */}
        {showPrint ? (
          <button
            type="button"
            className="odv-btn compare-overlay-print"
            title={printLabel}
            aria-label={printLabel}
            disabled={printDisabled}
            onClick={handlePrint}
          >
            <span className="material-icons" aria-hidden="true">print</span>
          </button>
        ) : null}

        <div className="separator" />

        <label className={`compare-overlay-opacity-group is-${top}`} title={opacityLabel}>
          <span className="compare-overlay-opacity-label">
            {t('compareOverlay.opacityShort', { defaultValue: 'Opacity' })}
          </span>
          <input
            type="range"
            className="compare-overlay-opacity"
            min={COMPARE_OVERLAY_OPACITY.min}
            max={COMPARE_OVERLAY_OPACITY.max}
            step={COMPARE_OVERLAY_OPACITY.step}
            value={opacity}
            aria-label={opacityLabel}
            aria-valuetext={`${opacity} %`}
            onKeyDown={handleOpacityKeyDown}
            onChange={(event) => onOverlayAction({ type: 'setOpacity', value: Number(event.target.value) })}
          />
          <output className="compare-overlay-opacity-value" aria-hidden="true">{`${opacity} %`}</output>
        </label>

        {/* The two full-surface compare views as one switch. The curtain option is hidden when
            compare.curtain.enabled is false, and with it the switch. */}
        {showModeSwitch ? (
          <>
            <div className="separator" />
            <div
              className="compare-view-mode"
              role="group"
              aria-label={t('compareOverlay.mode', { defaultValue: 'Compare view' })}
            >
              <button type="button" className="odv-btn compare-view-mode-option is-active" aria-pressed="true">
                {t('compareOverlay.modeOverlay', { defaultValue: 'Transparency' })}
              </button>
              <button
                type="button"
                className="odv-btn compare-view-mode-option compare-overlay-curtain"
                aria-pressed="false"
                aria-label={curtainLabel}
                title={curtainLabel}
                onClick={onOpenCurtain}
              >
                {t('compareCurtain.title', { defaultValue: 'Curtain' })}
              </button>
            </div>
          </>
        ) : null}

        <span className="compare-overlay-status" role="status" aria-live="polite">
          {copyStatus === 'copied' ? t('compareOverlay.copied', { defaultValue: 'Calibration copied' }) : null}
          {copyStatus === 'failed' ? t('compareOverlay.copyFailed', { defaultValue: 'Could not copy the calibration' }) : null}
        </span>

        {/* Settings and help stand last, pushed to the end as in the ordinary toolbar. */}
        {toolbarEnd ? <div className="toolbar-spacer" /> : null}
        {toolbarEnd}

        {printDialogs}
      </div>

      <div className="compare-overlay-body">
        {panel.width > 0 ? (
          <aside
            className={`compare-side-panel${panel.collapseHint ? ' is-collapse-hint' : ''}`}
            style={{ width: `${panel.width}px`, minWidth: `${panel.width}px` }}
            aria-label={t('compareOverlay.panel', { defaultValue: 'Layers' })}
          >
            {TARGETS.map((target, index) => (
              <CompareLayerPanel
                key={target}
                target={target}
                number={index === 0 ? 1 : 2}
                pageNumber={target === 'primary' ? pageNumberA : pageNumberB}
                selected={selected === target}
                top={top === target}
                onSelect={setSelected}
                transform={target === 'primary' ? transformA : transformB}
                imageProperties={target === 'primary' ? imagePropertiesA : imagePropertiesB}
                imageHandlers={imageHandlers}
                onAction={onTransformAction}
              />
            ))}
          </aside>
        ) : null}
        {/* The panel's edge is its one width control and stays in place while the panel is hidden. */}
        <ThumbnailPaneEdge
          width={panel.width}
          maxWidth={COMPARE_SIDE_PANEL_WIDTH.max}
          onDragStart={panel.edge.onDragStart}
          onDrag={panel.edge.onDrag}
          onDragEnd={panel.edge.onDragEnd}
          onKey={panel.edge.onKey}
          onResetWidth={panel.edge.onResetWidth}
          onShow={panel.edge.onShow}
          labels={panelLabels}
        />

        <div
          ref={stageRef}
          className={['compare-overlay-stage', dragging ? 'is-dragging' : ''].filter(Boolean).join(' ')}
          role="group"
          tabIndex={0}
          aria-label={t('compareOverlay.stage', {
            defaultValue: 'Overlaid pages. Drag to move the selected layer; Ctrl+wheel zooms it and the arrow keys move it.',
          })}
          data-odv-selected-layer={selected === 'primary' ? 1 : 2}
          onPointerDown={handlePointerDown}
          // A native drag-and-drop would send pointercancel and end the drag after its first step.
          onDragStart={(event) => { if (dragRef.current) event.preventDefault(); }}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onLostPointerCapture={finishDrag}
        >
          {TARGETS.map(renderLayer)}
        </div>
      </div>
    </div>
  );
};

const transformShape = PropTypes.shape({
  scale: PropTypes.number.isRequired,
  dx: PropTypes.number.isRequired,
  dy: PropTypes.number.isRequired,
  rotation: PropTypes.number.isRequired,
});

const imagePropertiesShape = PropTypes.shape({
  rotation: PropTypes.number.isRequired,
  brightness: PropTypes.number.isRequired,
  contrast: PropTypes.number.isRequired,
  grayscale: PropTypes.number,
  invert: PropTypes.bool,
});

CompareOverlayView.propTypes = {
  pageNumberA: PropTypes.number.isRequired,
  pageNumberB: PropTypes.number.isRequired,
  allPages: PropTypes.array.isRequired,
  zoom: PropTypes.number.isRequired,
  setZoom: PropTypes.func.isRequired,
  zoomMode: PropTypes.oneOf(['FIT_PAGE', 'FIT_WIDTH', 'FIT_CUSTOM', 'ACTUAL_SIZE', 'CUSTOM']),
  customFitSizeLimits: PropTypes.object,
  imagePropertiesA: imagePropertiesShape.isRequired,
  imagePropertiesB: imagePropertiesShape.isRequired,
  transforms: PropTypes.shape({ primary: transformShape, compare: transformShape }),
  onTransformAction: PropTypes.func.isRequired,
  imageHandlers: PropTypes.object,
  overlay: PropTypes.shape({
    opacity: PropTypes.number.isRequired,
    top: PropTypes.oneOf(['primary', 'compare']).isRequired,
  }).isRequired,
  onOverlayAction: PropTypes.func.isRequired,
  sidePanel: PropTypes.shape({
    width: PropTypes.number.isRequired,
    collapseHint: PropTypes.bool.isRequired,
    edge: PropTypes.object.isRequired,
  }),
  onClose: PropTypes.func.isRequired,
  onOpenCurtain: PropTypes.func,
  onPrint: PropTypes.func,
  printDisabled: PropTypes.bool,
  printDialogs: PropTypes.node,
  toolbarEnd: PropTypes.node,
};

export default React.memo(CompareOverlayView);
