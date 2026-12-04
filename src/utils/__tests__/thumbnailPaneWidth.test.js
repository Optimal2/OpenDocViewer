// File: src/utils/__tests__/thumbnailPaneWidth.test.js
import { describe, expect, it } from 'vitest';
import {
  THUMBNAIL_PANE_WIDTH,
  clampPaneWidth,
  isPaneCollapseHint,
  resolveDraggedPaneWidth,
  resolvePaneKeyWidth,
} from '../thumbnailPaneWidth.js';

const { min, max, step, longStep, collapseBelow } = THUMBNAIL_PANE_WIDTH;

describe('clampPaneWidth', () => {
  it('keeps a shown width between the narrowest and the widest, in whole pixels', () => {
    expect(clampPaneWidth(10)).toBe(min);
    expect(clampPaneWidth(9999)).toBe(max);
    expect(clampPaneWidth(300.4)).toBe(300);
    expect(clampPaneWidth(Number.NaN)).toBe(THUMBNAIL_PANE_WIDTH.default);
  });
});

describe('resolveDraggedPaneWidth', () => {
  it('follows the drag between the limits', () => {
    expect(resolveDraggedPaneWidth(300)).toBe(300);
    expect(resolveDraggedPaneWidth(max + 200)).toBe(max);
  });

  it('holds the narrowest width until the drag passes the collapse point, then hides the pane', () => {
    expect(resolveDraggedPaneWidth(min - 1)).toBe(min);
    expect(resolveDraggedPaneWidth(collapseBelow)).toBe(min);
    expect(resolveDraggedPaneWidth(collapseBelow - 1)).toBe(0);
    expect(resolveDraggedPaneWidth(-500)).toBe(0);
  });

  it('dims the pane only in the stretch between the two', () => {
    expect(isPaneCollapseHint(min)).toBe(false);
    expect(isPaneCollapseHint(min - 1)).toBe(true);
    expect(isPaneCollapseHint(collapseBelow)).toBe(true);
    expect(isPaneCollapseHint(collapseBelow - 1)).toBe(false);
    expect(isPaneCollapseHint(Number.NaN)).toBe(false);
  });
});

describe('resolvePaneKeyWidth', () => {
  it('steps with the arrow keys, longer with Shift, inside the limits', () => {
    expect(resolvePaneKeyWidth(300, 'ArrowRight', false, 300)).toBe(300 + step);
    expect(resolvePaneKeyWidth(300, 'ArrowRight', true, 300)).toBe(300 + longStep);
    expect(resolvePaneKeyWidth(300, 'ArrowLeft', false, 300)).toBe(300 - step);
    expect(resolvePaneKeyWidth(max - 2, 'ArrowRight', false, 300)).toBe(max);
    expect(resolvePaneKeyWidth(min + 2, 'ArrowLeft', true, 300)).toBe(min);
  });

  it('hides the pane with ArrowLeft at the narrowest width and shows it with ArrowRight', () => {
    expect(resolvePaneKeyWidth(min, 'ArrowLeft', false, min)).toBe(0);
    expect(resolvePaneKeyWidth(0, 'ArrowLeft', false, 300)).toBe(0);
    expect(resolvePaneKeyWidth(0, 'ArrowRight', false, 300)).toBe(min);
  });

  it('goes to the limits with Home and End, also from the hidden state', () => {
    expect(resolvePaneKeyWidth(300, 'Home', false, 300)).toBe(min);
    expect(resolvePaneKeyWidth(300, 'End', false, 300)).toBe(max);
    expect(resolvePaneKeyWidth(0, 'End', false, 300)).toBe(max);
  });

  it('hides with Enter and Space, and shows at the width the pane last had', () => {
    expect(resolvePaneKeyWidth(300, 'Enter', false, 300)).toBe(0);
    expect(resolvePaneKeyWidth(300, ' ', false, 300)).toBe(0);
    expect(resolvePaneKeyWidth(0, 'Enter', false, 340)).toBe(340);
    expect(resolvePaneKeyWidth(0, ' ', false, 0)).toBe(THUMBNAIL_PANE_WIDTH.default);
  });

  it('leaves every other key alone', () => {
    expect(resolvePaneKeyWidth(300, 'Tab', false, 300)).toBeNull();
    expect(resolvePaneKeyWidth(300, 'a', false, 300)).toBeNull();
    expect(resolvePaneKeyWidth(300, 'ArrowUp', false, 300)).toBeNull();
  });
});
