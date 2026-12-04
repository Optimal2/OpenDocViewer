// File: src/components/DocumentViewer/hooks/useThumbnailPaneWidth.js
/**
 * File: src/components/DocumentViewer/hooks/useThumbnailPaneWidth.js
 *
 * State of the thumbnail pane's width and the actions of its edge (ThumbnailPaneEdge.jsx). The
 * rules are in utils/thumbnailPaneWidth.js; this hook holds the width, the width the pane last
 * had while shown, and the drag in progress.
 *
 * A drag updates the width at most once per animation frame: a new width refits the page
 * (hooks/useViewerZoomEffects.js), which is too much to do on every pointer move.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  THUMBNAIL_PANE_WIDTH,
  clampPaneWidth,
  isPaneCollapseHint,
  resolveDraggedPaneWidth,
  resolvePaneKeyWidth,
} from '../../../utils/thumbnailPaneWidth.js';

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
  const [thumbnailWidth, setThumbnailWidth] = useState(THUMBNAIL_PANE_WIDTH.default);
  const [thumbnailCollapseHint, setThumbnailCollapseHint] = useState(false);
  const widthRef = useRef(thumbnailWidth);
  widthRef.current = thumbnailWidth;
  const lastShownWidthRef = useRef(THUMBNAIL_PANE_WIDTH.default);
  const dragRef = useRef(/** @type {({ startWidth:number, pending:number, frame:number }|null)} */ (null));

  // The width the pane last had while shown. A drag in progress does not count: if it ends with
  // the pane hidden, the width from before the drag is the one to come back to.
  useEffect(() => {
    if (thumbnailWidth > 0 && !dragRef.current) lastShownWidthRef.current = thumbnailWidth;
  }, [thumbnailWidth]);

  const cancelFrame = useCallback(() => {
    const drag = dragRef.current;
    if (!drag || !drag.frame) return;
    window.cancelAnimationFrame(drag.frame);
    drag.frame = 0;
  }, []);

  useEffect(() => cancelFrame, [cancelFrame]);

  const applyThumbnailWidth = useCallback((next) => {
    const numeric = Number(next);
    if (!Number.isFinite(numeric)) return;
    setThumbnailWidth(numeric <= 0 ? 0 : clampPaneWidth(numeric));
  }, []);

  const hideThumbnailPane = useCallback(() => {
    setThumbnailWidth(0);
  }, []);

  const showThumbnailPane = useCallback(() => {
    setThumbnailWidth((current) => (current > 0 ? current : clampPaneWidth(lastShownWidthRef.current)));
  }, []);

  const onDragStart = useCallback(() => {
    cancelFrame();
    dragRef.current = { startWidth: widthRef.current, pending: widthRef.current, frame: 0 };
  }, [cancelFrame]);

  const onDrag = useCallback((delta) => {
    const drag = dragRef.current;
    if (!drag) return;
    const raw = drag.startWidth + (Number(delta) || 0);
    drag.pending = resolveDraggedPaneWidth(raw);
    setThumbnailCollapseHint(isPaneCollapseHint(raw));
    if (drag.frame) return;
    drag.frame = window.requestAnimationFrame(() => {
      drag.frame = 0;
      setThumbnailWidth(drag.pending);
    });
  }, []);

  const onDragEnd = useCallback(() => {
    const drag = dragRef.current;
    if (!drag) return;
    cancelFrame();
    dragRef.current = null;
    setThumbnailCollapseHint(false);
    if (drag.pending > 0) lastShownWidthRef.current = drag.pending;
    setThumbnailWidth(drag.pending);
  }, [cancelFrame]);

  const onKey = useCallback((key, shiftKey) => {
    const next = resolvePaneKeyWidth(widthRef.current, key, !!shiftKey, lastShownWidthRef.current);
    if (next == null) return false;
    setThumbnailWidth(next);
    return true;
  }, []);

  const onResetWidth = useCallback(() => {
    setThumbnailWidth(THUMBNAIL_PANE_WIDTH.default);
  }, []);

  const thumbnailPaneEdge = useMemo(() => ({
    onDragStart,
    onDrag,
    onDragEnd,
    onKey,
    onResetWidth,
    onShow: showThumbnailPane,
  }), [onDrag, onDragEnd, onDragStart, onKey, onResetWidth, showThumbnailPane]);

  return {
    thumbnailWidth,
    thumbnailWidthMin: THUMBNAIL_PANE_WIDTH.min,
    thumbnailWidthMax: THUMBNAIL_PANE_WIDTH.max,
    thumbnailWidthDefault: THUMBNAIL_PANE_WIDTH.default,
    thumbnailCollapseHint,
    applyThumbnailWidth,
    hideThumbnailPane,
    showThumbnailPane,
    thumbnailPaneEdge,
  };
}
