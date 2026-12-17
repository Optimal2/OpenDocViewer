// File: src/utils/__tests__/compareTransform.test.js
/**
 * Free per-page transform for the compare view (utils/compareTransform.js,
 * docs-src/compare-transform.md): reducer set/reset/preset interplay, locale-aware numeric parsing,
 * keyboard mapping, the quarter-turn/residual rotation split and the CSS the renderer applies.
 */

import { describe, it, expect } from 'vitest';
import {
  COMPARE_TRANSFORM_LIMITS,
  IDENTITY_COMPARE_TRANSFORM,
  INITIAL_COMPARE_TRANSFORM_STATE,
  buildCompareTransformCss,
  compareTransformReducer,
  formatTransformNumber,
  isIdentityCompareTransform,
  normalizeCompareTransform,
  normalizeTransformRotation,
  parseLocaleNumber,
  resolveTransformKeyAction,
  selectCompareTransform,
  selectPageEditTransform,
  selectPaneRotation,
  selectPaneScale,
  selectViewTransform,
  splitTransformRotation,
} from '../compareTransform.js';

/** @param {Array<Object>} actions */
function run(actions, state = INITIAL_COMPARE_TRANSFORM_STATE) {
  return actions.reduce(compareTransformReducer, state);
}

describe('compare transform shape', () => {
  it('starts at identity for both pages and round-trips through JSON unchanged', () => {
    expect(INITIAL_COMPARE_TRANSFORM_STATE).toEqual({
      primary: { scale: 1, dx: 0, dy: 0, rotation: 0 },
      compare: { scale: 1, dx: 0, dy: 0, rotation: 0 },
    });
    const state = run([
      { type: 'set', target: 'compare', transform: { scale: 1.2345, dx: 12.5, dy: -3, rotation: 359.96 } },
    ]);
    const roundTripped = JSON.parse(JSON.stringify(state));
    expect(roundTripped).toEqual(state);
    expect(Object.keys(roundTripped.compare).sort()).toEqual(['dx', 'dy', 'rotation', 'scale']);
    expect(normalizeCompareTransform(roundTripped.compare)).toEqual(roundTripped.compare);
  });

  it('normalizes resolution and range: 0.1 % scale, 0.1 degree rotation, clamped scale', () => {
    expect(normalizeCompareTransform({ scale: 1.23456, dx: 1.234, dy: -0.0001, rotation: 12.345 }))
      .toEqual({ scale: 1.235, dx: 1.23, dy: 0, rotation: 12.3 });
    expect(normalizeCompareTransform({ scale: 0.01 }).scale).toBe(COMPARE_TRANSFORM_LIMITS.minScale);
    expect(normalizeCompareTransform({ scale: 99 }).scale).toBe(COMPARE_TRANSFORM_LIMITS.maxScale);
    expect(normalizeCompareTransform({ dx: 1e9 }).dx).toBe(COMPARE_TRANSFORM_LIMITS.maxOffsetPx);
    expect(normalizeCompareTransform({ scale: 'x', dx: NaN, rotation: Infinity })).toEqual(IDENTITY_COMPARE_TRANSFORM);
    expect(normalizeCompareTransform(null)).toEqual(IDENTITY_COMPARE_TRANSFORM);
  });

  it('keeps rotation in [0, 360) without negative zero', () => {
    expect(normalizeTransformRotation(-0.1)).toBe(359.9);
    expect(normalizeTransformRotation(360)).toBe(0);
    expect(normalizeTransformRotation(359.96)).toBe(0);
    expect(normalizeTransformRotation(-90)).toBe(270);
    expect(Object.is(normalizeTransformRotation(-0), 0)).toBe(true);
    expect(normalizeTransformRotation(725.25)).toBe(5.3);
  });

  it('selects one page and falls back to identity for unknown targets or state', () => {
    const state = run([{ type: 'set', target: 'primary', transform: { dx: 4 } }]);
    expect(selectCompareTransform(state, 'primary').dx).toBe(4);
    expect(selectCompareTransform(state, 'compare')).toEqual(IDENTITY_COMPARE_TRANSFORM);
    expect(selectCompareTransform(null, 'primary')).toEqual(IDENTITY_COMPARE_TRANSFORM);
    expect(selectCompareTransform(state, 'unknown')).toEqual(state.primary);
  });
});

