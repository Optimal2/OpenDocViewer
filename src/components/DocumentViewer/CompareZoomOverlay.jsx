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
 *   [ zoom_in ]       compare mode only
 *      N %            compare mode only
 *   [ zoom_out ]      compare mode only
 *   [ rotate −90° ]
 *   [ rotate +90° ]
 *   [ image ]
 *   [ resolution ]    PDF pages only
 *   [ reset ]
 *
 * - The ring is `marker` in compare mode: the pane marker ring, which also selects the pane. With
 *   one page shown there is no marker, and the zone has a ring of its own that only opens it.
 * - The zoom belongs to compare mode, where each pane has a zoom of its own beside the toolbar's
 *   shared one. With one page shown the toolbar's zoom is the only one: the parent passes no
 *   `onInc`/`onDec` then, and the three zoom controls are not there at all.
 * - Rotation needs `onAction` (the compareTransformReducer dispatcher).
 * - There is no move control: the ordinary viewer shows no page offset (the offset belongs to
 *   the overlay and curtain views), and a zoomed page is panned by dragging or scrolling it.
 * - `extra` adds one more control after the rotation (the pane's image button).
 * - The resolution control needs `resolutionBoost`, which a page has only when it is a PDF page:
 *   on any other page the control is not there at all. It renders the page once more at a higher
 *   resolution; once that is running, done or not possible it says so and does nothing.
 * - The reset is the last control. It needs `onReset` and takes back everything the zone
 *   changes on the page (its rotation and its image, and its zoom where the zone has one,
 *   which is compare mode); with nothing to take back
 *   (`adjusted` false) it says so and does nothing.
 * - A control that has nothing to do is marked `aria-disabled` and keeps its place in the Tab
 *   order: a real `disabled` would drop the keyboard focus that holds the zone open.
 *
 * It collapses shortly after the pointer has left and focus has moved out, and at once on Escape.
 * - Only the shape on screen takes pointer events: the capsule at rest (the ring and the lip below
 *   it), the pill when unfolded. The collapsed controls are hidden (not focusable, not in the
 *   accessibility tree), so scrolling and clicking the page around it stay natural.
 * - The zoom is shown in percent (`120 %` for a factor of 1.2), read out in the user's language.
 * - Accessible: titles/aria-labels, a focusable live-updating zoom value, Tab order ring → zoom
 *   in → zoom value → zoom out → rotation → image → resolution → reset. Without the zoom (one
 *   page shown) the order is ring → rotation → image → resolution → reset.
 *
 * @component
 * @param {Object} props
 * @param {number} [props.value=1]          Current post-zoom factor (e.g., 1.0); shown as 100 %
 * @param {function():void} [props.onInc]   Increment handler (e.g., +0.1, clamped upstream).
 *   The zoom controls are rendered only when both `onInc` and `onDec` are given.
 * @param {function():void} [props.onDec]   Decrement handler (e.g., -0.1, clamped upstream)
 * @param {number} [props.min]  Lower clamp for disabling "−"; defaults to the transform's minScale (0.1).
 * @param {number} [props.max]  Upper clamp for disabling "+"; defaults to the transform's maxScale (8).
 * @param {('primary'|'compare')} [props.pane='primary']  Pane tone: blue (primary) or orange (compare).
 * @param {React.ReactNode} [props.marker=null]  The pane marker ring (first focusable element).
 *   Without it the zone renders its own ring.
 * @param {boolean} [props.adjusted=false]  The page has an adjustment: the reset has something
 *   to take back, and with the zone's own ring (one page shown) the zone's whole shape is filled.
 * @param {function(Object):void} [props.onAction]  compareTransformReducer action dispatcher.
 * @param {React.ReactNode} [props.extra=null]  One more control after the rotation.
 * @param {('available'|'pending'|'done'|'maxed'|null)} [props.resolutionBoost=null]
 *   Where the page's PDF resolution boost stands; null on a page that is not a PDF page.
 * @param {function():void} [props.onBoostResolution]  Render the page at a higher resolution.
 * @param {function():void} [props.onReset]  Take back what the zone changes: the page's rotation
 *   and image, and its zoom where the zone has one (compare mode).
 * @returns {JSX.Element}
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import { COMPARE_TRANSFORM_LIMITS } from '../../utils/compareTransform.js';
import { isFineTuneEnabled } from '../../utils/runtimeConfig.js';

/** Delay before the zone collapses after the pointer/focus has left, so it does not flicker. */
const COLLAPSE_DELAY_MS = 180;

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
 * A whole percent written the way the language writes it (`120%`, `120 %`).
 * @param {number} percent
 * @param {string} language
 * @returns {string}
 */
function formatPercent(percent, language) {
  try {
    return new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 0 }).format(percent / 100);
  } catch {
    return `${percent} %`;
  }
}

