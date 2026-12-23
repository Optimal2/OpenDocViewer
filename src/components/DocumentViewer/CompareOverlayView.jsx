// File: src/components/DocumentViewer/CompareOverlayView.jsx
/**
 * File: src/components/DocumentViewer/CompareOverlayView.jsx
 *
 * Overlay view of the compare mode: the two compared pages stacked in one coordinate space,
 * page A (left/primary) below and page B (right/compare) above, so differences show through.
 *
 *   [leave] [reset] [print]                                                    [gear] [help]
 *   ┌ side panel ───────────────────────────┐ ║ ┌ stage ────────────────────────────────────────────────┐
 *   │ [Transparency | Curtain]  │ ║ │ page A with its transform, below; page B with   │
 *   │ (1) [—————●—————] (2)     │ ║ │ its transform, above at 50 % opacity            │
 *   │ Layer 1 (page A)          │ ║ │                                                 │
 *   │ Layer 2 (page B)          │ ║ │                                                 │
 *   └───────────────────────────┘ ║ └─────────────────────────────────────────────────┘
 *
 * - Each page is drawn with its own transform from the viewer context (utils/compareTransform.js).
 * - The side panel (CompareLayerSidePanel.jsx, shared with the curtain view) starts with the
 *   view's own controls and then holds one card per layer (CompareLayerPanel.jsx): layer 1 is
 *   page A, layer 2 page B. Both cards are shown at once, each with its settings on tabs. The
 *   panel's edge is the thumbnail pane's edge: it is dragged for the width, snaps away when
 *   dragged far to the left, and shows the panel again from its button.
 * - The view's own controls are the mode switch and the slider between the two layers. The
 *   switch shows which of the two views this is; "Curtain" opens the curtain view
 *   (CompareCurtainView.jsx) with this calibration, and its "Transparency" returns here. The
 *   slider goes from layer 1 alone at its left end to layer 2 alone at its right, and each end
 *   carries its layer's tag, so the row is the same on both sides of its middle. What it sets
 *   is the opacity of layer 2 (0 = invisible, 100 = opaque), which lies above layer 1. The even
 *   blend (50) is marked on the track and a dragged value is pulled to it (AdjustSlider.jsx).
 *   Left/Right step 1 %, Shift 10 %, Home/End go to the ends. The value is not written out: it
 *   is in the row's tooltip and in the slider's accessible value.
 * - Layer 2 always lies above layer 1: the order is fixed, as in the curtain view.
 * - A card's header selects its layer. The selected layer is the one that dragging the stage
 *   moves, that Ctrl+wheel zooms 1 % per notch and that the arrow keys move (1 px, Shift 10 px).
 *   The arrow keys always do so, except from a control that uses them itself (a field, a slider,
 *   the tabs, the panel's edge): there is no separate nudge mode. Layer 2 is selected when the
 *   view opens. Dragging can be switched off per layer ("Move with the mouse" below the
 *   position row of its card): the layer then stays where it is when the stage is dragged.
 * - "Reset" clears both layers: alignment, rotation and color, as the reset of each card does for
 *   its own layer.
 * - Escape or Leave returns to the compare view (Escape also from a slider; text fields keep
 *   Escape for themselves). The calibration (transforms, opacity) lives in the viewer context,
 *   so it survives closing and reopening the view.
 * - The toolbar holds what acts on the whole view: leave, reset, print. The curtain view has
 *   the same three. The buttons are icons alone, with the name as tooltip and accessible name.
 *   Leave has a red fill.
 * - The toolbar ends where the ordinary one does: with the settings button and the help menu
 *   (`toolbarEnd`, DocumentToolbar/ToolbarEndActions.jsx), so the manual and the settings are
 *   reached from here too.
 * - "Print" opens the viewer's one print dialog (DocumentToolbar/usePrintPipeline.js) for this view
 *   and prints both pages composed onto ONE page with the current opacity, transforms, zoom and
 *   stage size. Hidden when compare.overlay.print.enabled is false.
 *
 * Design note: docs-src/compare-transform.md (section "Overlay view").
 *
 * @component
 */