describe('compareTransformReducer', () => {
  it('set merges a partial transform into one page only', () => {
    const state = run([
      { type: 'set', target: 'compare', transform: { scale: 1.5 } },
      { type: 'set', target: 'compare', transform: { dx: 10 } },
    ]);
    expect(state.compare).toEqual({ scale: 1.5, dx: 10, dy: 0, rotation: 0 });
    expect(state.primary).toEqual(IDENTITY_COMPARE_TRANSFORM);
  });

  it('nudge adds a delta to one field and clamps', () => {
    const state = run([
      { type: 'nudge', target: 'primary', field: 'dx', delta: 1 },
      { type: 'nudge', target: 'primary', field: 'dx', delta: 10 },
      { type: 'nudge', target: 'primary', field: 'dy', delta: -1 },
      { type: 'nudge', target: 'primary', field: 'rotation', delta: -0.1 },
      { type: 'nudge', target: 'primary', field: 'scale', delta: 0.001 },
      { type: 'nudge', target: 'primary', field: 'bogus', delta: 5 },
    ]);
    expect(state.primary).toEqual({ scale: 1.001, dx: 11, dy: -1, rotation: 359.9 });
    expect(run([{ type: 'nudge', target: 'primary', field: 'scale', delta: -5 }]).primary.scale)
      .toBe(COMPARE_TRANSFORM_LIMITS.minScale);
  });

  it('the zoom-step preset adds ±0.1 and keeps a calibrated fraction', () => {
    const fine = run([{ type: 'set', target: 'compare', transform: { scale: 1.005 } }]);
    expect(run([{ type: 'zoomStep', target: 'compare', sign: 1 }], fine).compare.scale).toBe(1.105);
    expect(run([{ type: 'zoomStep', target: 'compare', sign: -1 }], fine).compare.scale).toBe(0.905);
    // +0.1 then −0.1 returns to the calibrated value instead of a snapped one.
    expect(run([
      { type: 'zoomStep', target: 'compare', sign: 1 },
      { type: 'zoomStep', target: 'compare', sign: -1 },
    ], fine).compare.scale).toBe(1.005);
    expect(run([{ type: 'zoomStep', target: 'compare', sign: -1 }]).compare.scale).toBe(0.9);
    const low = run([{ type: 'set', target: 'compare', transform: { scale: 0.15 } }]);
    expect(run([{ type: 'zoomStep', target: 'compare', sign: -1 }], low).compare.scale).toBe(COMPARE_TRANSFORM_LIMITS.minScale);
    const high = run([{ type: 'set', target: 'compare', transform: { scale: 7.95 } }]);
    expect(run([{ type: 'zoomStep', target: 'compare', sign: 1 }], high).compare.scale).toBe(COMPARE_TRANSFORM_LIMITS.maxScale);
  });

  it('restore replaces both pages with a saved, normalized state (overlay "reset to compare")', () => {
    const saved = run([
      { type: 'set', target: 'primary', transform: { scale: 1.2, dx: 4 } },
      { type: 'set', target: 'compare', transform: { rotation: 0.5 } },
    ]);
    const changed = run([
      { type: 'nudge', target: 'compare', field: 'dx', delta: 30 },
      { type: 'nudge', target: 'primary', field: 'scale', delta: 0.5 },
    ], saved);
    expect(run([{ type: 'restore', state: saved }], changed)).toEqual(saved);
    expect(run([{ type: 'restore', state: { primary: { scale: 99 }, compare: null } }], changed)).toEqual({
      primary: { scale: COMPARE_TRANSFORM_LIMITS.maxScale, dx: 0, dy: 0, rotation: 0 },
      compare: IDENTITY_COMPARE_TRANSFORM,
    });
    expect(run([{ type: 'restore' }], changed)).toBe(changed);
  });

  it('the 90 degree presets add quarter turns and keep the fine residual', () => {
    const fine = run([{ type: 'set', target: 'primary', transform: { rotation: 0.3 } }]);
    expect(run([{ type: 'rotate', target: 'primary', delta: 90 }], fine).primary.rotation).toBe(90.3);
    expect(run([{ type: 'rotate', target: 'primary', delta: -90 }], fine).primary.rotation).toBe(270.3);
    expect(run([{ type: 'rotate', target: 'primary', delta: -90 }]).primary.rotation).toBe(270);
  });

  it('reset restores identity for one page; resetScale only touches scale; resetAll clears both', () => {
    const state = run([
      { type: 'set', target: 'primary', transform: { scale: 2, dx: 5, dy: 6, rotation: 91.5 } },
      { type: 'set', target: 'compare', transform: { scale: 0.5, dx: -5 } },
    ]);
    expect(run([{ type: 'reset', target: 'primary' }], state)).toEqual({
      primary: IDENTITY_COMPARE_TRANSFORM,
      compare: state.compare,
    });
    expect(run([{ type: 'resetScale' }], state)).toEqual({
      primary: { ...state.primary, scale: 1 },
      compare: { ...state.compare, scale: 1 },
    });
    expect(run([{ type: 'resetAll' }], state)).toEqual(INITIAL_COMPARE_TRANSFORM_STATE);
  });

  it('rotate +90 on a 4.6 degree fine tuning gives 94.6 (canvas 90 + CSS 4.6); −90 gives 274.6', () => {
    const fine = run([{ type: 'set', target: 'compare', transform: { rotation: 4.6 } }]);
    const turned = run([{ type: 'rotate', target: 'compare', delta: 90 }], fine);
    expect(turned.compare.rotation).toBe(94.6);
    expect(splitTransformRotation(turned.compare.rotation)).toEqual({ quarterTurn: 90, residual: 4.6 });
    expect(run([{ type: 'rotate', target: 'compare', delta: -90 }], fine).compare.rotation).toBe(274.6);
    expect(turned.primary).toBe(fine.primary);
  });

  it('reset clears zoom, position and the whole angle including the quarter turn (unlike resetAlignment)', () => {
    const state = run([
      { type: 'set', target: 'compare', transform: { scale: 1.5, dx: 12, dy: -3, rotation: 4.6 } },
      { type: 'rotate', target: 'compare', delta: 90 },
    ]);
    expect(state.compare.rotation).toBe(94.6);
    const reset = run([{ type: 'reset', target: 'compare' }], state);
    expect(reset.compare).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0 });
    expect(isIdentityCompareTransform(reset.compare)).toBe(true);
    expect(run([{ type: 'resetAlignment' }], state).compare.rotation).toBe(90);
  });

  it('resetAlignment keeps only the nearest quarter turn (used when compare mode toggles)', () => {
    const state = run([
      { type: 'set', target: 'primary', transform: { scale: 2, dx: 5, dy: 6, rotation: 91.5 } },
      { type: 'set', target: 'compare', transform: { rotation: 314.9 } },
    ]);
    expect(run([{ type: 'resetAlignment' }], state)).toEqual({
      primary: { scale: 1, dx: 0, dy: 0, rotation: 90 },
      compare: { scale: 1, dx: 0, dy: 0, rotation: 270 },
    });
  });

  it('returns the same state object for no-op or unknown actions', () => {
    const state = INITIAL_COMPARE_TRANSFORM_STATE;
    expect(compareTransformReducer(state, { type: 'unknown' })).toBe(state);
    expect(compareTransformReducer(state, { type: 'set', target: 'primary', transform: {} })).toBe(state);
    expect(compareTransformReducer(state, null)).toBe(state);
  });

  it('accepts an updater function for set', () => {
    const state = run([
      { type: 'set', target: 'compare', transform: (current) => ({ dx: current.dx + 3 }) },
      { type: 'set', target: 'compare', transform: (current) => ({ dx: current.dx + 3 }) },
    ]);
    expect(state.compare.dx).toBe(6);
  });
});