/**
 * CompareZoomOverlay
 * Parent owns the page's transform and clamping; this component only owns the expanded/collapsed
 * state.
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
  onAction,
  extra = null,
  resolutionBoost = null,
  onBoostResolution,
  onReset,
}) => {
  const { t, i18n } = useTranslation('common');
  const v = Number.isFinite(value) ? value : 1.0;
  // Shown as a whole percent: the number, and a small unit sign that fits the narrow column.
  const percent = Math.round(v * 100);
  const spokenPercent = formatPercent(percent, String(i18n?.resolvedLanguage || i18n?.language || 'en'));
  const target = pane === 'compare' ? 'compare' : 'primary';
  const canTransform = typeof onAction === 'function';
  // Compare mode only: with one page shown the toolbar's zoom is the page's only zoom.
  const canZoom = typeof onInc === 'function' && typeof onDec === 'function';

  const atMin = v <= min + 1e-9;
  const atMax = v >= max - 1e-9;

  const [expanded, setExpanded] = useState(false);
  const zoneRef = useRef(/** @type {HTMLDivElement|null} */ (null));
  const collapseTimerRef = useRef(0);
  const pointerInsideRef = useRef(false);
  const focusInsideRef = useRef(false);
  // After Escape the zone stays collapsed while focus remains on the ring.
  const suppressedRef = useRef(false);

  const cancelCollapse = useCallback(() => {
    if (collapseTimerRef.current) {
      window.clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = 0;
    }
  }, []);

  const sync = useCallback(() => {
    cancelCollapse();
    if (pointerInsideRef.current || focusInsideRef.current) {
      setExpanded(true);
      return;
    }
    collapseTimerRef.current = window.setTimeout(() => {
      collapseTimerRef.current = 0;
      setExpanded(false);
    }, COLLAPSE_DELAY_MS);
  }, [cancelCollapse]);

  useEffect(() => cancelCollapse, [cancelCollapse]);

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
    // The press that closed the image panel does not fold the zone too while it is held.
    if (event.repeat) return;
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

  const headLabel = t('compareZoom.open', { defaultValue: 'Adjust the page: rotation and color' });
  const rotateLeftLabel = t('toolbar.rotateLeft90', { defaultValue: 'Rotate left 90°' });
  const rotateRightLabel = t('toolbar.rotateRight90', { defaultValue: 'Rotate right 90°' });

  // The resolution control: only a PDF page has one.
  const showResolution = !!resolutionBoost && typeof onBoostResolution === 'function';
  const canBoostResolution = resolutionBoost === 'available';
  const resolutionLabel = resolutionBoost === 'pending'
    ? t('toolbar.enhancePdfResolutionPending', { defaultValue: 'Increasing PDF page resolution…' })
    : resolutionBoost === 'done'
      ? t('toolbar.enhancePdfResolutionDone', { defaultValue: 'Resolution boost already applied to this PDF page' })
      : resolutionBoost === 'maxed'
        ? t('toolbar.enhancePdfResolutionMaxed', { defaultValue: 'This PDF page already renders at the maximum safe resolution' })
        : t('toolbar.enhancePdfResolution', { defaultValue: 'Increase PDF page resolution' });
  const boostResolution = () => { if (canBoostResolution) onBoostResolution?.(); };

  // The reset: the last control, with something to do only while the page is adjusted.
  const showReset = typeof onReset === 'function';
  // One name in both states: the dimmed button says that there is nothing to reset.
  const resetLabel = t('compareZoom.reset', { defaultValue: 'Reset' });
  const reset = () => { if (adjusted) onReset?.(); };

  if (!isFineTuneEnabled()) return marker ? <div className="compare-zoom-zone">{marker}</div> : null;
  return (
    <div
      ref={zoneRef}
      className={[
        'compare-zoom-zone',
        pane === 'compare' ? 'is-compare' : 'is-primary',
        marker ? '' : 'is-standalone',
        expanded ? 'is-expanded' : '',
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
          {canZoom ? (
            <>
              <button
                type="button"
                className="odv-btn icon"
                onClick={onInc}
                onMouseDown={preventSelect}
                onDoubleClick={preventSelect}
                draggable={false}
                title={t('compareZoom.increase', { defaultValue: 'Zoom in' })}
                aria-label={t('compareZoom.increase', { defaultValue: 'Zoom in' })}
                disabled={atMax}
              >
                {/* Use same icon family as main toolbar, just smaller; CSS will size/color */}
                <span className="material-icons" aria-hidden="true">zoom_in</span>
              </button>

              <output
                className="factor"
                tabIndex={0}
                aria-label={`${t('compareZoom.factor', { defaultValue: 'Pane zoom' })} ${spokenPercent}`}
                aria-live="polite"
              >
                {percent}<span className="factor-unit" aria-hidden="true">%</span>
              </output>

              <button
                type="button"
                className="odv-btn icon"
                onClick={onDec}
                onMouseDown={preventSelect}
                onDoubleClick={preventSelect}
                draggable={false}
                title={t('compareZoom.decrease', { defaultValue: 'Zoom out' })}
                aria-label={t('compareZoom.decrease', { defaultValue: 'Zoom out' })}
                disabled={atMin}
              >
                <span className="material-icons" aria-hidden="true">zoom_out</span>
              </button>
            </>
          ) : null}

          {canTransform ? (
            <>
              <button
                type="button"
                className={`odv-btn icon${canZoom ? ' is-group-start' : ''}`}
                data-odv-zone-control="rotate-left"
                onClick={() => rotate(-90)}
                draggable={false}
                title={rotateLeftLabel}
                aria-label={rotateLeftLabel}
              >
                <span className="material-icons" aria-hidden="true">rotate_left</span>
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
                <span className="material-icons" aria-hidden="true">rotate_right</span>
              </button>
            </>
          ) : null}
          {extra}
          {showResolution ? (
            <button
              type="button"
              className={`odv-btn icon${resolutionBoost === 'pending' || resolutionBoost === 'done' ? ' is-on' : ''}`}
              data-odv-zone-control="resolution"
              data-odv-resolution-boost={resolutionBoost}
              onClick={boostResolution}
              draggable={false}
              title={resolutionLabel}
              aria-label={resolutionLabel}
              aria-disabled={canBoostResolution ? undefined : true}
            >
              <span className="material-icons" aria-hidden="true">high_quality</span>
            </button>
          ) : null}
          {showReset ? (
            <button
              type="button"
              className="odv-btn icon is-group-start"
              data-odv-zone-control="reset"
              onClick={reset}
              draggable={false}
              title={resetLabel}
              aria-label={resetLabel}
              aria-disabled={adjusted ? undefined : true}
            >
              <span className="material-icons" aria-hidden="true">restart_alt</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

CompareZoomOverlay.propTypes = {
  value: PropTypes.number,
  onInc: PropTypes.func,
  onDec: PropTypes.func,
  min: PropTypes.number,
  max: PropTypes.number,
  pane: PropTypes.oneOf(['primary', 'compare']),
  marker: PropTypes.node,
  adjusted: PropTypes.bool,
  onAction: PropTypes.func,
  extra: PropTypes.node,
  resolutionBoost: PropTypes.oneOf(['available', 'pending', 'done', 'maxed']),
  onBoostResolution: PropTypes.func,
  onReset: PropTypes.func,
};

export default React.memo(CompareZoomOverlay);
