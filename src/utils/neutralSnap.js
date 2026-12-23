// File: src/utils/neutralSnap.js
/**
 * File: src/utils/neutralSnap.js
 *
 * The pull of a slider's neutral value: a value dragged to within a few pixels of the neutral
 * one becomes the neutral one, so that "unchanged" is found again without letting go of the
 * slider. The pull is measured in pixels and not in the slider's own unit, since a slider of a
 * hundred pixels holds two units a pixel and a pointer cannot land on a value it cannot reach.
 */

/**
 * How near the neutral value, in pixels of the thumb's travel, a dragged value is pulled to it.
 * @type {number}
 */
export const NEUTRAL_SNAP_PX = 2;

/**
 * The width of a native slider's thumb in Chromium. The thumb's centre travels the slider's
 * width less this, which is what a pixel of the pointer is measured against. In a browser
 * with another thumb the pull's reach is off by the ratio of the two travels, a few percent
 * of two pixels.
 * @type {number}
 */
export const SLIDER_THUMB_PX = 16;

/**
 * True when the neutral value lies inside the range and not at one of its ends. At an end the
 * slider stops there by itself and needs neither a mark nor a pull.
 *
 * @param {number} min
 * @param {number} max
 * @param {(number|undefined)} neutral
 * @returns {boolean}
 */
export function hasInnerNeutral(min, max, neutral) {
  return Number.isFinite(neutral) && Number.isFinite(min) && Number.isFinite(max)
    && Number(neutral) > min && Number(neutral) < max;
}

/**
 * Where the neutral value lies along the thumb's travel, 0 to 1.
 *
 * @param {number} min
 * @param {number} max
 * @param {number} neutral
 * @returns {number}
 */
export function neutralFraction(min, max, neutral) {
  if (!hasInnerNeutral(min, max, neutral)) return 0;
  return (neutral - min) / (max - min);
}

/**
 * The value a drag ends on: the neutral one when the dragged value lies within the pull, the
 * dragged value otherwise. Without a measured width there is no pull, since the distance in
 * pixels is not known then. The neutral value is returned as it is given: it is the caller's
 * to give one that the slider's step can hold (the image sliders step by one).
 *
 * @param {number} value The value the slider reports.
 * @param {Object} range
 * @param {number} range.min
 * @param {number} range.max
 * @param {(number|undefined)} range.neutral
 * @param {number} range.widthPx The slider's width on screen.
 * @param {number=} range.snapPx
 * @param {number=} range.thumbPx
 * @returns {number}
 */
export function snapToNeutral(value, { min, max, neutral, widthPx, snapPx = NEUTRAL_SNAP_PX, thumbPx = SLIDER_THUMB_PX }) {
  const dragged = Number(value);
  if (!Number.isFinite(dragged) || !hasInnerNeutral(min, max, neutral)) return dragged;
  const travel = Number(widthPx) - thumbPx;
  if (!(travel > 0) || !(snapPx > 0)) return dragged;
  const reach = (snapPx * (max - min)) / travel;
  return Math.abs(dragged - Number(neutral)) <= reach ? Number(neutral) : dragged;
}
