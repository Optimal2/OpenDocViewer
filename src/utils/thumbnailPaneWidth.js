// File: src/utils/thumbnailPaneWidth.js
/**
 * File: src/utils/thumbnailPaneWidth.js
 *
 * The width of the thumbnail pane as its edge decides it (components/DocumentViewer/
 * ThumbnailPaneEdge.jsx). The pane is either hidden (width 0) or between `min` and `max` wide.
 * The edge is dragged, or moved with the keyboard:
 *
 * - Dragged narrower than `min` the pane stays at `min` until the drag passes `collapseBelow`;
 *   past it the pane snaps away. Dragged back, or out from the hidden state, it returns at `min`
 *   once the drag is past the same point.
 * - ArrowLeft/ArrowRight step the width (`step`, with Shift `longStep`); ArrowLeft at `min`
 *   hides the pane and ArrowRight on a hidden pane shows it at `min`. Home is `min`, End is
 *   `max`. Enter and Space hide the pane, or show it at the width it last had.
 *
 * @module thumbnailPaneWidth
 */

/**
 * @typedef {Object} PaneWidthLimits
 * @property {number} min           Narrowest shown width (CSS px).
 * @property {number} max           Widest width.
 * @property {number} default       Width at start, and on a double-click on the edge.
 * @property {number} step          Arrow-key step.
 * @property {number} longStep      Arrow-key step with Shift.
 * @property {number} collapseBelow A drag to a width under this hides the pane.
 */

/** @type {Readonly<PaneWidthLimits>} */
export const THUMBNAIL_PANE_WIDTH = Object.freeze({
  min: 196,
  max: 520,
  default: 220,
  step: 16,
  longStep: 48,
  collapseBelow: 98,
});

/**
 * @param {number} width
 * @param {PaneWidthLimits=} limits
 * @returns {number} A shown width: whole pixels between `min` and `max`.
 */
export function clampPaneWidth(width, limits = THUMBNAIL_PANE_WIDTH) {
  const numeric = Number(width);
  if (!Number.isFinite(numeric)) return limits.default;
  return Math.max(limits.min, Math.min(limits.max, Math.round(numeric)));
}

/**
 * The width a drag to `raw` gives.
 *
 * @param {number} raw  Where the drag puts the edge, as a pane width (may be negative).
 * @param {PaneWidthLimits=} limits
 * @returns {number} 0 (hidden) under the collapse point, else a shown width.
 */
export function resolveDraggedPaneWidth(raw, limits = THUMBNAIL_PANE_WIDTH) {
  const numeric = Number(raw);
  if (!Number.isFinite(numeric)) return limits.default;
  return numeric < limits.collapseBelow ? 0 : clampPaneWidth(numeric, limits);
}

/**
 * Whether a drag to `raw` is in the stretch where the pane still shows at `min` but will snap
 * away if the drag goes on: the pane is dimmed there, so the snap is no surprise.
 *
 * @param {number} raw
 * @param {PaneWidthLimits=} limits
 * @returns {boolean}
 */
export function isPaneCollapseHint(raw, limits = THUMBNAIL_PANE_WIDTH) {
  const numeric = Number(raw);
  return Number.isFinite(numeric) && numeric >= limits.collapseBelow && numeric < limits.min;
}

/**
 * The width a key on the edge gives.
 *
 * @param {number} current    Width now; 0 while the pane is hidden.
 * @param {string} key        KeyboardEvent.key.
 * @param {boolean} shiftKey
 * @param {number} lastWidth  The width the pane last had while shown.
 * @param {PaneWidthLimits=} limits
 * @returns {(number|null)} The new width (0 hides), or null when the key is not the edge's.
 */
export function resolvePaneKeyWidth(current, key, shiftKey, lastWidth, limits = THUMBNAIL_PANE_WIDTH) {
  const hidden = !(Number(current) > 0);
  const step = shiftKey ? limits.longStep : limits.step;
  switch (key) {
    case 'ArrowRight':
      return hidden ? limits.min : clampPaneWidth(current + step, limits);
    case 'ArrowLeft':
      if (hidden) return 0;
      return current <= limits.min ? 0 : clampPaneWidth(current - step, limits);
    case 'Home':
      return limits.min;
    case 'End':
      return limits.max;
    case 'Enter':
    case ' ':
      return hidden ? clampPaneWidth(lastWidth > 0 ? lastWidth : limits.default, limits) : 0;
    default:
      return null;
  }
}
