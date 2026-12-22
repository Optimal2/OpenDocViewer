// File: src/utils/compareOverlay.js
/**
 * File: src/utils/compareOverlay.js
 *
 * Overlay view of the compare mode: the two compared pages stacked in one coordinate space, the
 * top page drawn semi-transparent. Page B always lies above page A. Each page keeps its own free
 * transform from the viewer context (utils/compareTransform.js); this module only holds the view
 * setting that is not part of the transform: the top page's opacity.
 *
 * The settings are plain, serialisable data kept in the viewer context, so closing and reopening
 * the view keeps them. Design note: docs-src/compare-transform.md (section "Overlay view").
 *
 * @module compareOverlay
 */

import { resolveTransformKeyAction } from './compareTransform.js';

/**
 * @typedef {Object} CompareOverlayState
 * @property {number} opacity Opacity of the top page (page B) in percent, 0–100 (0 = invisible).
 * @property {boolean} calibrated True once the overlay view has been opened in this compare session,
 *   i.e. a calibration exists that the curtain view can show (utils/compareCurtain.js).
 */

/** Opacity range and steps of the overlay slider (percent). */
export const COMPARE_OVERLAY_OPACITY = Object.freeze({
  min: 0,
  max: 100,
  defaultValue: 50,
  step: 1,
  largeStep: 10,
});

/**
 * Width of the overlay view's side panel, with the same rules as the thumbnail pane
 * (utils/thumbnailPaneWidth.js PaneWidthLimits): narrower than `min` it stays at `min` until the
 * drag passes `collapseBelow`, where it snaps away. The default is wider than a row of a layer
 * card strictly needs: a Basic row holds an icon, a name, a slider, a field and two buttons
 * (components/DocumentViewer/CompareLayerPanel.jsx), and the slider gets what is left over,
 * about 80px at the default and about 17px at `min`. `default` lies on the keyboard's step
 * grid from `min` (288 + 4 x 16).
 */
export const COMPARE_SIDE_PANEL_WIDTH = Object.freeze({
  min: 288,
  max: 480,
  default: 352,
  step: 16,
  longStep: 48,
  collapseBelow: 144,
});

/**
 * Ranges of the sliders on a layer's Basic tab (components/DocumentViewer/CompareLayerPanel.jsx).
 * A slider sets its value roughly; the field beside it takes the whole range of the transform
 * (utils/compareTransform.js COMPARE_TRANSFORM_LIMITS) and sets it exactly. Zoom is in percent,
 * rotation in degrees shown signed, so that the slider's middle is 0.
 */
export const COMPARE_LAYER_SLIDERS = Object.freeze({
  zoom: Object.freeze({ min: 50, max: 200, step: 0.1 }),
  rotation: Object.freeze({ min: -180, max: 180, step: 0.1 }),
});

/** @type {CompareOverlayState} */
export const INITIAL_COMPARE_OVERLAY_STATE = Object.freeze({
  opacity: COMPARE_OVERLAY_OPACITY.defaultValue,
  calibrated: false,
});

/**
 * Clamp an opacity to whole percents in [0, 100]; non-numbers fall back to the default.
 *
 * @param {*} value
 * @returns {number}
 */
export function clampOverlayOpacity(value) {
  const numeric = typeof value === 'number' && Number.isFinite(value)
    ? value
    : COMPARE_OVERLAY_OPACITY.defaultValue;
  const { min, max } = COMPARE_OVERLAY_OPACITY;
  return Math.round(Math.max(min, Math.min(max, numeric))) + 0;
}

/**
 * True when a calibration exists in the viewer context: the overlay view has been opened since
 * compare mode started. Enables the curtain view from the compare toolbar.
 *
 * @param {(CompareOverlayState|null|undefined)} state
 * @returns {boolean}
 */
export function hasCompareCalibration(state) {
  return !!state?.calibrated;
}

/**
 * Reducer for the overlay settings. Actions:
 * - `{ type: 'setOpacity', value }` absolute opacity in percent.
 * - `{ type: 'stepOpacity', delta }` relative change in percent.
 * - `{ type: 'markCalibrated' }` the overlay view was opened: a calibration exists.
 * - `{ type: 'clearCalibrated' }` compare mode ended: the calibration no longer applies.
 * - `{ type: 'reset' }` back to the defaults (50 %, not calibrated).
 *
 * @param {CompareOverlayState} state
 * @param {Object} action
 * @returns {CompareOverlayState}
 */
export function compareOverlayReducer(state, action) {
  const current = state || INITIAL_COMPARE_OVERLAY_STATE;
  if (!action || typeof action !== 'object') return current;
  switch (action.type) {
    case 'setOpacity': {
      const opacity = clampOverlayOpacity(action.value);
      return opacity === current.opacity ? current : { ...current, opacity };
    }
    case 'stepOpacity': {
      const delta = typeof action.delta === 'number' && Number.isFinite(action.delta) ? action.delta : 0;
      const opacity = clampOverlayOpacity(current.opacity + delta);
      return opacity === current.opacity ? current : { ...current, opacity };
    }
    case 'markCalibrated':
      return current.calibrated ? current : { ...current, calibrated: true };
    case 'clearCalibrated':
      return current.calibrated ? { ...current, calibrated: false } : current;
    case 'reset':
      return INITIAL_COMPARE_OVERLAY_STATE;
    default:
      return current;
  }
}

/**
 * Map a key press on the opacity slider to a reducer action: Left/Down −1 %, Right/Up +1 %,
 * Shift ×10, Home 0 %, End 100 %. Returns null for any other key (and with Ctrl/Alt/Meta).
 *
 * @param {(KeyboardEvent|Object|null)} event A keydown event or `{ key, shiftKey, ... }`.
 * @returns {(Object|null)}
 */
export function resolveOverlayOpacityKeyAction(event) {
  if (!event || event.ctrlKey || event.altKey || event.metaKey) return null;
  const step = event.shiftKey ? COMPARE_OVERLAY_OPACITY.largeStep : COMPARE_OVERLAY_OPACITY.step;
  switch (event.key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      return { type: 'stepOpacity', delta: -step };
    case 'ArrowRight':
    case 'ArrowUp':
      return { type: 'stepOpacity', delta: step };
    case 'Home':
      return { type: 'setOpacity', value: COMPARE_OVERLAY_OPACITY.min };
    case 'End':
      return { type: 'setOpacity', value: COMPARE_OVERLAY_OPACITY.max };
    default:
      return null;
  }
}

/**
 * The arrow keys move the selected layer only (1 px, Shift 10 px), as on the move control.
 *
 * @param {(KeyboardEvent|Object|null)} event
 * @param {('primary'|'compare')} selected The layer selected in the side panel.
 * @returns {(Object|null)} A compareTransformReducer action, or null.
 */
export function resolveOverlayNudgeKeyAction(event, selected) {
  return resolveTransformKeyAction(event, selected);
}