describe('rotation split and CSS', () => {
  it('splits a free angle into the canvas quarter turn and a CSS residual in [-45, 45)', () => {
    expect(splitTransformRotation(0)).toEqual({ quarterTurn: 0, residual: 0 });
    expect(splitTransformRotation(0.1)).toEqual({ quarterTurn: 0, residual: 0.1 });
    expect(splitTransformRotation(359.9)).toEqual({ quarterTurn: 0, residual: -0.1 });
    expect(splitTransformRotation(90)).toEqual({ quarterTurn: 90, residual: 0 });
    expect(splitTransformRotation(134.9)).toEqual({ quarterTurn: 90, residual: 44.9 });
    expect(splitTransformRotation(135)).toEqual({ quarterTurn: 180, residual: -45 });
    expect(splitTransformRotation(270.5)).toEqual({ quarterTurn: 270, residual: 0.5 });
  });

  it('builds scale → translate → rotate with dx/dy in CSS px at scale 1', () => {
    expect(buildCompareTransformCss(IDENTITY_COMPARE_TRANSFORM)).toBe('');
    expect(buildCompareTransformCss({ scale: 1.5, dx: 10, dy: -2.5, rotation: 90.3 }))
      .toBe('scale(1.5) translate(10px, -2.5px) rotate(0.3deg)');
    // A pure quarter turn is drawn by the canvas, so the CSS stays empty.
    expect(buildCompareTransformCss({ scale: 1, dx: 0, dy: 0, rotation: 180 })).toBe('');
    expect(isIdentityCompareTransform({ scale: 1, dx: 0, dy: 0, rotation: 0 })).toBe(true);
    expect(isIdentityCompareTransform({ scale: 1, dx: 0, dy: 0, rotation: 90 })).toBe(false);
  });
});