import React, { useCallback, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import DocumentRender from '../DocumentRender.jsx';
import AdjustSlider from './AdjustSlider.jsx';
import CompareLayerSidePanel from './CompareLayerSidePanel.jsx';
import { usePaneWidth } from './hooks/usePaneWidth.js';
import { useCompareLayerGestures } from './hooks/useCompareLayerGestures.js';
import { useLayerMouseMove } from './hooks/useLayerMouseMove.js';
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
  resolveOverlayOpacityKeyAction,
} from '../../utils/compareOverlay.js';
import { isCompareCurtainEnabled, isCompareOverlayEnabled, isCompareOverlayPrintEnabled } from '../../utils/runtimeConfig.js';

/** @typedef {'primary'|'compare'} OverlayTarget */

const TARGETS = /** @type {Array<OverlayTarget>} */ (['primary', 'compare']);
/** The layer drawn above the other one, and the one the opacity is set for. */
const TOP = /** @type {OverlayTarget} */ ('compare');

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
 * @param {{ opacity:number }} props.overlay Overlay settings (viewer context).
 * @param {function(Object): void} props.onOverlayAction compareOverlayReducer action dispatcher.
 * @param {{ width:number, collapseHint:boolean, edge:Object }=} props.sidePanel The side panel's
 *   width state (hooks/usePaneWidth.js) when the caller keeps it, so that the width outlives the
 *   view. Without it the view keeps its own.
 * @param {{ enabled: { primary:boolean, compare:boolean }, set: function(string, boolean): void }=} props.mouseMove
 *   Whether dragging the stage moves each layer (hooks/useLayerMouseMove.js) when the caller
 *   keeps it, so that the choice outlives the view. Without it the view keeps its own.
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
  mouseMove,
  onClose,
  onOpenCurtain,
  onPrint,
  printDisabled = false,
  printDialogs = null,
  toolbarEnd = null,
}) => {
  const { t } = useTranslation('common');
  const opacity = clampOverlayOpacity(overlay?.opacity);
  const transformA = selectCompareTransform(transforms, 'primary');
  const transformB = selectCompareTransform(transforms, 'compare');

  const ownSidePanel = usePaneWidth(COMPARE_SIDE_PANEL_WIDTH);
  const panel = sidePanel || ownSidePanel;
  const ownMouseMove = useLayerMouseMove();
  const layerMouseMove = mouseMove || ownMouseMove;
  // The layer the pointer, Ctrl+wheel and the arrow keys move. Layer 2 lies above layer 1 and
  // is the one selected when the view opens.
  const [selected, setSelected] = useState(/** @type {OverlayTarget} */ (TOP));

  const stageRef = useRef(/** @type {(HTMLDivElement|null)} */ (null));
  const layerRefs = useRef(/** @type {Record<OverlayTarget, (HTMLDivElement|null)>} */ ({ primary: null, compare: null }));
  const renderRefA = useRef(/** @type {any} */ (null));
  const renderRefB = useRef(/** @type {any} */ (null));
  // The shared pipeline reads the view state when the print dialog is submitted, not when it opens.
  const latestRef = useRef({ opacity, zoom, transforms });
  latestRef.current = { opacity, zoom, transforms };

  // Dragging, Ctrl+wheel and the arrow keys act on the selected layer; Escape leaves the view.
  const { dragging, pointerFocus, stageHandlers } = useCompareLayerGestures({
    isEnabled: isCompareOverlayEnabled,
    stageRef,
    layerRefs,
    selected,
    transforms,
    onTransformAction,
    onClose,
    dragEnabled: layerMouseMove.enabled[selected] !== false,
  });

  const handleOpacityKeyDown = (event) => {
    const action = resolveOverlayOpacityKeyAction(event);
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    onOverlayAction(action);
  };

  const handlePrint = () => {
    onPrint({
      view: 'overlay',
      primaryRenderRef: renderRefA,
      compareRenderRef: renderRefB,
      getView: () => {
        const latest = latestRef.current;
        return {
          opacity: latest.opacity,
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

  // The slider between the two layers: its name, and its value said as how much of layer 2 shows.
  const blendLabel = t('compareOverlay.blend', {
    first: layerLabel('primary'),
    second: layerLabel(TOP),
    defaultValue: `Blend between ${layerLabel('primary')} and ${layerLabel(TOP)}`,
  });
  const blendValue = t('compareOverlay.blendValue', {
    layer: layerLabel(TOP),
    value: opacity,
    defaultValue: `${layerLabel(TOP)} at ${opacity} %`,
  });
  const resetLabel = t('compareOverlay.resetLayers', { defaultValue: 'Reset both layers: zoom, rotation, position and color' });
  const closeLabel = t('compareOverlay.close', { defaultValue: 'Leave the overlay view and return to the compare view' });
  const printLabel = t('compareOverlay.print', { defaultValue: 'Print the overlay view as one page' });
  const showPrint = typeof onPrint === 'function' && isCompareOverlayPrintEnabled();
  // The curtain option is hidden when compare.curtain.enabled is false, and with it the switch.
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

  const renderLayer = (target) => {
    const isTop = target === TOP;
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
          className="odv-btn compare-overlay-reset"
          title={resetLabel}
          aria-label={resetLabel}
          disabled={!adjusted}
          onClick={handleResetLayers}
        >
          <span className="material-icons" aria-hidden="true">restart_alt</span>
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

        {/* Settings and help stand last, pushed to the end as in the ordinary toolbar. */}
        {toolbarEnd ? <div className="toolbar-spacer" /> : null}
        {toolbarEnd}

        {printDialogs}
      </div>

      <div className="compare-overlay-body">
        <CompareLayerSidePanel
          panel={panel}
          view="overlay"
          onSwitchView={showModeSwitch ? onOpenCurtain : undefined}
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
          mouseMove={layerMouseMove.enabled}
          onMouseMoveChange={layerMouseMove.set}
        >
          {/* The view's own control: the slider between the two layers, layer 1 alone at its
              left end and layer 2 alone at its right, each end with its layer's tag. */}
          <div className="compare-mode-row compare-overlay-opacity-group" title={`${blendLabel}: ${blendValue}`}>
            <span className="compare-layer-tag compare-blend-end is-primary" aria-hidden="true">1</span>
            <AdjustSlider
              className="compare-overlay-opacity"
              min={COMPARE_OVERLAY_OPACITY.min}
              max={COMPARE_OVERLAY_OPACITY.max}
              step={COMPARE_OVERLAY_OPACITY.step}
              value={opacity}
              neutral={COMPARE_OVERLAY_OPACITY.defaultValue}
              label={blendLabel}
              valueText={blendValue}
              onKeyDown={handleOpacityKeyDown}
              onChange={(value) => onOverlayAction({ type: 'setOpacity', value })}
            />
            <span className="compare-layer-tag compare-blend-end is-compare" aria-hidden="true">2</span>
          </div>
        </CompareLayerSidePanel>

        <div
          ref={stageRef}
          className={['compare-overlay-stage', dragging ? 'is-dragging' : '', pointerFocus ? 'is-pointer-focus' : '', layerMouseMove.enabled[selected] === false ? 'is-move-off' : ''].filter(Boolean).join(' ')}
          role="group"
          tabIndex={0}
          aria-label={t('compareOverlay.stage', {
            defaultValue: 'Overlaid pages. Drag to move the selected layer; Ctrl+wheel zooms it and the arrow keys move it.',
          })}
          data-odv-selected-layer={selected === 'primary' ? 1 : 2}
          {...stageHandlers}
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
  }).isRequired,
  onOverlayAction: PropTypes.func.isRequired,
  sidePanel: PropTypes.shape({
    width: PropTypes.number.isRequired,
    collapseHint: PropTypes.bool.isRequired,
    edge: PropTypes.object.isRequired,
  }),
  mouseMove: PropTypes.shape({
    enabled: PropTypes.shape({ primary: PropTypes.bool, compare: PropTypes.bool }).isRequired,
    set: PropTypes.func.isRequired,
  }),
  onClose: PropTypes.func.isRequired,
  onOpenCurtain: PropTypes.func,
  onPrint: PropTypes.func,
  printDisabled: PropTypes.bool,
  printDialogs: PropTypes.node,
  toolbarEnd: PropTypes.node,
};

export default React.memo(CompareOverlayView);
