// @vitest-environment jsdom
// File: src/components/__tests__/pageFineTune.test.jsx
/**
 * Page-bound fine tuning (hooks/useCompareTransforms.js, hooks/usePaneImageAdjustments.js): a
 * page's pane zoom, pane rotation, alignment and image adjustment belong to the page, whichever
 * pane shows it. The ordinary viewer is handed its own view of a page (pane zoom, pane rotation,
 * no offset); the alignment (scale, dx, dy, rotation) is the overlay and curtain views', read
 * here from the context state (`raw`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, useContext, useReducer } from 'react';
import { createRoot } from 'react-dom/client';
import ViewerContext from '../../contexts/viewerContext.js';
import { useCompareTransforms } from '../DocumentViewer/hooks/useCompareTransforms.js';
import { usePaneImageAdjustments } from '../DocumentViewer/hooks/usePaneImageAdjustments.js';
import { INITIAL_COMPARE_TRANSFORM_STATE, compareTransformReducer } from '../../utils/compareTransform.js';

let probe;
let root;
function Probe({ comparing, primaryKey, compareKey, sessionKey, detached }) {
  const raw = useContext(ViewerContext).compareTransforms;
  const transforms = useCompareTransforms(comparing, { primaryKey, compareKey, sessionKey, detached });
  const images = usePaneImageAdjustments({ isComparing: comparing,
    dispatchCompareTransform: transforms.dispatchCompareTransform, primaryKey, compareKey, sessionKey, detached });
  probe = { ...transforms, ...images, raw };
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

  it('keeps each page\'s pane zoom, rotation and image across navigation, mode changes and resets', async () => {
    await render(1);
    await act(() => {
      // The ordinary viewer shows no offset: the dx of this change is dropped.
      probe.dispatchCompareTransform({ type: 'set', target: 'primary', transform: { scale: 1.25, dx: 17, rotation: 3.4 } });
      probe.handleBrightnessChange({ target: { value: 123 } });
    });
    await render(1, true);
    expect(probe.primaryTransform).toEqual({ scale: 1.25, dx: 0, dy: 0, rotation: 3.4 });
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.25, paneRotation: 3.4 });
    await act(() => {
      probe.dispatchCompareTransform({ type: 'set', target: 'compare', transform: { scale: 0.8 } });
      probe.handleInvertChange(true, 'compare');
    });
    // The left pane moves on: its new page is neutral, the right pane's page keeps its values.
    await render(3, true);
    expect(probe.primaryTransform).toEqual(INITIAL_COMPARE_TRANSFORM_STATE.primary);
    expect(probe.primaryImageAdjustments.brightness).toBe(100);
    expect(probe.compareTransform.scale).toBe(0.8);
    await act(() => probe.dispatchCompareTransform({ type: 'nudge', target: 'primary', field: 'dy', delta: 4 }));
    expect(probe.primaryTransform).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0 });
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0 });
    // Compare mode left and entered again: every page has what it had.
    await render(1, false, null);
    expect(probe.primaryTransform.rotation).toBe(3.4);
    expect(probe.primaryImageAdjustments.brightness).toBe(123);
    await render(1, true);
    expect(probe.compareTransform.scale).toBe(0.8);
    expect(probe.compareImageAdjustments.invert).toBe(true);
    await act(() => probe.compareImageHandlers.onResetPane('compare'));
    expect(probe.compareTransform.scale).toBe(1);
    expect(probe.compareImageAdjustments.invert).toBe(false);
    expect(probe.primaryTransform.scale).toBe(1.25);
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
      probe.bumpPostZoomRight(1);
      probe.handleBrightnessChange({ target: { value: 80 } }, 'compare');
    });
    await render(1, false, null);
    expect(probe.primaryTransform).toEqual({ scale: 1.1, dx: 0, dy: 0, rotation: 90 });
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
    await act(() => probe.dispatchCompareTransform({ type: 'nudge', target: 'primary', field: 'rotation', delta: -0.6 }));
    expect(probe.primaryTransform.rotation).toBe(89.4);
    expect(probe.compareTransform.rotation).toBe(89.4);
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

  it('the alignment is saved with the page but shown only in the overlay and curtain views', async () => {
    const show = (detached, compareKey = 2) => act(() => root.render(createElement(Harness, { primaryKey: 1, comparing: true, compareKey, sessionKey, detached })));
    // The view is open: an action is the alignment's.
    await show(true);
    await act(() => probe.dispatchCompareTransform({ type: 'set', target: 'compare', transform: { scale: 1.4, dx: 30, dy: -8 } }));
    expect(probe.raw.compare).toEqual({ scale: 1.4, dx: 30, dy: -8, rotation: 0 });
    // The ordinary viewer never showed it, open or closed, and the page is not an edited page
    // to the thumbnails and the multi-page print.
    expect(probe.compareTransform).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0 });
    await show(false);
    expect(probe.compareTransform).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0 });
    expect(probe.pageTransforms.has(2)).toBe(false);
    expect(probe.raw.compare).toEqual({ scale: 1.4, dx: 30, dy: -8, rotation: 0 });
    // The pane zoom is its own value: a step in the pane leaves the alignment's zoom alone.
    await act(() => probe.bumpPostZoomRight(1));
    expect(probe.compareTransform.scale).toBe(1.1);
    expect(probe.postZoomRight).toBe(1.1);
    expect(probe.raw.compare).toEqual({ scale: 1.4, dx: 30, dy: -8, rotation: 0, paneScale: 1.1 });
    // The pane zoom is how the pane looks at the page, not an edit of the page: a page that is
    // only zoomed is not handed to the thumbnails and the multi-page print either.
    expect(probe.pageTransforms.has(2)).toBe(false);
    // A turn in the pane is an edit, and the page is handed on with it and without the zoom.
    await act(() => probe.dispatchCompareTransform({ type: 'rotate', target: 'compare', delta: 90 }));
    expect(probe.compareTransform).toEqual({ scale: 1.1, dx: 0, dy: 0, rotation: 90 });
    expect(probe.pageTransforms.get(2)).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 90 });
    await act(() => probe.dispatchCompareTransform({ type: 'rotate', target: 'compare', delta: -90 }));
    expect(probe.pageTransforms.has(2)).toBe(false);
    // Both parts follow the page away from the screen and back.
    await show(false, 3);
    expect(probe.raw.compare).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0 });
    await show(false, 2);
    expect(probe.raw.compare).toEqual({ scale: 1.4, dx: 30, dy: -8, rotation: 0, paneScale: 1.1 });
    // And the other way round: a zoom step in the view leaves the pane zoom alone.
    await show(true);
    await act(() => probe.dispatchCompareTransform({ type: 'nudge', target: 'compare', field: 'scale', delta: 0.1 }));
    expect(probe.raw.compare).toEqual({ scale: 1.5, dx: 30, dy: -8, rotation: 0, paneScale: 1.1 });
    expect(probe.postZoomRight).toBe(1.1);
    // A reset clears what its own view shows: the alignment in the view ...
    await act(() => probe.compareImageHandlers.onResetPane('compare'));
    expect(probe.raw.compare).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.1 });
    await act(() => probe.dispatchCompareTransform({ type: 'set', target: 'compare', transform: { dx: 5 } }));
    // ... and the pane zoom in the ordinary viewer, where the fit presets clear it too.
    await show(false);
    await act(() => probe.compareImageHandlers.onResetPane('compare'));
    expect(probe.raw.compare).toEqual({ scale: 1, dx: 5, dy: 0, rotation: 0 });
    await act(() => probe.bumpPostZoomRight(1));
    await act(() => probe.resetPostZoom());
    expect(probe.raw.compare).toEqual({ scale: 1, dx: 5, dy: 0, rotation: 0 });
  });

  it('a turn in the ordinary viewer is not a turn in the overlay and curtain views, and the other way round', async () => {
    const show = (detached, primaryKey = 1) => act(() => root.render(createElement(Harness, { primaryKey, comparing: true, compareKey: 2, sessionKey, detached })));
    // Turned in the ordinary viewer, with the 90 degree preset and a fine step.
    await show(false);
    await act(() => {
      probe.dispatchCompareTransform({ type: 'rotate', target: 'primary', delta: 90 });
      probe.dispatchCompareTransform({ type: 'nudge', target: 'primary', field: 'rotation', delta: 0.4 });
    });
    expect(probe.primaryTransform).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 90.4 });
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneRotation: 90.4 });
    // The view opens: the layer is upright there, whatever the pane shows.
    await show(true);
    expect(probe.raw.primary.rotation).toBe(0);
    // Turned in the view: the pane, the thumbnails and a print keep the pane's rotation.
    await act(() => {
      probe.dispatchCompareTransform({ type: 'rotate', target: 'primary', delta: -90 });
      probe.dispatchCompareTransform({ type: 'set', target: 'compare', transform: { rotation: 12.5 } });
    });
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 270, paneRotation: 90.4 });
    expect(probe.raw.compare).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 12.5 });
    expect(probe.primaryTransform.rotation).toBe(90.4);
    expect(probe.compareTransform.rotation).toBe(0);
    expect(probe.pageTransforms.get(1)).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 90.4 });
    expect(probe.pageTransforms.has(2)).toBe(false);
    // The view closes: the pane shows what it showed before, and a turn there leaves the view's.
    await show(false);
    expect(probe.primaryTransform.rotation).toBe(90.4);
    expect(probe.compareTransform.rotation).toBe(0);
    await act(() => probe.dispatchCompareTransform({ type: 'rotate', target: 'compare', delta: 180 }));
    expect(probe.raw.compare).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 12.5, paneRotation: 180 });
    // Both rotations follow the page away from the screen and back.
    await show(false, 3);
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0 });
    await show(false, 1);
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 270, paneRotation: 90.4 });
    // A reset clears the rotation of its own view only: the view's while it is open ...
    await show(true);
    await act(() => probe.compareImageHandlers.onResetPane('primary'));
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneRotation: 90.4 });
    await act(() => probe.dispatchCompareTransform({ type: 'rotate', target: 'primary', delta: 90 }));
    // ... and the pane's in the ordinary viewer.
    await show(false);
    await act(() => probe.compareImageHandlers.onResetPane('primary'));
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 90 });
    expect(probe.primaryTransform).toEqual(INITIAL_COMPARE_TRANSFORM_STATE.primary);
    expect(probe.pageTransforms.has(1)).toBe(false);
  });

  it('detached (overlay and curtain views): the two layers of one page are adjusted apart, and the page keeps the left one\'s', async () => {
    const show = (detached) => act(() => root.render(createElement(Harness, { primaryKey: 4, comparing: true, compareKey: 4, sessionKey, detached })));
    await show(false);
    await act(() => {
      probe.dispatchCompareTransform({ type: 'set', target: 'primary', transform: { scale: 1.2 } });
      probe.handleContrastChange({ target: { value: 120 } });
    });
    expect(probe.compareTransform.scale).toBe(1.2);
    // The view opens: both layers start at the alignment's own zoom and at the view's own image
    // adjustment, which is neutral. The contrast set side by side is the ordinary viewer's.
    await show(true);
    expect(probe.raw.compare).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.2 });
    expect(probe.compareImageAdjustments.contrast).toBe(100);
    expect(probe.primaryImageAdjustments.contrast).toBe(100);
    // The right layer is moved and adjusted: the left one stays.
    await act(() => {
      probe.dispatchCompareTransform({ type: 'set', target: 'compare', transform: { dx: 120, dy: 40 } });
      probe.handleBrightnessChange({ target: { value: 140 } }, 'compare');
    });
    expect(probe.raw.compare).toEqual({ scale: 1, dx: 120, dy: 40, rotation: 0, paneScale: 1.2 });
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.2 });
    expect(probe.compareImageAdjustments).toMatchObject({ brightness: 140, contrast: 100 });
    expect(probe.primaryImageAdjustments).toMatchObject({ brightness: 100, contrast: 100 });
    // And the left layer: the right one stays.
    await act(() => {
      probe.dispatchCompareTransform({ type: 'rotate', target: 'primary', delta: 90 });
      probe.handleInvertChange(true, 'primary');
    });
    expect(probe.raw.primary.rotation).toBe(90);
    expect(probe.raw.compare).toEqual({ scale: 1, dx: 120, dy: 40, rotation: 0, paneScale: 1.2 });
    expect(probe.compareImageAdjustments.invert).toBe(false);
    // Reset to compare restores both layers, each to its own.
    await act(() => probe.restoreImageAdjustments({
      primary: { brightness: 90, contrast: 120, grayscale: 0, invert: true },
      compare: { brightness: 70, contrast: 120, grayscale: 0, invert: false },
    }));
    expect(probe.primaryImageAdjustments.brightness).toBe(90);
    expect(probe.compareImageAdjustments.brightness).toBe(70);
    // What the thumbnails and a print carry for the page is the ordinary viewer's image, which
    // the view has not touched. The turn made in the view is the alignment's: the ordinary
    // viewer's surfaces do not carry it. Nor do they carry the page's own zoom, so the page has
    // no transform there at all.
    expect(probe.pageTransforms.has(4)).toBe(false);
    expect(probe.pageImageAdjustments.get(4)).toMatchObject({ brightness: 100, contrast: 120, invert: false });
    // The view closes: the page is one again, with the ordinary viewer's image in both panes.
    await show(false);
    expect(probe.compareTransform).toEqual({ scale: 1.2, dx: 0, dy: 0, rotation: 0 });
    expect(probe.primaryTransform).toEqual({ scale: 1.2, dx: 0, dy: 0, rotation: 0 });
    expect(probe.raw.compare).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 90, paneScale: 1.2 });
    expect(probe.compareImageAdjustments).toMatchObject({ brightness: 100, contrast: 120, invert: false });
    expect(probe.primaryImageAdjustments).toMatchObject({ brightness: 100, contrast: 120, invert: false });
    // The view's own image is kept with the page meanwhile: the left layer's.
    expect(probe.advancedImageAdjustments.primary).toMatchObject({ brightness: 90, contrast: 120, invert: true });
    // Opened again, the right layer starts from what the page has in that view, not from the
    // copy it had.
    await show(true);
    expect(probe.primaryImageAdjustments).toMatchObject({ brightness: 90, contrast: 120, invert: true });
    expect(probe.compareImageAdjustments.brightness).toBe(90);
    expect(probe.raw.compare.dx).toBe(0);
  });

  it('detached: the page keeps the left layer\'s transform also when the right layer was changed last', async () => {
    const show = (detached) => act(() => root.render(createElement(Harness, { primaryKey: 4, comparing: true, compareKey: 4, sessionKey, detached })));
    await show(false);
    await act(() => probe.dispatchCompareTransform({ type: 'set', target: 'primary', transform: { scale: 1.2 } }));
    await show(true);
    // Only the right layer is touched before the view closes.
    await act(() => probe.dispatchCompareTransform({ type: 'set', target: 'compare', transform: { dx: 120, dy: 40 } }));
    expect(probe.raw.compare.dx).toBe(120);
    await show(false);
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.2 });
    expect(probe.raw.compare).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0, paneScale: 1.2 });
    expect(probe.primaryTransform).toEqual({ scale: 1.2, dx: 0, dy: 0, rotation: 0 });
    expect(probe.compareTransform).toEqual({ scale: 1.2, dx: 0, dy: 0, rotation: 0 });
    expect(probe.pageTransforms.has(4)).toBe(false);
  });

  it('detached leaves two different pages as they are: each layer is its own page', async () => {
    const show = (detached) => act(() => root.render(createElement(Harness, { primaryKey: 1, comparing: true, compareKey: 2, sessionKey, detached })));
    await show(true);
    await act(() => {
      probe.dispatchCompareTransform({ type: 'set', target: 'compare', transform: { dx: 30 } });
      probe.handleBrightnessChange({ target: { value: 140 } }, 'compare');
    });
    expect(probe.compareImageAdjustments.brightness).toBe(140);
    expect(probe.primaryImageAdjustments.brightness).toBe(100);
    // Back side by side: the alignment is kept with the page, and so is the view's image, but
    // neither shows there. The page is not an edited one for the thumbnails and a print.
    await show(false);
    expect(probe.raw.compare.dx).toBe(30);
    expect(probe.compareImageAdjustments.brightness).toBe(100);
    expect(probe.pageImageAdjustments.has(2)).toBe(false);
    expect(probe.advancedImageAdjustments.compare.brightness).toBe(140);
    expect(probe.raw.primary.dx).toBe(0);
    // And the view shows it again when it is opened.
    await show(true);
    expect(probe.compareImageAdjustments.brightness).toBe(140);
  });

  it('the image adjustment is kept apart per kind of view, in both directions, and so are the resets', async () => {
    const show = (detached) => act(() => root.render(createElement(Harness, { primaryKey: 1, comparing: true, compareKey: 2, sessionKey, detached })));
    await show(false);
    await act(() => {
      probe.handleBrightnessChange({ target: { value: 130 } }, 'primary');
      probe.handleGrayscaleChange({ target: { value: 60 } }, 'compare');
    });
    // Nothing of it shows in the overlay and curtain views.
    await show(true);
    expect(probe.primaryImageAdjustments).toEqual({ rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false });
    expect(probe.compareImageAdjustments).toEqual({ rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false });
    await act(() => {
      probe.handleContrastChange({ target: { value: 70 } }, 'primary');
      probe.handleInvertChange(true, 'compare');
    });
    // Nor does what is set there show side by side.
    await show(false);
    expect(probe.primaryImageAdjustments).toMatchObject({ brightness: 130, contrast: 100 });
    expect(probe.compareImageAdjustments).toMatchObject({ grayscale: 60, invert: false });
    expect(probe.pageImageAdjustments.get(1)).toMatchObject({ brightness: 130, contrast: 100 });
    expect(probe.pageImageAdjustments.get(2)).toMatchObject({ grayscale: 60, invert: false });
    // A reset side by side leaves the view's image alone.
    await act(() => {
      probe.compareImageHandlers.onResetPane('primary');
      probe.clearImageAdjustments('compare');
    });
    expect(probe.pageImageAdjustments.get(1)).toMatchObject({ brightness: 100 });
    expect(probe.pageImageAdjustments.get(2)).toMatchObject({ grayscale: 0 });
    expect(probe.advancedImageAdjustments.primary.contrast).toBe(70);
    expect(probe.advancedImageAdjustments.compare.invert).toBe(true);
    // And a reset in the view leaves the ordinary viewer's alone.
    await act(() => probe.handleBrightnessChange({ target: { value: 150 } }, 'primary'));
    await show(true);
    expect(probe.primaryImageAdjustments).toMatchObject({ brightness: 100, contrast: 70 });
    await act(() => {
      probe.compareImageHandlers.onResetPane('primary');
      probe.compareImageHandlers.onResetPane('compare');
    });
    expect(probe.primaryImageAdjustments.contrast).toBe(100);
    expect(probe.compareImageAdjustments.invert).toBe(false);
    await show(false);
    expect(probe.primaryImageAdjustments.brightness).toBe(150);
  });

  it('a new bundle clears the image adjustment of both kinds of view', async () => {
    const show = (key, detached) => act(() => root.render(createElement(Harness, { primaryKey: 1, comparing: true, compareKey: 2, sessionKey: key, detached })));
    await show('first', true);
    await act(() => probe.handleBrightnessChange({ target: { value: 140 } }, 'primary'));
    await show('first', false);
    await act(() => probe.handleContrastChange({ target: { value: 60 } }, 'primary'));
    await show('second', false);
    expect(probe.primaryImageAdjustments.contrast).toBe(100);
    expect(probe.advancedImageAdjustments.primary.brightness).toBe(100);
    await show('second', true);
    expect(probe.primaryImageAdjustments.brightness).toBe(100);
  });

  it('a new bundle clears page calibration even when original page numbers repeat', async () => {
    await act(() => root.render(createElement(Harness, { primaryKey: 1, compareKey: 2, sessionKey: 'first' })));
    await act(() => {
      probe.dispatchCompareTransform({ type: 'set', transform: { scale: 1.3 } });
      probe.dispatchCompareTransform({ type: 'set', transform: { dx: 12 }, view: 'advanced' });
      probe.handleContrastChange({ target: { value: 140 } });
    });
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 12, dy: 0, rotation: 0, paneScale: 1.3 });
    await act(() => root.render(createElement(Harness, { primaryKey: 1, compareKey: 2, sessionKey: 'second' })));
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0 });
    expect(probe.primaryTransform.scale).toBe(1);
    expect(probe.primaryImageAdjustments.contrast).toBe(100);
    // Reusing an earlier bundle object is still a new session boundary, never a resurrection.
    await act(() => root.render(createElement(Harness, { primaryKey: 1, compareKey: 2, sessionKey: 'first' })));
    expect(probe.raw.primary).toEqual({ scale: 1, dx: 0, dy: 0, rotation: 0 });
    expect(probe.primaryImageAdjustments.contrast).toBe(100);
  });
});