describe('parseLocaleNumber', () => {
  it.each([
    ['12,5', 12.5],
    ['12.5', 12.5],
    [' -3,25 ', -3.25],
    ['−3,5', -3.5],
    ['+7', 7],
    ['0,1', 0.1],
    [',5', 0.5],
    ['1 234,5', 1234.5],
    ['1 234,5', 1234.5],
    ['1.234,5', 1234.5],
    ['1,234.5', 1234.5],
    ['125,0 %', 125],
    ['12,3°', 12.3],
    ['4 px', 4],
  ])('parses %j as %d', (text, expected) => {
    expect(parseLocaleNumber(text)).toBe(expected);
  });

  it.each(['', '   ', 'abc', '1,2,3x', '--1', '1-2', '.', ',', null, undefined])('rejects %j', (text) => {
    expect(Number.isNaN(parseLocaleNumber(text))).toBe(true);
  });

  it('passes finite numbers through', () => {
    expect(parseLocaleNumber(2.5)).toBe(2.5);
    expect(Number.isNaN(parseLocaleNumber(Infinity))).toBe(true);
  });
});

describe('formatTransformNumber', () => {
  it('uses the UI language decimal separator and a fixed number of decimals', () => {
    expect(formatTransformNumber(12.5, 1, 'sv')).toBe('12,5');
    expect(formatTransformNumber(12.5, 1, 'en')).toBe('12.5');
    expect(formatTransformNumber(-3, 2, 'sv')).toBe('−3,00');
    expect(formatTransformNumber(1234.5, 1, 'sv')).toBe('1234,5');
    expect(formatTransformNumber(-0, 1, 'en')).toBe('0.0');
  });

  it('round-trips through parseLocaleNumber in both languages', () => {
    for (const lang of ['sv', 'en']) {
      for (const value of [0, 0.1, -12.3, 359.9, 1234.5]) {
        expect(parseLocaleNumber(formatTransformNumber(value, 1, lang))).toBe(value);
      }
    }
  });
});

