// File: src/components/DocumentViewer/CompareZoomOverlay.jsx
/**
 * File: src/components/DocumentViewer/CompareZoomOverlay.jsx
 *
 * The pane's quick adjustments, tucked behind a ring at the top-left of the pane. At rest the zone
 * is a short (semi-transparent) capsule: the ring is its top, and a chevron in its lip below the
 * ring hints at the controls. Hovering the zone, keyboard focus inside it, or a tap makes that
 * same frame grow downwards into a vertical control, uncovering the controls as it passes them:
 *
 *     ( ring )
 *   [ zoom_in ]
 *       ×N
 *   [ zoom_out ]
 *   [ rotate −90° ]
 *   [ rotate +90° ]
 *   [ move ]
 *   [ image ]
 *
 * - The ring is `marker` in compare mode: the pane marker ring, which also selects the pane. With
 *   one page shown there is no marker, and the zone has a ring of its own that only opens it.
 * - Rotation and move need `onAction` (the compareTransformReducer dispatcher) and `transform`.
 *   The move control is dragged to move the page, and takes the arrow keys while it has focus
 *   (1 px, Shift: 10 px).
 * - `extra` adds one more control at the end of the expanded column (the pane's image button).
 *
 * It collapses shortly after the pointer has left and focus has moved out, and at once on Escape.
 * - Only the shape on screen takes pointer events: the capsule at rest (the ring and the lip below
 *   it), the pill when unfolded. The collapsed controls are hidden (not focusable, not in the
 *   accessibility tree), so scrolling and clicking the page around it stay natural.
 * - Accessible: titles/aria-labels, a focusable live-updating factor, Tab order ring → zoom in →
 *   factor → zoom out → rotation → move → image.
 *
 * @component
 * @param {Object} props
 * @param {number} props.value              Current post-zoom factor (e.g., 1.0)
 * @param {function():void} props.onInc     Increment handler (e.g., +0.1, clamped upstream)
 * @param {function():void} props.onDec     Decrement handler (e.g., -0.1, clamped upstream)
 * @param {number} [props.min]  Lower clamp for disabling "−"; defaults to the transform's minScale (0.1).
 * @param {number} [props.max]  Upper clamp for disabling "+"; defaults to the transform's maxScale (8).
 * @param {('primary'|'compare')} [props.pane='primary']  Pane tone: blue (primary) or orange (compare).
 * @param {React.ReactNode} [props.marker=null]  The pane marker ring (first focusable element).
 *   Without it the zone renders its own ring.
 * @param {boolean} [props.adjusted=false]  The page has an adjustment: the zone's whole shape is
 *   filled (only with the zone's own ring, that is with one page shown).
 * @param {{ scale:number, dx:number, dy:number, rotation:number }} [props.transform]  The page's transform.
 * @param {function(Object):void} [props.onAction]  compareTransformReducer action dispatcher.
 * @param {React.ReactNode} [props.extra=null]  One more control at the end of the column.
 * @returns {JSX.Element}
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import { COMPARE_TRANSFORM_LIMITS, resolveTransformKeyAction } from '../../utils/compareTransform.js';
import { isFineTuneEnabled } from '../../utils/runtimeConfig.js';

/** Delay before the zone collapses after the pointer/focus has left, so it does not flicker. */
const COLLAPSE_DELAY_MS = 180;

/** A press on the move control becomes a drag after this many pixels. */
const MOVE_SLOP_PX = 3;

/**
 * @param {EventTarget|null} target
 * @returns {boolean}
 */
function isKeyboardFocus(target) {
  try {
    return target instanceof Element && target.matches(':focus-visible');
  } catch {
    return false;
  }
}

/**
 * CompareZoomOverlay
 * Parent owns the page's transform and clamping; this component only owns the expanded/collapsed
 * state and the move control's drag.
 */
