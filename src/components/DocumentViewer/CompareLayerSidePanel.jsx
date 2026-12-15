// File: src/components/DocumentViewer/CompareLayerSidePanel.jsx
/**
 * File: src/components/DocumentViewer/CompareLayerSidePanel.jsx
 *
 * The side panel of a full-surface compare view (CompareOverlayView.jsx, CompareCurtainView.jsx):
 * one card per layer (CompareLayerPanel.jsx), layer 1 for page A and layer 2 for page B, and the
 * panel's edge. Both views show the same panel, so a layer is adjusted in the same place and in
 * the same way in either.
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

const TARGETS = /** @type {Array<LayerTarget>} */ (['primary', 'compare']);

/**
 * @param {Object} props
 * @param {{ width:number, collapseHint:boolean, edge:Object }} props.panel The panel's width state
 *   (hooks/usePaneWidth.js).
 * @param {LayerTarget} props.selected The layer the pointer and the arrow keys move.
 * @param {function(LayerTarget): void} props.onSelect
 * @param {(LayerTarget|null)=} props.top The layer that lies on top, where the view has a say in
 *   it (the overlay view); its card says so. Null where the order is fixed (the curtain view).
 * @param {number} props.pageNumberA
 * @param {number} props.pageNumberB
 * @param {{ scale:number, dx:number, dy:number, rotation:number }} props.transformA
 * @param {{ scale:number, dx:number, dy:number, rotation:number }} props.transformB
 * @param {Object} props.imagePropertiesA
 * @param {Object} props.imagePropertiesB
 * @param {Object=} props.imageHandlers Image adjustment handlers for the cards' Color tabs.
 * @param {function(Object): void} props.onAction compareTransformReducer action dispatcher.
 * @returns {React.ReactElement}
 */
const CompareLayerSidePanel = ({
  panel,
  selected,
  onSelect,
  top = null,
  pageNumberA,
  pageNumberB,
  transformA,
  transformB,
  imagePropertiesA,
  imagePropertiesB,
  imageHandlers,
  onAction,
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

  return (
    <>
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
              onSelect={onSelect}
              transform={target === 'primary' ? transformA : transformB}
              imageProperties={target === 'primary' ? imagePropertiesA : imagePropertiesB}
              imageHandlers={imageHandlers}
              onAction={onAction}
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
  selected: PropTypes.oneOf(['primary', 'compare']).isRequired,
  onSelect: PropTypes.func.isRequired,
  top: PropTypes.oneOf(['primary', 'compare']),
  pageNumberA: PropTypes.number.isRequired,
  pageNumberB: PropTypes.number.isRequired,
  transformA: transformShape.isRequired,
  transformB: transformShape.isRequired,
  imagePropertiesA: PropTypes.object.isRequired,
  imagePropertiesB: PropTypes.object.isRequired,
  imageHandlers: PropTypes.object,
  onAction: PropTypes.func.isRequired,
};

export default CompareLayerSidePanel;
