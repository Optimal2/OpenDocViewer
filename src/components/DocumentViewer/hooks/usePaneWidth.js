// File: src/components/DocumentViewer/hooks/usePaneWidth.js
/**
 * File: src/components/DocumentViewer/hooks/usePaneWidth.js
 *
 * State of a side pane's width and the actions of its edge (ThumbnailPaneEdge.jsx). The rules
 * are in utils/thumbnailPaneWidth.js and take the pane's own limits; this hook holds the width,
 * the width the pane last had while shown, and the drag in progress. Two panes use it: the
 * thumbnail pane (hooks/useThumbnailPaneWidth.js) and the side panel of the overlay view
 * (CompareOverlayView.jsx), so that both are dragged, hidden and shown in the same way.
 *
 * A drag updates the width at most once per animation frame: a new width refits the page beside
 * the pane, which is too much to do on every pointer move.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clampPaneWidth,
  isPaneCollapseHint,
  resolveDraggedPaneWidth,
  resolvePaneKeyWidth,
} from '../../../utils/thumbnailPaneWidth.js';

/**
 * @typedef {Object} PaneEdgeActions
 * @property {function(): void} onDragStart
 * @property {function(number): void} onDrag        Horizontal distance from where the drag began (CSS px).
 * @property {function(): void} onDragEnd
 * @property {function(string, boolean): boolean} onKey  True when the key was the edge's.
 * @property {function(): void} onResetWidth        Back to the default width.
 * @property {function(): void} onShow              Show a hidden pane at the width it last had.
 */

/**
 * @param {Object} limits The pane's PaneWidthLimits (utils/thumbnailPaneWidth.js). One object for
 *   the life of the pane: a module constant.
 * @returns {{
 *   width: number,
 *   collapseHint: boolean,
 *   apply: function(number): void,
 *   hide: function(): void,
 *   show: function(): void,
 *   edge: PaneEdgeActions
 * }}
 */
export function usePaneWidth(limits) {
  const [width, setWidth] = useState(limits.default);
  const [collapseHint, setCollapseHint] = useState(false);
  const widthRef = useRef(width);
  widthRef.current = width;
  const lastShownWidthRef = useRef(limits.default);
  const dragRef = useRef(/** @type {({ startWidth:number, pending:number, frame:number }|null)} */ (null));

  // The width the pane last had while shown. A drag in progress does not count: if it ends with
  // the pane hidden, the width from before the drag is the one to come back to.
  useEffect(() => {
    if (width > 0 && !dragRef.current) lastShownWidthRef.current = width;
  }, [width]);

  const cancelFrame = useCallback(() => {
    const drag = dragRef.current;
    if (!drag || !drag.frame) return;
    window.cancelAnimationFrame(drag.frame);
    drag.frame = 0;
  }, []);

  useEffect(() => cancelFrame, [cancelFrame]);

  const apply = useCallback((next) => {
    const numeric = Number(next);
    if (!Number.isFinite(numeric)) return;
    setWidth(numeric <= 0 ? 0 : clampPaneWidth(numeric, limits));
  }, [limits]);

  const hide = useCallback(() => {
    setWidth(0);
  }, []);

  const show = useCallback(() => {
    setWidth((current) => (current > 0 ? current : clampPaneWidth(lastShownWidthRef.current, limits)));
  }, [limits]);

  const onDragStart = useCallback(() => {
    cancelFrame();
    dragRef.current = { startWidth: widthRef.current, pending: widthRef.current, frame: 0 };
  }, [cancelFrame]);

  const onDrag = useCallback((delta) => {
    const drag = dragRef.current;
    if (!drag) return;
    const raw = drag.startWidth + (Number(delta) || 0);
    drag.pending = resolveDraggedPaneWidth(raw, limits);
    setCollapseHint(isPaneCollapseHint(raw, limits));
    if (drag.frame) return;
    drag.frame = window.requestAnimationFrame(() => {
      drag.frame = 0;
      setWidth(drag.pending);
    });
  }, [limits]);

  const onDragEnd = useCallback(() => {
    const drag = dragRef.current;
    if (!drag) return;
    cancelFrame();
    dragRef.current = null;
    setCollapseHint(false);
    if (drag.pending > 0) lastShownWidthRef.current = drag.pending;
    setWidth(drag.pending);
  }, [cancelFrame]);

  const onKey = useCallback((key, shiftKey) => {
    const next = resolvePaneKeyWidth(widthRef.current, key, !!shiftKey, lastShownWidthRef.current, limits);
    if (next == null) return false;
    setWidth(next);
    return true;
  }, [limits]);

  const onResetWidth = useCallback(() => {
    setWidth(limits.default);
  }, [limits]);

  const edge = useMemo(() => ({
    onDragStart,
    onDrag,
    onDragEnd,
    onKey,
    onResetWidth,
    onShow: show,
  }), [onDrag, onDragEnd, onDragStart, onKey, onResetWidth, show]);

  return useMemo(() => ({ width, collapseHint, apply, hide, show, edge }), [apply, collapseHint, edge, hide, show, width]);
}
