// @vitest-environment jsdom
// File: src/components/__tests__/pageEditsAcrossPages.test.jsx
/**
 * The session's edited pages as the viewer hands them to the thumbnails and the multi-page
 * print (utils/pageEdits.js): a page keeps its place in the map after the user has left it, the
 * map never lags a navigation, an edit made in the right pane counts like one made in the left,
 * and a new session empties it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, useMemo, useReducer } from 'react';
import { createRoot } from 'react-dom/client';
import ViewerContext from '../../contexts/viewerContext.js';
import { useCompareTransforms } from '../DocumentViewer/hooks/useCompareTransforms.js';
import { usePaneImageAdjustments } from '../DocumentViewer/hooks/usePaneImageAdjustments.js';
import { INITIAL_COMPARE_TRANSFORM_STATE, compareTransformReducer } from '../../utils/compareTransform.js';
import { EMPTY_PAGE_EDITS, buildPageEdits } from '../../utils/pageEdits.js';

let probe;
let root;
/** Every render's page-edit map, to catch a render where the map lags behind. */
let renders;

function Probe({ comparing, primaryKey, compareKey, sessionKey }) {
  const transforms = useCompareTransforms(comparing, { primaryKey, compareKey, sessionKey });
  const images = usePaneImageAdjustments({
    isComparing: comparing,
    dispatchCompareTransform: transforms.dispatchCompareTransform,
    primaryKey,
    compareKey,
    sessionKey,
  });
  const pageEdits = useMemo(
    () => buildPageEdits(transforms.pageTransforms, images.pageImageAdjustments),
    [images.pageImageAdjustments, transforms.pageTransforms]
  );
  probe = { ...transforms, ...images, pageEdits };
  renders.push({ primaryKey, pages: Array.from(pageEdits.keys()).sort((a, b) => a - b) });
  return null;
}

function Harness(props) {
  const [compareTransforms, dispatchCompareTransform] = useReducer(compareTransformReducer, INITIAL_COMPARE_TRANSFORM_STATE);
  return createElement(ViewerContext.Provider, { value: { compareTransforms, dispatchCompareTransform } }, createElement(Probe, props));
}

describe('the session\'s page edits across pages', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    root = createRoot(document.createElement('div'));
    renders = [];
  });
  afterEach(async () => { await act(() => root.unmount()); vi.unstubAllGlobals(); });

  const sessionKey = {};
  const render = (primaryKey, { comparing = false, compareKey = null, session = sessionKey } = {}) => act(() => root.render(
    createElement(Harness, { primaryKey, comparing, compareKey, sessionKey: session })
  ));

  it('is the shared empty map while nothing is edited', async () => {
    await render(1);
    expect(probe.pageEdits).toBe(EMPTY_PAGE_EDITS);
    await render(2);
    expect(probe.pageEdits).toBe(EMPTY_PAGE_EDITS);
  });

  it('holds the shown page at once and keeps it after the user has left the page', async () => {
    await render(1);
    await act(() => { probe.dispatchCompareTransform({ type: 'rotate', target: 'primary', delta: 90 }); });
    expect(probe.pageEdits.get(1)).toEqual({
      transform: { scale: 1, dx: 0, dy: 0, rotation: 90 },
      image: { brightness: 100, contrast: 100, grayscale: 0, invert: false },
    });

    renders = [];
    await render(2);
    // No render after the navigation may have dropped page 1 or shown its turn on page 2.
    expect(renders.length).toBeGreaterThan(0);
    renders.forEach((entry) => expect(entry.pages).toEqual([1]));
    expect(probe.primaryTransform.rotation).toBe(0);

    await render(5);
    await act(() => { probe.handleContrastChange({ target: { value: 150 } }); });
    expect(Array.from(probe.pageEdits.keys()).sort((a, b) => a - b)).toEqual([1, 5]);
    expect(probe.pageEdits.get(5).image.contrast).toBe(150);
    expect(probe.pageEdits.get(5).transform.rotation).toBe(0);
  });

  it('drops a page when its edits are reset, from the page itself', async () => {
    await render(1);
    await act(() => { probe.dispatchCompareTransform({ type: 'rotate', target: 'primary', delta: 90 }); });
    await render(2);
    await render(1);
    expect(probe.pageEdits.has(1)).toBe(true);
    await act(() => { probe.resetImageProperties('primary'); });
    expect(probe.pageEdits).toBe(EMPTY_PAGE_EDITS);
  });

  it('keeps the same map object while the edits are unchanged', async () => {
    await render(1);
    await act(() => { probe.dispatchCompareTransform({ type: 'rotate', target: 'primary', delta: 90 }); });
    await render(2);
    const before = probe.pageEdits;
    await render(3);
    await render(4);
    expect(probe.pageEdits).toBe(before);
  });

  it('holds the edits made in the right pane, for the page that pane shows', async () => {
    await render(3, { comparing: true, compareKey: 7 });
    await act(() => { probe.dispatchCompareTransform({ type: 'rotate', target: 'compare', delta: 90 }); });
    await act(() => { probe.handleInvertChange({ target: { type: 'checkbox', checked: true } }, 'compare'); });
    expect(Array.from(probe.pageEdits.keys())).toEqual([7]);
    expect(probe.pageEdits.get(7).transform.rotation).toBe(90);
    expect(probe.pageEdits.get(7).image.invert).toBe(true);

    // The page keeps them when the right pane moves on, and when compare mode is left.
    renders = [];
    await render(3, { comparing: true, compareKey: 8 });
    renders.forEach((entry) => expect(entry.pages).toEqual([7]));
    expect(probe.compareTransform.rotation).toBe(0);
    await render(3);
    expect(Array.from(probe.pageEdits.keys())).toEqual([7]);

    // Shown in the left pane, the page has them there.
    await render(7);
    expect(probe.primaryTransform.rotation).toBe(90);
    expect(probe.primaryImageAdjustments.invert).toBe(true);
  });

  it('is one edit for a page that both panes show', async () => {
    await render(3, { comparing: true, compareKey: 3 });
    await act(() => { probe.dispatchCompareTransform({ type: 'rotate', target: 'compare', delta: 90 }); });
    expect(probe.compareTransform.rotation).toBe(90);
    expect(probe.primaryTransform.rotation).toBe(90);
    expect(Array.from(probe.pageEdits.keys())).toEqual([3]);
  });

  it('is empty again for a new session', async () => {
    await render(1);
    await act(() => { probe.dispatchCompareTransform({ type: 'rotate', target: 'primary', delta: 90 }); });
    await render(2);
    expect(probe.pageEdits.size).toBe(1);
    await render(2, { session: {} });
    expect(probe.pageEdits).toBe(EMPTY_PAGE_EDITS);
  });
});
