// File: src/utils/__tests__/compareOverlay.test.js
/**
 * Overlay view settings (utils/compareOverlay.js): opacity bounds and keyboard steps, the nudge
 * keys of the selected layer, and whether a calibration exists.
 */

import { describe, it, expect } from 'vitest';
import {
  COMPARE_OVERLAY_OPACITY,
  INITIAL_COMPARE_OVERLAY_STATE,
  hasCompareCalibration,
  clampOverlayOpacity,
  compareOverlayReducer,
  resolveOverlayNudgeKeyAction,
  resolveOverlayOpacityKeyAction,
} from '../compareOverlay.js';

/** @param {Array<Object>} actions */
function run(actions, state = INITIAL_COMPARE_OVERLAY_STATE) {
  return actions.reduce(compareOverlayReducer, state);
}

describe('overlay opacity', () => {
  it('defaults to 50 %; which page lies on top is not a setting', () => {
    expect(INITIAL_COMPARE_OVERLAY_STATE).toEqual({ opacity: 50, calibrated: false });
    expect(COMPARE_OVERLAY_OPACITY).toMatchObject({ min: 0, max: 100, step: 1, largeStep: 10 });
  });

  it('clamps to whole percents in 0–100', () => {
    expect(clampOverlayOpacity(-5)).toBe(0);
    expect(clampOverlayOpacity(0)).toBe(0);
    expect(clampOverlayOpacity(100)).toBe(100);
    expect(clampOverlayOpacity(140)).toBe(100);
    expect(clampOverlayOpacity(33.6)).toBe(34);
    expect(clampOverlayOpacity('x')).toBe(50);
    expect(clampOverlayOpacity(Number.NaN)).toBe(50);
    expect(run([{ type: 'setOpacity', value: 250 }]).opacity).toBe(100);
    expect(run([{ type: 'setOpacity', value: -1 }]).opacity).toBe(0);
  });

  it('steps stop at the bounds and an unchanged value keeps the state object', () => {
    const top = run([{ type: 'setOpacity', value: 95 }]);
    expect(run([{ type: 'stepOpacity', delta: 10 }], top).opacity).toBe(100);
    const full = run([{ type: 'setOpacity', value: 100 }]);
    expect(run([{ type: 'stepOpacity', delta: 1 }], full)).toBe(full);
    const empty = run([{ type: 'setOpacity', value: 0 }]);
    expect(run([{ type: 'stepOpacity', delta: -10 }], empty)).toBe(empty);
  });

  it('keyboard: Left/Right 1 %, Shift 10 %, Home/End to the bounds; other keys ignored', () => {
    expect(resolveOverlayOpacityKeyAction({ key: 'ArrowRight' })).toEqual({ type: 'stepOpacity', delta: 1 });
    expect(resolveOverlayOpacityKeyAction({ key: 'ArrowLeft' })).toEqual({ type: 'stepOpacity', delta: -1 });
    expect(resolveOverlayOpacityKeyAction({ key: 'ArrowRight', shiftKey: true })).toEqual({ type: 'stepOpacity', delta: 10 });
    expect(resolveOverlayOpacityKeyAction({ key: 'ArrowLeft', shiftKey: true })).toEqual({ type: 'stepOpacity', delta: -10 });
    expect(resolveOverlayOpacityKeyAction({ key: 'ArrowUp' })).toEqual({ type: 'stepOpacity', delta: 1 });
    expect(resolveOverlayOpacityKeyAction({ key: 'ArrowDown' })).toEqual({ type: 'stepOpacity', delta: -1 });
    expect(resolveOverlayOpacityKeyAction({ key: 'Home' })).toEqual({ type: 'setOpacity', value: 0 });
    expect(resolveOverlayOpacityKeyAction({ key: 'End' })).toEqual({ type: 'setOpacity', value: 100 });
    expect(resolveOverlayOpacityKeyAction({ key: 'a' })).toBe(null);
    expect(resolveOverlayOpacityKeyAction({ key: 'ArrowRight', ctrlKey: true })).toBe(null);
    expect(resolveOverlayOpacityKeyAction(null)).toBe(null);
    const state = run([
      resolveOverlayOpacityKeyAction({ key: 'ArrowRight' }),
      resolveOverlayOpacityKeyAction({ key: 'ArrowRight', shiftKey: true }),
    ]);
    expect(state.opacity).toBe(61);
  });
});

describe('overlay reset and nudge', () => {
  it('reset returns to the defaults; an action the reducer does not know changes nothing', () => {
    expect(run([{ type: 'setOpacity', value: 20 }, { type: 'markCalibrated' }, { type: 'reset' }])).toBe(INITIAL_COMPARE_OVERLAY_STATE);
    // Page B always lies above page A: the order can no longer be swapped.
    const state = run([{ type: 'setOpacity', value: 20 }]);
    expect(compareOverlayReducer(state, { type: 'swap' })).toBe(state);
  });

  it('the arrow keys move only the layer they are given (1 px, Shift 10 px)', () => {
    expect(resolveOverlayNudgeKeyAction({ key: 'ArrowLeft' }, 'compare'))
      .toEqual({ type: 'nudge', target: 'compare', field: 'dx', delta: -1 });
    expect(resolveOverlayNudgeKeyAction({ key: 'ArrowDown', shiftKey: true }, 'primary'))
      .toEqual({ type: 'nudge', target: 'primary', field: 'dy', delta: 10 });
    expect(resolveOverlayNudgeKeyAction({ key: 'Enter' }, 'compare')).toBe(null);
  });
});

describe('calibration presence', () => {
  it('is set when the overlay view calibrates and cleared when compare mode ends', () => {
    expect(hasCompareCalibration(INITIAL_COMPARE_OVERLAY_STATE)).toBe(false);
    const marked = run([{ type: 'setOpacity', value: 30 }, { type: 'markCalibrated' }]);
    expect(marked).toEqual({ opacity: 30, calibrated: true });
    expect(hasCompareCalibration(marked)).toBe(true);
    expect(compareOverlayReducer(marked, { type: 'markCalibrated' })).toBe(marked);
    const cleared = compareOverlayReducer(marked, { type: 'clearCalibrated' });
    expect(cleared).toEqual({ opacity: 30, calibrated: false });
    expect(compareOverlayReducer(cleared, { type: 'clearCalibrated' })).toBe(cleared);
    expect(hasCompareCalibration(null)).toBe(false);
  });
});
