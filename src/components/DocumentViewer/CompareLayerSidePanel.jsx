// File: src/components/DocumentViewer/CompareLayerSidePanel.jsx
/**
 * File: src/components/DocumentViewer/CompareLayerSidePanel.jsx
 *
 * The side panel of a full-surface compare view (CompareOverlayView.jsx, CompareCurtainView.jsx):
 * the view's own controls first, then one card per layer (CompareLayerPanel.jsx), layer 1 for
 * page A and layer 2 for page B, and the panel's edge. Both views show the same panel, so a layer
 * is adjusted in the same place and in the same way in either.
 *
 *   ┌ view ───────────────────────┐
 *   │ [ Transparency | Curtain ]  │   the switch between the two views
 *   │ (1) [———————●———————] (2)   │   what only this view has (`children`): the slider
 *   │                             │   between the layers here, a second switch in the
 *   │                             │   curtain view
 *   └─────────────────────────────┘
 *   ┌ Layer 1 ────────────────────┐
 *   └─────────────────────────────┘
 *   ┌ Layer 2 ────────────────────┐
 *   └─────────────────────────────┘
 *
 * - The view card holds what belongs to the view and not to a layer: the switch that shows which
 *   of the two views this is and opens the other one, and below it the control the view passes
 *   as `children` (the slider between the two layers in the overlay view, the direction of
 *   the border in the curtain view). The switch is written out, and the pressed option is the view that is shown.
 * - The switch is left out when the other view cannot be opened (`onSwitchView` missing: the
 *   other view is switched off in the configuration). The card then holds the view's control
 *   alone.
 *
 * The edge is the thumbnail pane's edge (ThumbnailPaneEdge.jsx, hooks/usePaneWidth.js): it is
 * dragged for the width, snaps away when dragged far to the left, and shows the panel again from
 * its button. It is the panel's one width control and stays in place while the panel is hidden.
 *
 * Renders a fragment: the panel (when it has a width) and the edge, as two children of the
 * view's body row.
 *
 * @component
 */

import React from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import CompareLayerPanel from './CompareLayerPanel.jsx';
import ThumbnailPaneEdge from './ThumbnailPaneEdge.jsx';
import { COMPARE_SIDE_PANEL_WIDTH } from '../../utils/compareOverlay.js';

/** @typedef {('primary'|'compare')} LayerTarget */
/** @typedef {('overlay'|'curtain')} CompareSurfaceView */

const TARGETS = /** @type {Array<LayerTarget>} */ (['primary', 'compare']);
const VIEWS = /** @type {Array<CompareSurfaceView>} */ (['overlay', 'curtain']);

/**
 * @param {Object} props
 * @param {{ width:number, collapseHint:boolean, edge:Object }} props.panel The panel's width state
 *   (hooks/usePaneWidth.js).
 * @param {CompareSurfaceView} props.view The view the panel stands in: the pressed option of
 *   the switch.
 * @param {function(): void=} props.onSwitchView Opens the other view. Without it the switch is
 *   left out.
 * @param {React.ReactNode=} props.children The view's own control, shown below the switch.
 * @param {LayerTarget} props.selected The layer the pointer and the arrow keys move.
 * @param {function(LayerTarget): void} props.onSelect
 * @param {number} props.pageNumberA
 * @param {number} props.pageNumberB
 * @param {{ scale:number, dx:number, dy:number, rotation:number }} props.transformA
 * @param {{ scale:number, dx:number, dy:number, rotation:number }} props.transformB
 * @param {Object} props.imagePropertiesA
 * @param {Object} props.imagePropertiesB
 * @param {Object=} props.imageHandlers Image adjustment handlers for the cards' Color tabs.
 * @param {function(Object): void} props.onAction compareTransformReducer action dispatcher.
 * @param {{ primary:boolean, compare:boolean }=} props.mouseMove Whether dragging the stage
 *   moves each layer (hooks/useLayerMouseMove.js).
 * @param {function(LayerTarget, boolean): void=} props.onMouseMoveChange Without it the cards
 *   have no "Move with the mouse" row.
 * @returns {React.ReactElement}
 */
