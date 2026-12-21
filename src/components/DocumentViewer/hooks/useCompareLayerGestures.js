// File: src/components/DocumentViewer/hooks/useCompareLayerGestures.js
/**
 * File: src/components/DocumentViewer/hooks/useCompareLayerGestures.js
 *
 * What the stage of a full-surface compare view does with the selected layer, shared by the
 * overlay view and the curtain view (CompareOverlayView.jsx, CompareCurtainView.jsx):
 *
 * - Dragging the stage moves the selected layer. While dragging, the layer's stage style is
 *   written directly and the offset is committed to the viewer context on release, so the pages
 *   are not re-rendered by a drag. A press on an element marked `data-odv-layer-drag="off"`
 *   (the curtain's border) is left to that element. With `dragEnabled` false (the selected
 *   layer's "Move with the mouse" is off, hooks/useLayerMouseMove.js) a drag moves nothing; the
 *   wheel and the keys below are not affected. Should it go off under a drag in progress (a
 *   second pointer, a script), the drag is dropped and the layer is back where the drag found it.
 * - Ctrl/Cmd+wheel over the stage zooms the selected layer 1 % a notch.
 * - The arrow keys move the selected layer (1 px, Shift 10 px), except from a control that uses
 *   them itself (compareViewKeys.js).
 * - Escape leaves the view (also from a slider; a text field keeps Escape for itself, and so
 *   does an open modal dialog).
 *
 * @module useCompareLayerGestures
 */

import { useEffect, useRef, useState } from 'react';
import { buildCompareTransformCss, selectCompareTransform } from '../../../utils/compareTransform.js';
import { resolveOverlayNudgeKeyAction } from '../../../utils/compareOverlay.js';
import { hasActiveModalDialog, isOwnKeyTarget, shouldEscapeCloseView } from '../compareViewKeys.js';

/** @typedef {('primary'|'compare')} LayerTarget */

const DRAG_THRESHOLD_PX = 3;

/**
 * @param {Object} options
 * @param {function(): boolean} options.isEnabled The view's runtime switch, read on each key.
 * @param {{ current: (HTMLElement|null) }} options.stageRef The stage element.
 * @param {{ current: Record<LayerTarget, (HTMLElement|null)> }} options.layerRefs The element of
 *   each layer, whose `.document-render-container` carries the page's transform.
 * @param {LayerTarget} options.selected The layer the gestures act on.
 * @param {{ primary:Object, compare:Object }} options.transforms Per-page transforms (viewer context).
 * @param {function(Object): void} options.onTransformAction compareTransformReducer dispatcher.
 * @param {function(): void} options.onClose Leaves the view.
 * @param {boolean} [options.dragEnabled=true] False: dragging the stage does not move the
 *   selected layer.
 * @returns {{ dragging: boolean, stageHandlers: Object }} `stageHandlers` are the pointer
 *   handlers to spread on the stage element.
 */
export function useCompareLayerGestures({ isEnabled, stageRef, layerRefs, selected, transforms, onTransformAction, onClose, dragEnabled = true }) {
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef(/** @type {(null|{
    pointerId: number,
    target: LayerTarget,
    stage: HTMLElement,
    transform: { scale:number, dx:number, dy:number, rotation:number },
    startX: number,
    startY: number,
    dx: number,
    dy: number,
    moved: boolean
  })} */ (null));

  // Window listeners read the latest props without re-subscribing on every transform change.
  const latestRef = useRef({ isEnabled, selected, transforms, onTransformAction, onClose, dragEnabled });
  latestRef.current = { isEnabled, selected, transforms, onTransformAction, onClose, dragEnabled };

  // Escape leaves the view; the arrow keys move the selected layer.
  useEffect(() => {
    /** @param {KeyboardEvent} event */
    const onKeyDown = (event) => {
      const latest = latestRef.current;
      if (!latest.isEnabled()) return;
      if (event.defaultPrevented || event.isComposing) return;
      if (hasActiveModalDialog()) return;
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
  }, [stageRef]);

  const onPointerDown = (event) => {
    if (event.button !== 0 || event.isPrimary === false) return;
    if (event.target instanceof Element && event.target.closest('[data-odv-layer-drag="off"]')) return;
    const latest = latestRef.current;
    if (latest.dragEnabled === false) return;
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

  // Ends the drag: pointer capture released, and the dragging state cleared.
  const releaseDrag = (drag) => {
    dragRef.current = null;
    setDragging(false);
    try {
      if (stageRef.current?.hasPointerCapture?.(drag.pointerId)) stageRef.current.releasePointerCapture(drag.pointerId);
    } catch {}
  };

  // True when the dragged layer's "Move with the mouse" went off after the drag began. The
  // drag is then dropped: the style written by it is taken back, and nothing is committed.
  const dropDisabledDrag = (drag) => {
    const latest = latestRef.current;
    if (latest.dragEnabled !== false || latest.selected !== drag.target) return false;
    releaseDrag(drag);
    if (drag.moved) drag.stage.style.transform = buildCompareTransformCss(drag.transform);
    return true;
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== Number(event.pointerId)) return;
    if (dropDisabledDrag(drag)) return;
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
    if (dropDisabledDrag(drag)) return;
    releaseDrag(drag);
    if (drag.moved) {
      latestRef.current.onTransformAction({ type: 'set', target: drag.target, transform: { dx: drag.dx, dy: drag.dy } });
    }
  };

  return {
    dragging,
    stageHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
      onLostPointerCapture: finishDrag,
      // A native drag-and-drop would send pointercancel and end the drag after its first step.
      onDragStart: (event) => { if (dragRef.current) event.preventDefault(); },
    },
  };
}

export default useCompareLayerGestures;