const CompareZoomOverlay = ({
  value,
  onInc,
  onDec,
  min = COMPARE_TRANSFORM_LIMITS.minScale,
  max = COMPARE_TRANSFORM_LIMITS.maxScale,
  pane = 'primary',
  marker = null,
  adjusted = false,
  transform,
  onAction,
  extra = null,
}) => {
  const { t } = useTranslation('common');
  const v = Number.isFinite(value) ? value : 1.0;
  const display = `×${v.toFixed(1)}`;
  const target = pane === 'compare' ? 'compare' : 'primary';
  const canTransform = typeof onAction === 'function';

  const atMin = v <= min + 1e-9;
  const atMax = v >= max - 1e-9;

  const [expanded, setExpanded] = useState(false);
  const [moving, setMoving] = useState(false);
  const zoneRef = useRef(/** @type {HTMLDivElement|null} */ (null));
  const collapseTimerRef = useRef(0);
  const pointerInsideRef = useRef(false);
  const focusInsideRef = useRef(false);
  // After Escape the zone stays collapsed while focus remains on the ring.
  const suppressedRef = useRef(false);
  const moveRef = useRef(/** @type {(null|{
    pointerId: number, startX: number, startY: number, dx: number, dy: number, scale: number,
    moved: boolean, frame: number, pending: (null|{ dx: number, dy: number })
  })} */ (null));
  const transformRef = useRef(transform);
  transformRef.current = transform;
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  const cancelCollapse = useCallback(() => {
    if (collapseTimerRef.current) {
      window.clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = 0;
    }
  }, []);

  const sync = useCallback(() => {
    cancelCollapse();
    if (pointerInsideRef.current || focusInsideRef.current || moveRef.current) {
      setExpanded(true);
      return;
    }
    collapseTimerRef.current = window.setTimeout(() => {
      collapseTimerRef.current = 0;
      setExpanded(false);
    }, COLLAPSE_DELAY_MS);
  }, [cancelCollapse]);

  useEffect(() => cancelCollapse, [cancelCollapse]);

  useEffect(() => () => {
    const move = moveRef.current;
    if (move?.frame) window.cancelAnimationFrame(move.frame);
    moveRef.current = null;
  }, []);

  // A lifted finger sends no pointerleave of its own, so a tap elsewhere collapses a tapped zone.
  useEffect(() => {
    if (!expanded) return undefined;
    const onPointerDown = (event) => {
      if (zoneRef.current?.contains(/** @type {Node} */ (event.target))) return;
      // Only a zone that still counts the pointer as inside has anything to learn from the
      // press. One that the pointer has left is already folding: starting its delay over on
      // every press elsewhere would hold it open for as long as the presses keep coming.
      if (!pointerInsideRef.current) return;
      pointerInsideRef.current = false;
      sync();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [expanded, sync]);

  const handlePointerEnter = () => {
    suppressedRef.current = false;
    pointerInsideRef.current = true;
    sync();
  };

  const handlePointerLeave = (event) => {
    if (event.pointerType === 'touch') return;
    pointerInsideRef.current = false;
    sync();
  };

  const handleFocus = (event) => {
    // A mouse click on the ring leaves focus there; only keyboard focus keeps the zone open.
    focusInsideRef.current = !suppressedRef.current && isKeyboardFocus(event.target);
    sync();
  };

  const handleBlur = (event) => {
    if (zoneRef.current?.contains(/** @type {Node|null} */ (event.relatedTarget))) return;
    focusInsideRef.current = false;
    suppressedRef.current = false;
    sync();
  };

  const handleKeyDown = (event) => {
    if (event.key !== 'Escape' || !expanded) return;
    event.preventDefault();
    event.stopPropagation();
    suppressedRef.current = true;
    pointerInsideRef.current = false;
    focusInsideRef.current = false;
    cancelCollapse();
    setExpanded(false);
    // Focus inside the controls would vanish with them; return it to the ring.
    const zone = zoneRef.current;
    if (zone && zone.contains(document.activeElement) && document.activeElement?.closest('.compare-zoom-overlay')) {
      /** @type {HTMLElement|null} */ (zone.querySelector('button, [tabindex]'))?.focus();
    }
  };

  // The zone's own ring: a press opens the zone, also after Escape closed it under the focus.
  const handleHeadClick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    suppressedRef.current = false;
    if (document.activeElement === event.currentTarget) focusInsideRef.current = true;
    sync();
  };

  // Prevent text selection on rapid clicks / double-clicks
  const preventSelect = (e) => {
    e.preventDefault();
  };

  const rotate = (delta) => onAction?.({ type: 'rotate', target, delta });

  const handleMoveKeyDown = (event) => {
    const action = resolveTransformKeyAction(event, target);
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    onAction?.(action);
  };

  const flushMove = () => {
    const move = moveRef.current;
    if (!move) return;
    if (move.frame) {
      window.cancelAnimationFrame(move.frame);
      move.frame = 0;
    }
    if (!move.pending) return;
    const pending = move.pending;
    move.pending = null;
    onActionRef.current?.({ type: 'set', target, transform: pending });
  };

  const handleMovePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const current = transformRef.current || { scale: 1, dx: 0, dy: 0 };
    moveRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dx: Number(current.dx) || 0,
      dy: Number(current.dy) || 0,
      scale: Number(current.scale) || 1,
      moved: false,
      frame: 0,
      pending: null,
    };
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch {}
    setMoving(true);
    sync();
  };

  const handleMovePointerMove = (event) => {
    const move = moveRef.current;
    if (!move || move.pointerId !== event.pointerId) return;
    const moveX = event.clientX - move.startX;
    const moveY = event.clientY - move.startY;
    if (!move.moved && Math.hypot(moveX, moveY) < MOVE_SLOP_PX) return;
    move.moved = true;
    // dx/dy are CSS px at transform scale 1, so a screen move of N px is N / scale.
    move.pending = { dx: move.dx + moveX / move.scale, dy: move.dy + moveY / move.scale };
    if (move.frame) return;
    // Once per frame: every change lays the viewer out again.
    move.frame = window.requestAnimationFrame(() => {
      move.frame = 0;
      if (moveRef.current === move) flushMove();
    });
  };

  const finishMove = (event) => {
    const move = moveRef.current;
    if (!move || move.pointerId !== event.pointerId) return;
    flushMove();
    moveRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {}
    setMoving(false);
    // The pointer may have ended far from the zone: it is inside only when it is over the zone.
    const box = zoneRef.current?.getBoundingClientRect();
    pointerInsideRef.current = !!box && event.pointerType !== 'touch'
      && event.clientX >= box.left && event.clientX <= box.right
      && event.clientY >= box.top && event.clientY <= box.bottom;
    sync();
  };

  const headLabel = t('compareZoom.open', { defaultValue: 'Adjust the page: zoom, rotation, position and image' });
  const moveLabel = t('compareZoom.move', { defaultValue: 'Move the page: drag from here, or use the arrow keys (Shift: 10 px)' });
  const rotateLeftLabel = t('toolbar.rotateLeft90', { defaultValue: 'Rotate left 90°' });
  const rotateRightLabel = t('toolbar.rotateRight90', { defaultValue: 'Rotate right 90°' });

  if (!isFineTuneEnabled()) return marker ? <div className="compare-zoom-zone">{marker}</div> : null;
  return (
    <div
      ref={zoneRef}
      className={[
        'compare-zoom-zone',
        pane === 'compare' ? 'is-compare' : 'is-primary',
        marker ? '' : 'is-standalone',
        expanded ? 'is-expanded' : '',
        moving ? 'is-moving' : '',
      ].filter(Boolean).join(' ')}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    >
      {marker || (
        <button
          type="button"
          className={`odv-pane-selector is-primary odv-pane-tools-head${adjusted ? ' is-adjusted' : ''}`}
          aria-label={headLabel}
          aria-expanded={expanded}
          title={headLabel}
          onClick={handleHeadClick}
        >
          <span className="material-icons" aria-hidden="true">tune</span>
        </button>
      )}
      {/* The body is as tall as the controls; the frame is the one shape drawn around them,
          a capsule at rest that grows to the body's height (layout.css). */}
      <div className="compare-zoom-body">
        <span className="compare-zoom-frame" aria-hidden="true" />
        <div
          className="compare-zoom-overlay"
          role="group"
          aria-label={t('compareZoom.groupLabel', { defaultValue: 'Page adjustments' })}
          // Also prevent accidental text selection when double-clicking near the label
          onMouseDown={preventSelect}
          onDoubleClick={preventSelect}
        >
          <button
            type="button"
            className="odv-btn icon"
            onClick={onInc}
            onMouseDown={preventSelect}
            onDoubleClick={preventSelect}
            draggable={false}
            title={t('compareZoom.increase', { defaultValue: 'Increase pane zoom' })}
            aria-label={t('compareZoom.increase', { defaultValue: 'Increase pane zoom' })}
            disabled={atMax}
          >
            {/* Use same icon family as main toolbar, just smaller; CSS will size/color */}
            <span className="material-icons" aria-hidden="true">zoom_in</span>
          </button>

          <output
            className="factor"
            tabIndex={0}
            aria-label={`${t('compareZoom.factor', { defaultValue: 'Pane zoom factor' })} ${display}`}
            aria-live="polite"
          >
            {display}
          </output>

          <button
            type="button"
            className="odv-btn icon"
            onClick={onDec}
            onMouseDown={preventSelect}
            onDoubleClick={preventSelect}
            draggable={false}
            title={t('compareZoom.decrease', { defaultValue: 'Decrease pane zoom' })}
            aria-label={t('compareZoom.decrease', { defaultValue: 'Decrease pane zoom' })}
            disabled={atMin}
          >
            <span className="material-icons" aria-hidden="true">zoom_out</span>
          </button>

          {canTransform ? (
            <>
              <button
                type="button"
                className="odv-btn icon is-group-start"
                data-odv-zone-control="rotate-left"
                onClick={() => rotate(-90)}
                draggable={false}
                title={rotateLeftLabel}
                aria-label={rotateLeftLabel}
              >
                <span className="material-icons" aria-hidden="true">rotate_90_degrees_ccw</span>
              </button>
              <button
                type="button"
                className="odv-btn icon"
                data-odv-zone-control="rotate-right"
                onClick={() => rotate(90)}
                draggable={false}
                title={rotateRightLabel}
                aria-label={rotateRightLabel}
              >
                <span className="material-icons" aria-hidden="true">rotate_90_degrees_cw</span>
              </button>
              <button
                type="button"
                className={`odv-btn icon is-group-start compare-zoom-move${moving ? ' is-moving' : ''}`}
                data-odv-zone-control="move"
                data-odv-shortcuts="off"
                draggable={false}
                title={moveLabel}
                aria-label={moveLabel}
                onKeyDown={handleMoveKeyDown}
                onPointerDown={handleMovePointerDown}
                onPointerMove={handleMovePointerMove}
                onPointerUp={finishMove}
                onPointerCancel={finishMove}
                onLostPointerCapture={finishMove}
              >
                <span className="material-icons" aria-hidden="true">open_with</span>
              </button>
            </>
          ) : null}
          {extra}
        </div>
      </div>
    </div>
  );
};

CompareZoomOverlay.propTypes = {
  value: PropTypes.number.isRequired,
  onInc: PropTypes.func.isRequired,
  onDec: PropTypes.func.isRequired,
  min: PropTypes.number,
  max: PropTypes.number,
  pane: PropTypes.oneOf(['primary', 'compare']),
  marker: PropTypes.node,
  adjusted: PropTypes.bool,
  transform: PropTypes.shape({
    scale: PropTypes.number.isRequired,
    dx: PropTypes.number.isRequired,
    dy: PropTypes.number.isRequired,
    rotation: PropTypes.number.isRequired,
  }),
  onAction: PropTypes.func,
  extra: PropTypes.node,
};

export default React.memo(CompareZoomOverlay);
