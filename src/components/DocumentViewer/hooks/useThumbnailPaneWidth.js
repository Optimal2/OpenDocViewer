// File: src/components/DocumentViewer/hooks/useThumbnailPaneWidth.js
/**
 * File: src/components/DocumentViewer/hooks/useThumbnailPaneWidth.js
 *
 * State of the thumbnail pane's width and the actions of its edge (ThumbnailPaneEdge.jsx). The
 * rules are in utils/thumbnailPaneWidth.js and the state in hooks/usePaneWidth.js, which the
 * overlay view's side panel shares; this hook gives that state the thumbnail pane's limits and
 * the names the viewer uses.
 */

import { THUMBNAIL_PANE_WIDTH } from '../../../utils/thumbnailPaneWidth.js';
import { usePaneWidth } from './usePaneWidth.js';

/**
 * @typedef {Object} ThumbnailPaneEdgeActions
 * @property {function(): void} onDragStart
 * @property {function(number): void} onDrag        Horizontal distance from where the drag began (CSS px).
 * @property {function(): void} onDragEnd
 * @property {function(string, boolean): boolean} onKey  True when the key was the edge's.
 * @property {function(): void} onResetWidth        Back to the default width.
 * @property {function(): void} onShow              Show a hidden pane at the width it last had.
 */

/**
 * @returns {{
 *   thumbnailWidth: number,
 *   thumbnailWidthMin: number,
 *   thumbnailWidthMax: number,
 *   thumbnailWidthDefault: number,
 *   thumbnailCollapseHint: boolean,
 *   applyThumbnailWidth: function(number): void,
 *   hideThumbnailPane: function(): void,
 *   showThumbnailPane: function(): void,
 *   thumbnailPaneEdge: ThumbnailPaneEdgeActions
 * }}
 */
export function useThumbnailPaneWidth() {
  const pane = usePaneWidth(THUMBNAIL_PANE_WIDTH);
  return {
    thumbnailWidth: pane.width,
    thumbnailWidthMin: THUMBNAIL_PANE_WIDTH.min,
    thumbnailWidthMax: THUMBNAIL_PANE_WIDTH.max,
    thumbnailWidthDefault: THUMBNAIL_PANE_WIDTH.default,
    thumbnailCollapseHint: pane.collapseHint,
    applyThumbnailWidth: pane.apply,
    hideThumbnailPane: pane.hide,
    showThumbnailPane: pane.show,
    thumbnailPaneEdge: pane.edge,
  };
}