describe('the two views of a page', () => {
  const standard = (action) => ({ ...action, view: 'standard' });

  it('leaves the pane zoom out of the object while it is 1', () => {
    expect(normalizeCompareTransform({ scale: 2, paneScale: 1 })).toEqual({ scale: 2, dx: 0, dy: 0, rotation: 0 });
    expect(Object.keys(normalizeCompareTransform({ paneScale: 1 }))).toEqual(['scale', 'dx', 'dy', 'rotation']);
    expect(normalizeCompareTransform({ paneScale: 1.25 })).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.25 });
    // The pane zoom has the range and the resolution of the scale.
    expect(normalizeCompareTransform({ paneScale: 99 }).paneScale).toBe(COMPARE_TRANSFORM_LIMITS.maxScale);
    expect(normalizeCompareTransform({ paneScale: 0 }).paneScale).toBe(COMPARE_TRANSFORM_LIMITS.minScale);
    expect(normalizeCompareTransform({ paneScale: 1.23456 }).paneScale).toBe(1.235);
    expect(normalizeCompareTransform({ paneScale: 'x' })).toEqual(IDENTITY_COMPARE_TRANSFORM);
    expect(selectPaneScale(null)).toBe(1);
    expect(selectPaneScale({ paneScale: 1.5 })).toBe(1.5);
  });

  it('leaves the pane rotation out of the object while it is 0', () => {
    expect(normalizeCompareTransform({ rotation: 90, paneRotation: 0 })).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 90 });
    expect(Object.keys(normalizeCompareTransform({ paneRotation: 360 }))).toEqual(['scale', 'dx', 'dy', 'rotation']);
    expect(normalizeCompareTransform({ paneRotation: 90 })).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneRotation: 90 });
    // The pane rotation has the range and the resolution of the rotation.
    expect(normalizeCompareTransform({ paneRotation: -90 }).paneRotation).toBe(270);
    expect(normalizeCompareTransform({ paneRotation: 450.04 }).paneRotation).toBe(90);
    expect(normalizeCompareTransform({ paneRotation: 12.34 }).paneRotation).toBe(12.3);
    expect(normalizeCompareTransform({ paneRotation: 'x' })).toEqual(IDENTITY_COMPARE_TRANSFORM);
    expect(selectPaneRotation(null)).toBe(0);
    expect(selectPaneRotation({ paneRotation: 180 })).toBe(180);
    // Both pane fields together, in a fixed order.
    expect(normalizeCompareTransform({ paneRotation: 90, paneScale: 1.5 }))
      .toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.5, paneRotation: 90 });
  });

  it('only the pane rotation is an edit of the page: the pane zoom and the alignment are not', () => {
    // What the thumbnails and the print read of a page (selectPageEditTransform).
    expect(selectPageEditTransform(null)).toEqual(IDENTITY_COMPARE_TRANSFORM);
    // A page that is only zoomed in a pane of compare mode is not an edited page.
    expect(selectPageEditTransform({ paneScale: 1.5 })).toEqual(IDENTITY_COMPARE_TRANSFORM);
    expect(isIdentityCompareTransform(selectPageEditTransform({ paneScale: 1.5 }))).toBe(true);
    // Nor is one that is only aligned in the overlay or curtain view.
    expect(selectPageEditTransform({ scale: 1.4, dx: 30, dy: -8, rotation: 12 })).toEqual(IDENTITY_COMPARE_TRANSFORM);
    // Turned in a pane it is, by the turn and nothing else.
    expect(selectPageEditTransform({ scale: 1.4, dx: 30, rotation: 12, paneScale: 1.5, paneRotation: 90.4 }))
      .toEqual({ scale: 1, dx: 0, dy: 0, rotation: 90.4 });
  });

  it('a pane zoom or a pane rotation alone makes the page other than the identity', () => {
    expect(isIdentityCompareTransform({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1 })).toBe(true);
    expect(isIdentityCompareTransform({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.1 })).toBe(false);
    expect(isIdentityCompareTransform({ scale: 1, dx: 0, dy: 0, rotation: 0, paneRotation: 0 })).toBe(true);
    expect(isIdentityCompareTransform({ scale: 1, dx: 0, dy: 0, rotation: 0, paneRotation: 90 })).toBe(false);
  });

  it('the ordinary viewer is shown the pane zoom and the pane rotation, never the alignment', () => {
    const page = { scale: 1.4, dx: 30, dy: -8, rotation: 91.5, paneScale: 0.7, paneRotation: 270 };
    expect(selectViewTransform(page, 'standard')).toEqual({ scale: 0.7, dx: 0, dy: 0, rotation: 270 });
    expect(selectViewTransform(page, 'advanced')).toEqual({ scale: 1.4, dx: 30, dy: -8, rotation: 91.5 });
    expect(selectViewTransform(page)).toEqual({ scale: 1.4, dx: 30, dy: -8, rotation: 91.5 });
    expect(selectViewTransform(null, 'standard')).toEqual(IDENTITY_COMPARE_TRANSFORM);
    // A page turned only in the overlay and curtain views is upright in the ordinary viewer.
    expect(selectViewTransform({ rotation: 91.5 }, 'standard')).toEqual(IDENTITY_COMPARE_TRANSFORM);
    // The overlay and curtain views draw the alignment: neither pane field is in their CSS.
    expect(buildCompareTransformCss(page)).toBe('scale(1.4) translate(30px, -8px) rotate(1.5deg)');
    expect(buildCompareTransformCss({ paneScale: 2 })).toBe('');
    expect(buildCompareTransformCss({ paneRotation: 91.5 })).toBe('');
  });

  it('an action of the ordinary viewer changes the pane zoom and leaves the alignment alone', () => {
    const aligned = run([{ type: 'set', target: 'compare', transform: { scale: 1.4, dx: 30, dy: -8 } }]);
    const state = run([
      standard({ type: 'zoomStep', target: 'compare', sign: 1 }),
      standard({ type: 'nudge', target: 'compare', field: 'scale', delta: 0.05 }),
    ], aligned);
    expect(state.compare).toEqual({ scale: 1.4, dx: 30, dy: -8, rotation: 0, paneScale: 1.15 });
    expect(state.primary).toBe(aligned.primary);
    expect(run([standard({ type: 'set', target: 'compare', transform: { scale: 3 } })], state).compare.paneScale).toBe(3);
    // The function form is handed what the view shows.
    const seen = [];
    run([standard({ type: 'set', target: 'compare', transform: (shown) => { seen.push(shown); return null; } })], state);
    expect(seen).toEqual([{ scale: 1.15, dx: 0, dy: 0, rotation: 0 }]);
  });

  it('an offset set from the ordinary viewer is dropped: there is none to show', () => {
    const state = run([
      standard({ type: 'set', target: 'primary', transform: { dx: 12, dy: 5, rotation: 3 } }),
      standard({ type: 'nudge', target: 'primary', field: 'dx', delta: 4 }),
      standard({ type: 'nudge', target: 'primary', field: 'dy', delta: -4 }),
    ]);
    expect(state.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneRotation: 3 });
    // And an offset that is there stays what it was.
    const aligned = run([{ type: 'set', target: 'primary', transform: { dx: 7 } }]);
    expect(run([standard({ type: 'nudge', target: 'primary', field: 'dx', delta: 4 })], aligned)).toBe(aligned);
  });

  it('each kind of view has a rotation of its own: neither follows the other', () => {
    // Turned in the ordinary viewer: the overlay and curtain views still show the page upright.
    const turnedInPane = run([standard({ type: 'rotate', target: 'primary', delta: 90 })]);
    expect(turnedInPane.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneRotation: 90 });
    expect(selectViewTransform(turnedInPane.primary, 'standard').rotation).toBe(90);
    expect(selectViewTransform(turnedInPane.primary, 'advanced').rotation).toBe(0);
    // Turned in the overlay and curtain views: the ordinary viewer keeps what it had.
    const turnedInBoth = run([
      { type: 'nudge', target: 'primary', field: 'rotation', delta: 0.5 },
      { type: 'rotate', target: 'primary', delta: -90 },
    ], turnedInPane);
    expect(turnedInBoth.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 270.5, paneRotation: 90 });
    expect(selectViewTransform(turnedInBoth.primary, 'standard').rotation).toBe(90);
    expect(selectViewTransform(turnedInBoth.primary, 'advanced').rotation).toBe(270.5);
    // The other page is untouched by either.
    expect(turnedInBoth.compare).toBe(INITIAL_COMPARE_TRANSFORM_STATE.compare);
    // Every way of changing the rotation stays in its own view: set, nudge and the 90 degree preset.
    const fine = run([
      standard({ type: 'set', target: 'compare', transform: { rotation: 4.6 } }),
      standard({ type: 'nudge', target: 'compare', field: 'rotation', delta: 0.1 }),
      standard({ type: 'rotate', target: 'compare', delta: 90 }),
    ]);
    expect(fine.compare).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneRotation: 94.7 });
    expect(run([{ type: 'set', target: 'compare', transform: { rotation: 180 } }], fine).compare)
      .toEqual({ scale: 1, dx: 0, dy: 0, rotation: 180, paneRotation: 94.7 });
    // A full turn back in the ordinary viewer leaves the plain four fields again.
    expect(run([standard({ type: 'rotate', target: 'primary', delta: -90 })], turnedInPane).primary)
      .toEqual(IDENTITY_COMPARE_TRANSFORM);
  });

  it('an action of the overlay and curtain views leaves the pane zoom alone', () => {
    const zoomed = run([standard({ type: 'set', target: 'primary', transform: { scale: 1.3 } })]);
    const state = run([
      { type: 'zoomStep', target: 'primary', sign: 1 },
      { type: 'set', target: 'primary', transform: { dx: 9 } },
    ], zoomed);
    expect(state.primary).toEqual({ scale: 1.1, dx: 9, dy: 0, rotation: 0, paneScale: 1.3 });
    expect(run([{ type: 'set', target: 'primary', transform: { scale: 2 }, view: 'advanced' }], state).primary.paneScale).toBe(1.3);
  });

  it('a reset clears what its own view shows and keeps the rest', () => {
    const both = run([
      { type: 'set', target: 'primary', transform: { scale: 1.4, dx: 30, dy: -8, rotation: 12 } },
      { type: 'set', target: 'compare', transform: { scale: 0.9, dx: -3 } },
      standard({ type: 'set', target: 'primary', transform: { scale: 1.3, rotation: 90 } }),
      standard({ type: 'set', target: 'compare', transform: { scale: 0.6 } }),
    ]);
    // The ordinary viewer's reset: its zoom and its rotation, never the alignment's rotation.
    expect(run([standard({ type: 'reset', target: 'primary' })], both).primary)
      .toEqual({ scale: 1.4, dx: 30, dy: -8, rotation: 12 });
    // The overlay and curtain views' reset: the alignment with its rotation, never the pane's.
    expect(run([{ type: 'reset', target: 'primary' }], both).primary)
      .toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.3, paneRotation: 90 });
    // The fit and actual-size presets clear the pane zoom of both pages, and nothing else.
    const fitted = run([standard({ type: 'resetScale' })], both);
    expect(fitted.primary).toEqual({ scale: 1.4, dx: 30, dy: -8, rotation: 12, paneRotation: 90 });
    expect(fitted.compare).toEqual({ scale: 0.9, dx: -3, dy: 0, rotation: 0 });
    const unscaled = run([{ type: 'resetScale' }], both);
    expect(unscaled.primary).toEqual({ scale: 1, dx: 30, dy: -8, rotation: 12, paneScale: 1.3, paneRotation: 90 });
    expect(unscaled.compare).toEqual({ scale: 1, dx: -3, dy: 0, rotation: 0, paneScale: 0.6 });
    expect(run([standard({ type: 'resetAll' })], both).primary).toEqual({ scale: 1.4, dx: 30, dy: -8, rotation: 12 });
    expect(run([{ type: 'resetAll' }], both).primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.3, paneRotation: 90 });
    expect(run([{ type: 'resetAll' }], both).compare).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 0.6 });
    // The alignment reset keeps the nearest quarter turn of the view it is sent from.
    const turned = run([
      { type: 'set', target: 'primary', transform: { rotation: 94.6 } },
      standard({ type: 'set', target: 'primary', transform: { rotation: 184.6 } }),
    ], both);
    expect(run([{ type: 'resetAlignment' }], turned).primary)
      .toEqual({ scale: 1, dx: 0, dy: 0, rotation: 90, paneScale: 1.3, paneRotation: 184.6 });
    expect(run([standard({ type: 'resetAlignment' })], turned).primary)
      .toEqual({ scale: 1.4, dx: 30, dy: -8, rotation: 94.6, paneRotation: 180 });
  });

  it('restore replaces whole pages, pane zoom and pane rotation included, whatever the view', () => {
    const saved = {
      primary: { scale: 1.4, dx: 30, dy: -8, rotation: 12, paneScale: 1.3, paneRotation: 90 },
      compare: { scale: 1, dx: 0, dy: 0, rotation: 0 },
    };
    const dirty = run([standard({ type: 'set', target: 'compare', transform: { scale: 2 } })]);
    expect(run([{ type: 'restore', state: saved }], dirty)).toEqual(saved);
    expect(run([standard({ type: 'restore', state: saved })], dirty)).toEqual(saved);
  });

  it('keeps the state object when an action changes nothing in its view', () => {
    const state = run([standard({ type: 'set', target: 'primary', transform: { scale: 1.3 } })]);
    expect(run([standard({ type: 'set', target: 'primary', transform: { scale: 1.3 } })], state)).toBe(state);
    expect(run([{ type: 'reset', target: 'primary' }], state)).toBe(state);
  });
});

