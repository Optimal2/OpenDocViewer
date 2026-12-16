// File: src/components/DocumentViewer/CompareCurtainView.jsx
/**
 * File: src/components/DocumentViewer/CompareCurtainView.jsx
 *
 * Curtain view of the compare mode: the two calibrated pages in one coordinate space, page A
 * (left/primary) below and page B (right/compare) above, page B clipped to one side of a
 * draggable border.
 *
 *   [leave] [reset] | [Transparency|Curtain] | [print] [horizontal|vertical]          [gear] [help]
 *   ┌ side panel ─────┐ ║ ┌ stage ──────────────────┬───────────────────────────────────┐
 *   │ Layer 1 (page A)│ ║ │ A · page 3              ┃                        B · page 7 │
 *   │ Layer 2 (page B)│ ║ │ page A                  ┃ page B (clip-path: inset(0 0 0 p%))│
 *   └─────────────────┘ ║ └─────────────────────────┴───────────────────────────────────┘
 *
 * The view has the overlay view's shell (CompareOverlayView.jsx): the same toolbar row, the same
 * side panel and the same way of moving a layer. What is its own is the border.
 *
 * - Horizontal mode: the border is a horizontal line, dragged up/down; page B shows below it.
 *   Vertical mode: the border is a vertical line, dragged left/right; page B shows right of it.
 * - The clip is CSS `clip-path: inset(...)` on the top layer (utils/compareCurtain.js). While the
 *   border is dragged the clip and the grab bar are updated directly on the DOM and committed to
 *   the view state on release, so the pages are never re-rendered by a drag.
 * - The border is a slider: arrow keys move it 1 %, Shift 10 %. Each mode keeps its own position
 *   while the view is open. It has focus when the view opens, and takes it when it is pressed.
 * - The side panel (CompareLayerSidePanel.jsx) holds one card per layer: zoom, rotation, position
 *   and color of each page, written to the shared calibration. A card's header selects its
 *   layer. The selected layer is the one that dragging the stage moves, that Ctrl+wheel zooms
 *   and that the arrow keys move when the border does not have focus
 *   (hooks/useCompareLayerGestures.js). Layer 2 is selected when the view opens.
 * - "Reset" clears both layers, as the reset of each card does for its own.
 * - The mode switch shows which of the two views this is; "Transparency" shows the overlay view.
 *   It stands where the overlay view has it, after Leave and reset, so it does not move when it
 *   is pressed; Print and the direction of the border come after it.
 * - Escape or Leave returns to the compare view (hooks/useCompareOverlay.js). Leave has a red
 *   fill, and the toolbar ends with the settings button and the help menu (`toolbarEnd`).
 * - "Print" opens the viewer's one print dialog (DocumentToolbar/usePrintPipeline.js) for this view
 *   and prints both pages composed onto ONE page with the current border, transforms, zoom and
 *   stage size. Hidden when compare.curtain.print.enabled is false.
 *
 * Design note: docs-src/compare-transform.md (section "Curtain view").
 *
 * @component
 */

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import DocumentRender from '../DocumentRender.jsx';
import CompareLayerSidePanel from './CompareLayerSidePanel.jsx';
import { usePaneWidth } from './hooks/usePaneWidth.js';
import { useCompareLayerGestures } from './hooks/useCompareLayerGestures.js';
import {
  INITIAL_COMPARE_TRANSFORM_STATE,
  buildCompareTransformCss,
  isIdentityCompareTransform,
  selectCompareTransform,
  selectViewTransform,
} from '../../utils/compareTransform.js';
import { hasImageAdjustment, needsCanvas } from '../../utils/imageAdjustments.js';
import { COMPARE_SIDE_PANEL_WIDTH } from '../../utils/compareOverlay.js';
import {
  COMPARE_CURTAIN_POSITION,
  INITIAL_COMPARE_CURTAIN_STATE,
  buildCurtainClipPath,
  buildCurtainHandleStyle,
  compareCurtainReducer,
  curtainPositionFromPointer,
  resolveCurtainKeyAction,
  selectCurtainPosition,
} from '../../utils/compareCurtain.js';
import { isCompareCurtainEnabled, isCompareCurtainPrintEnabled, isCompareOverlayEnabled } from '../../utils/runtimeConfig.js';

