// File: src/components/DocumentViewer/hooks/useLayerMouseMove.js
/**
 * File: src/components/DocumentViewer/hooks/useLayerMouseMove.js
 *
 * Whether dragging the stage of a full-surface compare view (CompareOverlayView.jsx,
 * CompareCurtainView.jsx) moves a layer: one switch per layer, on from the start, set from the
 * checkbox below the position row of the layer's card (CompareLayerPanel.jsx).
 *
 * The switch is about the mouse alone. A layer whose switch is off stays where it is when the
 * stage is dragged; the arrow keys, the position fields and Ctrl+wheel act on it as before. It
 * is no adjustment of the page: it is not printed, does not mark the layer as adjusted and is
 * not cleared by a reset.
 *
 * The viewer keeps one state for both views (DocumentViewer.jsx), so a choice made in the
 * overlay view holds in the curtain view and when the views are opened again. A view rendered
 * on its own keeps its own.
 *
 * @module useLayerMouseMove
 */

import { useCallback, useMemo, useState } from 'react';

/** @typedef {('primary'|'compare')} LayerTarget */

/**
 * @typedef {Object} LayerMouseMove
 * @property {{ primary: boolean, compare: boolean }} enabled True where dragging moves the layer.
 * @property {function(LayerTarget, boolean): void} set
 */

/**
 * @returns {LayerMouseMove}
 */
export function useLayerMouseMove() {
  const [enabled, setEnabled] = useState({ primary: true, compare: true });
  const set = useCallback((target, value) => {
    if (target !== 'primary' && target !== 'compare') return;
    const next = value !== false;
    setEnabled((current) => (current[target] === next ? current : { ...current, [target]: next }));
  }, []);
  return useMemo(() => ({ enabled, set }), [enabled, set]);
}

export default useLayerMouseMove;