describe('resolveTransformKeyAction', () => {
  const key = (k, extra = {}) => ({ key: k, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, ...extra });

  it('maps arrow keys to 1 px pans and Shift+arrow to 10 px', () => {
    expect(resolveTransformKeyAction(key('ArrowLeft'), 'compare')).toEqual({ type: 'nudge', target: 'compare', field: 'dx', delta: -1 });
    expect(resolveTransformKeyAction(key('ArrowRight'), 'compare')).toEqual({ type: 'nudge', target: 'compare', field: 'dx', delta: 1 });
    expect(resolveTransformKeyAction(key('ArrowUp'), 'primary')).toEqual({ type: 'nudge', target: 'primary', field: 'dy', delta: -1 });
    expect(resolveTransformKeyAction(key('ArrowDown', { shiftKey: true }), 'primary')).toEqual({ type: 'nudge', target: 'primary', field: 'dy', delta: 10 });
  });

  it('ignores other keys and Ctrl/Alt/Meta combinations', () => {
    expect(resolveTransformKeyAction(key('a'), 'primary')).toBeNull();
    expect(resolveTransformKeyAction(key('ArrowLeft', { ctrlKey: true }), 'primary')).toBeNull();
    expect(resolveTransformKeyAction(key('ArrowLeft', { altKey: true }), 'primary')).toBeNull();
    expect(resolveTransformKeyAction(key('ArrowLeft', { metaKey: true }), 'primary')).toBeNull();
    expect(resolveTransformKeyAction(null, 'primary')).toBeNull();
  });
});