/** @typedef {('horizontal'|'vertical')} CurtainMode */
/** @typedef {('primary'|'compare')} LayerTarget */

const TARGETS = /** @type {Array<LayerTarget>} */ (['primary', 'compare']);

/**
 * Write the clip and the grab bar position straight to the DOM (drag path, no React render).
 *
 * @param {(HTMLElement|null)} layer
 * @param {(HTMLElement|null)} handle
 * @param {CurtainMode} mode
 * @param {number} position
 * @returns {void}
 */
function applyCurtainStyles(layer, handle, mode, position) {
  if (layer) layer.style.clipPath = buildCurtainClipPath(mode, position);
  if (handle) {
    const style = buildCurtainHandleStyle(mode, position);
    if ('top' in style) handle.style.top = style.top;
    else handle.style.left = style.left;
  }
}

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
 * @param {{ primary:Object, compare:Object }} props.transforms Calibrated per-page transforms (viewer context).
 * @param {function(Object): void} props.onTransformAction Shared transform dispatcher.
 * @param {Object=} props.imageHandlers Shared per-pane image adjustment handlers.
 * @param {{ width:number, collapseHint:boolean, edge:Object }=} props.sidePanel The side panel's
 *   width state (hooks/usePaneWidth.js) when the caller keeps it, so that the width is the one
 *   the overlay view has. Without it the view keeps its own.
 * @param {function(): void} props.onClose Leaves the view for the compare view.
 * @param {function(): void=} props.onOpenOverlay Shows the overlay view in this view's place.
 * @param {function(Object): *=} props.onPrint Opens the shared print dialog for this view (usePrintPipeline).
 * @param {boolean=} props.printDisabled True while printing is unavailable (loading, PDF in progress).
 * @param {React.ReactNode=} props.printDialogs The shared print dialog host, rendered in this toolbar.
 * @param {React.ReactNode=} props.toolbarEnd The toolbar's end group (settings and help), last in
 *   the toolbar.
 * @returns {React.ReactElement}
 */
