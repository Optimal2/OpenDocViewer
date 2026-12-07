// @vitest-environment jsdom
// File: src/components/__tests__/pageFineTune.test.jsx
/**
 * Page-bound fine tuning (hooks/useCompareTransforms.js, hooks/usePaneImageAdjustments.js): a
 * calibration and an image adjustment belong to the page, whichever pane shows it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, useReducer } from 'react';
import { createRoot } from 'react-dom/client';
import ViewerContext from '../../contexts/viewerContext.js';
import { useCompareTransforms } from '../DocumentViewer/hooks/useCompareTransforms.js';
import { usePaneImageAdjustments } from '../DocumentViewer/hooks/usePaneImageAdjustments.js';
import { INITIAL_COMPARE_TRANSFORM_STATE, compareTransformReducer } from '../../utils/compareTransform.js';

let probe;
let root;
function Probe({ comparing, primaryKey, compareKey, sessionKey }) {
  const transforms = useCompareTransforms(comparing, { primaryKey, compareKey, sessionKey });
  const images = usePaneImageAdjustments({ isComparing: comparing,
    dispatchCompareTransform: transforms.dispatchCompareTransform, primaryKey, compareKey, sessionKey });
  probe = { ...transforms, ...images };
  return null;
}
function Harness(props) {
  const [compareTransforms, dispatchCompareTransform] = useReducer(compareTransformReducer, INITIAL_COMPARE_TRANSFORM_STATE);
  return createElement(ViewerContext.Provider, { value: { compareTransforms, dispatchCompareTransform } }, createElement(Probe, props));
}
describe('page-bound fine tuning', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    root = createRoot(document.createElement('div'));
  });
  afterEach(async () => { await act(() => root.unmount()); vi.unstubAllGlobals(); });
  const sessionKey = {};
  const render = (primaryKey, comparing = false, compareKey = 2) => act(() => root.render(createElement(Harness, { primaryKey, comparing, compareKey, sessionKey })));

  it('keeps each page\'s calibration and image across navigation, mode changes and resets', async () => {
    await render(1);
    await act(() => {
      probe.dispatchCompareTransform({ type: 'set', target: 'primary', transform: { scale: 1.25, dx: 17, rotation: 3.4 } });
      probe.handleBrightnessChange({ target: { value: 123 } });
    });
    await render(1, true);
    expect(probe.primaryTransform).toEqual({ scale: 1.25, dx: 17, dy: 0, rotation: 3.4 });
    await act(() => {
      probe.dispatchCompareTransform({ type: 'set', target: 'compare', transform: { dx: 29 } });
      probe.handleInvertChange(true, 'compare');
    });
    // The left pane moves on: its new page is neutral, the right pane's page keeps its values.
    await render(3, true);
    expect(probe.primaryTransform).toEqual(INITIAL_COMPARE_TRANSFORM_STATE.primary);
    expect(probe.primaryImageAdjustments.brightness).toBe(100);
    expect(probe.compareTransform.dx).toBe(29);
    await act(() => probe.dispatchCompareTransform({ type: 'nudge', target: 'primary', field: 'dy', delta: 4 }));
    expect(probe.primaryTransform).toEqual({ scale: 1, dx: 0, dy: 4, rotation: 0 });
    // Compare mode left and entered again: every page has what it had.
    await render(1, false, null);
    expect(probe.primaryTransform.rotation).toBe(3.4);
    expect(probe.primaryImageAdjustments.brightness).toBe(123);
    await render(1, true);
    expect(probe.compareTransform.dx).toBe(29);
    expect(probe.compareImageAdjustments.invert).toBe(true);
    await act(() => probe.compareImageHandlers.onResetPane('compare'));
    expect(probe.compareTransform.dx).toBe(0);
    expect(probe.compareImageAdjustments.invert).toBe(false);
    expect(probe.primaryTransform.dx).toBe(17);
    await act(() => probe.resetPostZoom());
    expect(probe.primaryTransform.scale).toBe(1);
    expect(probe.primaryTransform.rotation).toBe(3.4);
  });

  it('a page edited in one pane has its edits in the other pane', async () => {
    // Pages 1 and 2 are edited one at a time in the single view.
    await render(1);
    await act(() => {
      probe.dispatchCompareTransform({ type: 'rotate', target: 'primary', delta: 90 });
      probe.handleContrastChange({ target: { value: 140 } });
    });
    await render(2);
    await act(() => {
      probe.dispatchCompareTransform({ type: 'set', target: 'primary', transform: { scale: 1.5, rotation: 180 } });
      probe.handleGrayscaleChange({ target: { value: 60 } });
    });
    // Compared side by side: each page has its own edits, also the one in the right pane.
    await render(1, true, 2);
    expect(probe.primaryTransform).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 90 });
    expect(probe.primaryImageAdjustments.contrast).toBe(140);
    expect(probe.compareTransform).toEqual({ scale: 1.5, dx: 0, dy: 0, rotation: 180 });
    expect(probe.compareImageAdjustments.grayscale).toBe(60);
    // The panes swap pages in one step.
    await render(2, true, 1);
    expect(probe.primaryTransform.rotation).toBe(180);
    expect(probe.compareTransform.rotation).toBe(90);
    expect(probe.compareImageAdjustments.contrast).toBe(140);
    // An edit made in the right pane is the page's: the left pane has it when it shows the page.
    await act(() => {
      probe.dispatchCompareTransform({ type: 'nudge', target: 'compare', field: 'dx', delta: 12 });
      probe.handleBrightnessChange({ target: { value: 80 } }, 'compare');
    });
    await render(1, false, null);
    expect(probe.primaryTransform).toEqual({ scale: 1, dx: 12, dy: 0, rotation: 90 });
    expect(probe.primaryImageAdjustments.brightness).toBe(80);
  });

  it('both panes showing the same page show one calibration, changed from either pane', async () => {
    await render(4);
    await act(() => probe.dispatchCompareTransform({ type: 'rotate', target: 'primary', delta: 90 }));
    // Compare mode opens on the page the left pane shows.
    await render(4, true, 4);
    expect(probe.compareTransform.rotation).toBe(90);
    await act(() => probe.dispatchCompareTransform({ type: 'zoomStep', target: 'compare', sign: 1 }));
    expect(probe.compareTransform.scale).toBe(1.1);
    expect(probe.primaryTransform.scale).toBe(1.1);
    await act(() => probe.dispatchCompareTransform({ type: 'nudge', target: 'primary', field: 'dy', delta: -6 }));
    expect(probe.primaryTransform.dy).toBe(-6);
    expect(probe.compareTransform.dy).toBe(-6);
    await act(() => probe.handleInvertChange(true, 'compare'));
    expect(probe.primaryImageAdjustments.invert).toBe(true);
    await act(() => probe.compareImageHandlers.onResetPane('compare'));
    expect(probe.primaryTransform).toEqual(INITIAL_COMPARE_TRANSFORM_STATE.primary);
    expect(probe.primaryImageAdjustments.invert).toBe(false);
    // The right pane moves to another page: that page is neutral, and the first keeps its own.
    await act(() => probe.dispatchCompareTransform({ type: 'rotate', target: 'compare', delta: -90 }));
    await render(4, true, 5);
    expect(probe.compareTransform).toEqual(INITIAL_COMPARE_TRANSFORM_STATE.compare);
    expect(probe.primaryTransform.rotation).toBe(270);
  });

  it('a new bundle clears page calibration even when original page numbers repeat', async () => {
    await act(() => root.render(createElement(Harness, { primaryKey: 1, compareKey: 2, sessionKey: 'first' })));
    await act(() => {
      probe.dispatchCompareTransform({ type: 'set', transform: { dx: 12 } });
      probe.handleContrastChange({ target: { value: 140 } });
    });
    await act(() => root.render(createElement(Harness, { primaryKey: 1, compareKey: 2, sessionKey: 'second' })));
    expect(probe.primaryTransform.dx).toBe(0);
    expect(probe.primaryImageAdjustments.contrast).toBe(100);
    // Reusing an earlier bundle object is still a new session boundary, never a resurrection.
    await act(() => root.render(createElement(Harness, { primaryKey: 1, compareKey: 2, sessionKey: 'first' })));
    expect(probe.primaryTransform.dx).toBe(0);
    expect(probe.primaryImageAdjustments.contrast).toBe(100);
  });
});