const CompareLayerSidePanel = ({
  panel,
  view,
  onSwitchView,
  children = null,
  selected,
  onSelect,
  pageNumberA,
  pageNumberB,
  transformA,
  transformB,
  imagePropertiesA,
  imagePropertiesB,
  imageHandlers,
  onAction,
  mouseMove,
  onMouseMoveChange,
}) => {
  const { t } = useTranslation('common');
  const edgeLabels = {
    edge: t('compareOverlay.panelEdge', { defaultValue: 'Layer panel width' }),
    edgeTitle: t('compareOverlay.panelEdgeTitle', {
      defaultValue: 'Drag to change the width of the layer panel; drag far to the left to hide it. Double-click for the default width.',
    }),
    edgeHiddenTitle: t('compareOverlay.panelEdgeHiddenTitle', { defaultValue: 'Drag to the right to show the layer panel' }),
    show: t('compareOverlay.showPanel', { defaultValue: 'Show the layer panel' }),
  };

  const viewText = {
    overlay: t('compareOverlay.modeOverlay', { defaultValue: 'Transparency' }),
    curtain: t('compareCurtain.title', { defaultValue: 'Curtain' }),
  };
  // What the option that is not pressed does, as its tooltip and accessible name.
  const openLabel = {
    overlay: t('toolbar.compareOverlay.open', { defaultValue: 'Overlay the two pages (transparency)' }),
    curtain: t('compareCurtain.open', { defaultValue: 'Curtain: show the calibrated pages with a draggable border' }),
  };
  const showSwitch = typeof onSwitchView === 'function';

  // data-label reserves the width of the pressed option's heavier text, so the switch is the
  // same in one view as in the other.
  const renderViewOption = (option) => (option === view ? (
    <button
      key={option}
      type="button"
      className="odv-btn compare-switch-option compare-view-mode-option is-active"
      aria-pressed="true"
      data-label={viewText[option]}
    >
      {viewText[option]}
    </button>
  ) : (
    <button
      key={option}
      type="button"
      className={`odv-btn compare-switch-option compare-view-mode-option ${option === 'curtain' ? 'compare-overlay-curtain' : 'compare-curtain-overlay'}`}
      aria-pressed="false"
      aria-label={openLabel[option]}
      title={openLabel[option]}
      data-label={viewText[option]}
      onClick={onSwitchView}
    >
      {viewText[option]}
    </button>
  ));

  return (
    <>
      {panel.width > 0 ? (
        <aside
          className={`compare-side-panel${panel.collapseHint ? ' is-collapse-hint' : ''}`}
          style={{ width: `${panel.width}px`, minWidth: `${panel.width}px` }}
          aria-label={t('compareOverlay.panel', { defaultValue: 'Layers' })}
        >
          {showSwitch || children ? (
            <section
              className="compare-mode-card"
              aria-label={t('compareOverlay.modeCard', { defaultValue: 'View' })}
              data-odv-compare-view={view}
            >
              {showSwitch ? (
                <div
                  className="compare-switch compare-view-mode"
                  role="group"
                  aria-label={t('compareOverlay.mode', { defaultValue: 'Compare view' })}
                >
                  {VIEWS.map(renderViewOption)}
                </div>
              ) : null}
              {children}
            </section>
          ) : null}
          {TARGETS.map((target, index) => (
            <CompareLayerPanel
              key={target}
              target={target}
              number={index === 0 ? 1 : 2}
              pageNumber={target === 'primary' ? pageNumberA : pageNumberB}
              selected={selected === target}
              onSelect={onSelect}
              transform={target === 'primary' ? transformA : transformB}
              imageProperties={target === 'primary' ? imagePropertiesA : imagePropertiesB}
              imageHandlers={imageHandlers}
              onAction={onAction}
              mouseMove={mouseMove?.[target] !== false}
              onMouseMoveChange={onMouseMoveChange}
            />
          ))}
        </aside>
      ) : null}
      <ThumbnailPaneEdge
        width={panel.width}
        maxWidth={COMPARE_SIDE_PANEL_WIDTH.max}
        onDragStart={panel.edge.onDragStart}
        onDrag={panel.edge.onDrag}
        onDragEnd={panel.edge.onDragEnd}
        onKey={panel.edge.onKey}
        onResetWidth={panel.edge.onResetWidth}
        onShow={panel.edge.onShow}
        labels={edgeLabels}
      />
    </>
  );
};

const transformShape = PropTypes.shape({
  scale: PropTypes.number.isRequired,
  dx: PropTypes.number.isRequired,
  dy: PropTypes.number.isRequired,
  rotation: PropTypes.number.isRequired,
});

CompareLayerSidePanel.propTypes = {
  panel: PropTypes.shape({
    width: PropTypes.number.isRequired,
    collapseHint: PropTypes.bool.isRequired,
    edge: PropTypes.object.isRequired,
  }).isRequired,
  view: PropTypes.oneOf(['overlay', 'curtain']).isRequired,
  onSwitchView: PropTypes.func,
  children: PropTypes.node,
  selected: PropTypes.oneOf(['primary', 'compare']).isRequired,
  onSelect: PropTypes.func.isRequired,
  pageNumberA: PropTypes.number.isRequired,
  pageNumberB: PropTypes.number.isRequired,
  transformA: transformShape.isRequired,
  transformB: transformShape.isRequired,
  imagePropertiesA: PropTypes.object.isRequired,
  imagePropertiesB: PropTypes.object.isRequired,
  imageHandlers: PropTypes.object,
  onAction: PropTypes.func.isRequired,
  mouseMove: PropTypes.shape({ primary: PropTypes.bool, compare: PropTypes.bool }),
  onMouseMoveChange: PropTypes.func,
};

export default CompareLayerSidePanel;