const CompareCurtainView = ({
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
  sidePanel,
  onClose,
  onOpenOverlay,
  onPrint,
  printDisabled = false,
  printDialogs = null,
  toolbarEnd = null,
}) => {
  const { t } = useTranslation('common');
  const ownSidePanel = usePaneWidth(COMPARE_SIDE_PANEL_WIDTH);
  const panel = sidePanel || ownSidePanel;
  // The layer the pointer, Ctrl+wheel and the arrow keys move. Page B lies above page A here, so
  // layer 2 is the one selected when the view opens.
  const [selected, setSelected] = useState(/** @type {LayerTarget} */ ('compare'));
  const [curtain, dispatchCurtain] = useReducer(compareCurtainReducer, INITIAL_COMPARE_CURTAIN_STATE);
  const mode = curtain.mode;
  const position = selectCurtainPosition(curtain);
  const transformA = selectCompareTransform(transforms, 'primary');
  const transformB = selectCompareTransform(transforms, 'compare');
  const transformCssA = buildCompareTransformCss(transformA);
  const transformCssB = buildCompareTransformCss(transformB);

  const stageRef = useRef(/** @type {(HTMLDivElement|null)} */ (null));
  const layerRefs = useRef(/** @type {Record<LayerTarget, (HTMLDivElement|null)>} */ ({ primary: null, compare: null }));
  const handleRef = useRef(/** @type {(HTMLDivElement|null)} */ (null));
  const renderRefA = useRef(/** @type {any} */ (null));
  const renderRefB = useRef(/** @type {any} */ (null));
  const dragRef = useRef(/** @type {(null|{ pointerId:number, mode:CurtainMode, position:number })} */ (null));

  // The shared pipeline reads the view state when the dialog is submitted, not when it opens.
  const latestRef = useRef({ mode, position, transforms, zoom });
  latestRef.current = { mode, position, transforms, zoom };

  // Dragging the stage, Ctrl+wheel and the arrow keys act on the selected layer; Escape leaves
  // the view. The border keeps its own press and its own arrow keys.
  const { dragging, stageHandlers } = useCompareLayerGestures({
    isEnabled: isCompareCurtainEnabled,
    stageRef,
    layerRefs,
    selected,
    transforms,
    onTransformAction,
    onClose,
  });

  // The border has focus on open, so the arrow keys work at once.
  useEffect(() => {
    try { handleRef.current?.focus?.({ preventScroll: true }); } catch {}
  }, []);

  const positionFromEvent = (event, dragMode) => {
    const stage = stageRef.current;
    if (!stage) return position;
    return curtainPositionFromPointer(dragMode, stage.getBoundingClientRect(), Number(event.clientX), Number(event.clientY));
  };

  const handlePointerDown = (event) => {
    if (event.button !== 0 || event.isPrimary === false) return;
    const pointerId = Number(event.pointerId);
    dragRef.current = { pointerId, mode, position };
    handleRef.current?.classList.add('is-dragging');
    try { handleRef.current?.setPointerCapture?.(pointerId); } catch {}
    event.preventDefault();
    // The press is prevented, so the focus is moved by hand: the arrow keys follow the border
    // after it has been dragged.
    try { handleRef.current?.focus?.({ preventScroll: true }); } catch {}
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== Number(event.pointerId)) return;
    drag.position = positionFromEvent(event, drag.mode);
    applyCurtainStyles(layerRefs.current.compare, handleRef.current, drag.mode, drag.position);
    event.preventDefault();
  };

  const finishDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== Number(event.pointerId)) return;
    dragRef.current = null;
    handleRef.current?.classList.remove('is-dragging');
    try {
      if (handleRef.current?.hasPointerCapture?.(drag.pointerId)) handleRef.current.releasePointerCapture(drag.pointerId);
    } catch {}
    if (event.type === 'pointerup') drag.position = positionFromEvent(event, drag.mode);
    dispatchCurtain({ type: 'setPosition', value: drag.position });
  };

  const handleKeyDown = (event) => {
    const action = resolveCurtainKeyAction(event);
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    dispatchCurtain(action);
  };

  const handlePrint = () => {
    onPrint({
      view: 'curtain',
      primaryRenderRef: renderRefA,
      compareRenderRef: renderRefB,
      getView: () => {
        const latest = latestRef.current;
        return {
          mode: latest.mode,
          position: latest.position,
          transforms: latest.transforms,
          zoom: latest.zoom,
          stage: measureStage(stageRef.current),
        };
      },
    });
  };

  // Fit modes follow the curtain's own surface; page A sets the shared base zoom for both layers.
  const handleRenderedA = useCallback(() => {
    if (zoomMode === 'FIT_PAGE') renderRefA.current?.fitToScreen?.();
    else if (zoomMode === 'FIT_WIDTH') renderRefA.current?.fitToWidth?.();
    else if (zoomMode === 'FIT_CUSTOM') renderRefA.current?.fitToCustomWidth?.();
  }, [zoomMode]);

  // The pages only depend on page/zoom/calibration props, never on the border.
  const pageA = useMemo(() => (
    <DocumentRender
      ref={renderRefA}
      pageNumber={pageNumberA}
      zoom={zoom}
      surfaceTransform={transformCssA}
      onRender={handleRenderedA}
      setZoom={setZoom}
      imageProperties={imagePropertiesA}
      isCanvasEnabled={needsCanvas(imagePropertiesA)}
      allPages={allPages}
      zoomMode={zoomMode}
      customFitSizeLimits={customFitSizeLimits}
    />
  ), [allPages, customFitSizeLimits, handleRenderedA, imagePropertiesA, pageNumberA, setZoom, transformCssA, zoom, zoomMode]);

  const pageB = useMemo(() => (
    <DocumentRender
      ref={renderRefB}
      pageNumber={pageNumberB}
      zoom={zoom}
      surfaceTransform={transformCssB}
      setZoom={setZoom}
      imageProperties={imagePropertiesB}
      isCanvasEnabled={needsCanvas(imagePropertiesB)}
      allPages={allPages}
      zoomMode={zoomMode}
      customFitSizeLimits={customFitSizeLimits}
    />
  ), [allPages, customFitSizeLimits, imagePropertiesB, pageNumberB, setZoom, transformCssB, zoom, zoomMode]);

  const sideLabelA = t('compareCurtain.sideA', { page: pageNumberA, defaultValue: 'A · page {page}' });
  const sideLabelB = t('compareCurtain.sideB', { page: pageNumberB, defaultValue: 'B · page {page}' });
  const closeLabel = t('compareCurtain.close', { defaultValue: 'Leave the curtain view and return to the compare view' });
  const resetLabel = t('compareOverlay.resetLayers', { defaultValue: 'Reset both layers: zoom, rotation, position and color' });
  const overlayLabel = t('toolbar.compareOverlay.open', { defaultValue: 'Overlay the two pages (transparency)' });
  const showModeSwitch = typeof onOpenOverlay === 'function' && isCompareOverlayEnabled();
  const overlayModeText = t('compareOverlay.modeOverlay', { defaultValue: 'Transparency' });
  const curtainModeText = t('compareCurtain.title', { defaultValue: 'Curtain' });
  const printLabel = t('compareCurtain.print', { defaultValue: 'Print the curtain view as one page' });
  const showPrint = typeof onPrint === 'function' && isCompareCurtainPrintEnabled();
  const borderLabel = mode === 'horizontal'
    ? t('compareCurtain.borderHorizontal', {
      defaultValue: 'Border between page A (above) and page B (below). Arrow keys move it 1 %, Shift 10 %.',
    })
    : t('compareCurtain.border', {
      defaultValue: 'Border between page A (left) and page B (right). Arrow keys move it 1 %, Shift 10 %.',
    });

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

  // Icons alone, like the toolbar's other buttons: the name is the tooltip and the accessible name.
  const renderModeButton = (value, label, icon) => (
    <button
      type="button"
      className={`odv-btn ${mode === value ? 'is-active' : ''}`}
      aria-pressed={mode === value}
      title={label}
      aria-label={label}
      onClick={() => dispatchCurtain({ type: 'setMode', mode: value })}
    >
      <span className="material-icons" aria-hidden="true">{icon}</span>
    </button>
  );

  if (!isCompareCurtainEnabled()) return null;
  return (
    <div
      className="compare-curtain-view"
      role="region"
      aria-label={t('compareCurtain.region', { defaultValue: 'Curtain view: page A and page B on either side of a border' })}
    >
      <div
        className="toolbar compare-curtain-toolbar"
        role="toolbar"
        aria-label={t('compareCurtain.toolbar', { defaultValue: 'Curtain view controls' })}
      >
        {/* Leave comes first, where the overlay view has it. */}
        <button
          type="button"
          className="odv-btn compare-view-leave compare-curtain-close"
          title={closeLabel}
          aria-label={closeLabel}
          onClick={onClose}
        >
          <span className="material-icons" aria-hidden="true">exit_to_app</span>
        </button>

        <button
          type="button"
          className="odv-btn compare-curtain-reset"
          title={resetLabel}
          aria-label={resetLabel}
          disabled={!adjusted}
          onClick={handleResetLayers}
        >
          <span className="material-icons" aria-hidden="true">restart_alt</span>
        </button>

        {/* The two full-surface compare views as one switch. The transparency option is hidden
            when compare.overlay.enabled is false, and with it the switch. data-label reserves
            the width of the pressed option's heavier text. */}
        {showModeSwitch ? (
          <>
            <div className="separator" />
            <div
              className="compare-view-mode"
              role="group"
              aria-label={t('compareOverlay.mode', { defaultValue: 'Compare view' })}
            >
              <button
                type="button"
                className="odv-btn compare-view-mode-option compare-curtain-overlay"
                aria-pressed="false"
                aria-label={overlayLabel}
                title={overlayLabel}
                data-label={overlayModeText}
                onClick={onOpenOverlay}
              >
                {overlayModeText}
              </button>
              <button
                type="button"
                className="odv-btn compare-view-mode-option is-active"
                aria-pressed="true"
                data-label={curtainModeText}
              >
                {curtainModeText}
              </button>
            </div>
          </>
        ) : null}

        {/* What follows the switch may differ between the views. Print is first, where the
            overlay view has it; it is hidden by a setting of each view's own, which is why
            it does not stand before the switch. Then the direction of the border. */}
        <div className="separator" />

        {/* Print entry: hidden when compare.curtain.print.enabled is false */}
        {showPrint ? (
          <button
            type="button"
            className="odv-btn compare-curtain-print"
            title={printLabel}
            aria-label={printLabel}
            disabled={printDisabled}
            onClick={handlePrint}
          >
            <span className="material-icons" aria-hidden="true">print</span>
          </button>
        ) : null}

        <div
          className="compare-curtain-mode"
          role="group"
          aria-label={t('compareCurtain.mode', { defaultValue: 'Direction of the border' })}
        >
          {renderModeButton('horizontal', t('compareCurtain.horizontal', { defaultValue: 'Horizontal' }), 'border_horizontal')}
          {renderModeButton('vertical', t('compareCurtain.vertical', { defaultValue: 'Vertical' }), 'border_vertical')}
        </div>

        {/* Settings and help stand last, pushed to the end as in the ordinary toolbar. */}
        {toolbarEnd ? <div className="toolbar-spacer" /> : null}
        {toolbarEnd}

        {printDialogs}
      </div>

      <div className="compare-overlay-body">
        <CompareLayerSidePanel
          panel={panel}
          selected={selected}
          onSelect={setSelected}
          pageNumberA={pageNumberA}
          pageNumberB={pageNumberB}
          transformA={transformA}
          transformB={transformB}
          imagePropertiesA={imagePropertiesA}
          imagePropertiesB={imagePropertiesB}
          imageHandlers={imageHandlers}
          onAction={onTransformAction}
        />

        <div
          ref={stageRef}
          className={['compare-curtain-stage', `is-${mode}`, dragging ? 'is-dragging' : ''].filter(Boolean).join(' ')}
          role="group"
          tabIndex={0}
          aria-label={t('compareCurtain.stage', {
            defaultValue: 'Pages on either side of the border. Drag to move the selected layer; Ctrl+wheel zooms it and the arrow keys move it.',
          })}
          data-odv-selected-layer={selected === 'primary' ? 1 : 2}
          {...stageHandlers}
          // A native drag-and-drop would send pointercancel and end a drag of the border or of a layer.
          onDragStart={(event) => { if (dragRef.current) event.preventDefault(); else stageHandlers.onDragStart(event); }}
        >
          <div
            ref={(node) => { layerRefs.current.primary = node; }}
            className="compare-curtain-layer is-primary"
            style={{ zIndex: 1 }}
            data-odv-curtain-page="A"
          >
            {pageA}
          </div>
          <div
            ref={(node) => { layerRefs.current.compare = node; }}
            className="compare-curtain-layer is-compare"
            style={{ zIndex: 2, clipPath: buildCurtainClipPath(mode, position) }}
            data-odv-curtain-page="B"
          >
            {pageB}
          </div>

          <span className="compare-curtain-label is-primary">{sideLabelA}</span>
          <span className="compare-curtain-label is-compare">{sideLabelB}</span>

          <div
            ref={handleRef}
            className="compare-curtain-handle"
            style={buildCurtainHandleStyle(mode, position)}
            role="slider"
            tabIndex={0}
            aria-label={borderLabel}
            aria-orientation={mode === 'horizontal' ? 'vertical' : 'horizontal'}
            aria-valuemin={COMPARE_CURTAIN_POSITION.min}
            aria-valuemax={COMPARE_CURTAIN_POSITION.max}
            aria-valuenow={position}
            aria-valuetext={`${position} %`}
            data-odv-layer-drag="off"
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onLostPointerCapture={finishDrag}
          >
            <span className="compare-curtain-grip" aria-hidden="true" />
          </div>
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

CompareCurtainView.propTypes = {
  onTransformAction: PropTypes.func.isRequired,
  imageHandlers: PropTypes.object,
  sidePanel: PropTypes.shape({
    width: PropTypes.number.isRequired,
    collapseHint: PropTypes.bool.isRequired,
    edge: PropTypes.object.isRequired,
  }),
  onOpenOverlay: PropTypes.func,
  toolbarEnd: PropTypes.node,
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
  onClose: PropTypes.func.isRequired,
  onPrint: PropTypes.func,
  printDisabled: PropTypes.bool,
  printDialogs: PropTypes.node,
};

export default React.memo(CompareCurtainView);
