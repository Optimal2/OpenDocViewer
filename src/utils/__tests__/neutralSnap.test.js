// File: src/utils/__tests__/neutralSnap.test.js
/**
 * The pull of a slider's neutral value (utils/neutralSnap.js): measured in pixels, so its reach
 * in the slider's unit follows the slider's width, and absent where the neutral value is an
 * end of the range or the width is not known.
 */

import { describe, it, expect } from 'vitest';
import {
  NEUTRAL_SNAP_PX,
  SLIDER_THUMB_PX,
  hasInnerNeutral,
  neutralFraction,
  snapToNeutral,
} from '../neutralSnap.js';

describe('neutralSnap', () => {
  it('a neutral value inside the range is marked, one at an end or missing is not', () => {
    expect(hasInnerNeutral(0, 200, 100)).toBe(true);
    expect(hasInnerNeutral(0, 100, 0)).toBe(false);
    expect(hasInnerNeutral(0, 100, 100)).toBe(false);
    expect(hasInnerNeutral(0, 100, undefined)).toBe(false);
    expect(hasInnerNeutral(0, 100, Number.NaN)).toBe(false);
    expect(neutralFraction(0, 200, 100)).toBe(0.5);
    expect(neutralFraction(-50, 150, 0)).toBe(0.25);
    expect(neutralFraction(0, 100, 0)).toBe(0);
  });

  it('the pull reaches a couple of pixels of the thumb\'s travel, whatever the slider\'s width', () => {
    expect(NEUTRAL_SNAP_PX).toBe(2);
    // 200 units over 100 px of travel: two units a pixel, so the pull reaches four units.
    const wide = { min: 0, max: 200, neutral: 100, widthPx: 100 + SLIDER_THUMB_PX };
    expect(snapToNeutral(104, wide)).toBe(100);
    expect(snapToNeutral(96, wide)).toBe(100);
    expect(snapToNeutral(105, wide)).toBe(105);
    expect(snapToNeutral(95, wide)).toBe(95);
    expect(snapToNeutral(100, wide)).toBe(100);
    // Half the travel: four units a pixel, so the same two pixels reach eight units.
    const narrow = { ...wide, widthPx: 50 + SLIDER_THUMB_PX };
    expect(snapToNeutral(108, narrow)).toBe(100);
    expect(snapToNeutral(109, narrow)).toBe(109);
    // Four times the travel: half a unit a pixel, so only the neighbour is pulled.
    const long = { ...wide, widthPx: 400 + SLIDER_THUMB_PX };
    expect(snapToNeutral(101, long)).toBe(100);
    expect(snapToNeutral(102, long)).toBe(102);
  });

  it('there is no pull without a neutral value inside the range or without a measured width', () => {
    expect(snapToNeutral(2, { min: 0, max: 100, neutral: 0, widthPx: 116 })).toBe(2);
    expect(snapToNeutral(101, { min: 0, max: 200, neutral: undefined, widthPx: 116 })).toBe(101);
    expect(snapToNeutral(101, { min: 0, max: 200, neutral: 100, widthPx: 0 })).toBe(101);
    expect(snapToNeutral(101, { min: 0, max: 200, neutral: 100, widthPx: SLIDER_THUMB_PX })).toBe(101);
    expect(snapToNeutral(101, { min: 0, max: 200, neutral: 100, widthPx: 116, snapPx: 0 })).toBe(101);
  });
});
