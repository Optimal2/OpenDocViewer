// File: src/components/DocumentViewer/hooks/useCompareTransforms.js
/**
 * File: src/components/DocumentViewer/hooks/useCompareTransforms.js
 *
 * Viewer-side access to the free per-page compare transform kept in the viewer context
 * (utils/compareTransform.js, docs-src/compare-transform.md). The older per-pane ±0.1 "post-zoom"
 * buttons are presets that write the transform's scale, so the existing API stays available.
 *
 * A transform belongs to its page, not to the pane that shows it: both panes read and write one
 * bank of pages. While both panes show the same page they show the same transform, and a change
 * made in one pane is the other pane's too.
 *
 * The overlay and curtain views are the exception (`detached`): they exist to move one layer
 * against the other, so there the two slots are changed apart also when both hold the same
 * page. When the view closes the page keeps what the left slot (page A) has.
 *
 * A page's transform has two parts (utils/compareTransform.js). The alignment (`scale`, `dx`,
 * `dy`, `rotation`) is shown and changed only in the overlay and curtain views, which read the
 * context's state as it is. The ordinary viewer has a zoom and a rotation of its own per page
 * (`paneScale`, `paneRotation`) and shows no offset: what this hook returns as
 * `primaryTransform`, `compareTransform` and `pageTransforms` is that view of each page, and the
 * dispatcher it returns marks an action with the view on screen, so a zoom step or a turn in a
 * pane never changes the alignment and a move never shows there.
 *
 * @module useCompareTransforms
 */

import { useCallback, useContext, useLayoutEffect, useMemo, useRef } from 'react';
import ViewerContext from '../../../contexts/viewerContext.js';
import {
  INITIAL_COMPARE_TRANSFORM_STATE,
  isIdentityCompareTransform,
  selectCompareTransform,
  selectPageEditTransform,
  selectViewTransform,
} from '../../../utils/compareTransform.js';

const NOOP_DISPATCH = () => {};
/** The page-transform map of a session without transformed pages. Never mutated. */
const EMPTY_PAGE_TRANSFORMS = new Map();

/**
 * @param {({ scale:number, dx:number, dy:number, rotation:number }|null|undefined)} a
 * @param {({ scale:number, dx:number, dy:number, rotation:number }|null|undefined)} b
 * @returns {boolean} Whether both are the same transform by value.
 */
function sameTransform(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.scale === b.scale && a.dx === b.dx && a.dy === b.dy && a.rotation === b.rotation
    && (a.paneScale ?? 1) === (b.paneScale ?? 1)
    && (a.paneRotation ?? 0) === (b.paneRotation ?? 0);
}

/**
 * @param {Map<*, Object>} a
 * @param {Map<*, Object>} b
 * @returns {boolean} Whether both maps hold equal transforms for the same pages.
 */
function sameTransformMap(a, b) {
  if (a.size !== b.size) return false;
  for (const [key, transform] of b) {
    if (!sameTransform(a.get(key), transform)) return false;
  }
  return true;
}

/**
 * @param {boolean} isComparing Whether compare mode is active. Outside it the right pane shows no page.
 * @param {Object=} pages Optional page binding within the viewer session.
 * @param {(number|null)=} pages.primaryKey Original primary page number.
 * @param {(number|null)=} pages.compareKey Original secondary page number.
 * @param {*=} pages.sessionKey Bundle identity; replacing it clears saved page calibrations.
 * @param {boolean=} pages.detached True while the overlay or curtain view is open: the two slots
 *   are not kept equal while they hold the same page, and an action is the alignment's.
 * @returns {{
 *   primaryTransform: { scale:number, dx:number, dy:number, rotation:number },
 *   pageTransforms: Map<*, { scale:number, dx:number, dy:number, rotation:number }>,
 *   compareTransform: { scale:number, dx:number, dy:number, rotation:number },
 *   viewTransforms: { primary: Object, compare: Object },
 *   dispatchCompareTransform: function(Object): void,
 *   postZoomLeft: number,
 *   postZoomRight: number,
 *   bumpPostZoomLeft: function(number): void,
 *   bumpPostZoomRight: function(number): void,
 *   resetPostZoom: function(): void
 * }}
 */
export function useCompareTransforms(isComparing, { primaryKey, compareKey: requestedCompareKey, sessionKey, detached = false } = {}) {
  // The right pane's slot holds a page only while that pane is shown. Leaving compare mode stores
  // its page in the bank like any navigation, so a hidden slot never takes a preset meant for
  // the pages on screen.
  const compareKey = isComparing ? requestedCompareKey : null;
  const context = useContext(ViewerContext);
  const state = context?.compareTransforms || INITIAL_COMPARE_TRANSFORM_STATE;
  const dispatch = typeof context?.dispatchCompareTransform === 'function'
    ? context.dispatchCompareTransform
    : NOOP_DISPATCH;

  // The context remains the single live transform model: its two slots hold the transforms of
  // the two pages on screen. Every other page of the session waits in one bank, by original
  // page number. A navigation stores the pages just left and restores the new ones before
  // paint; a page never inherits another page's calibration.
  const binding = useRef({ sessionKey, primaryKey, compareKey });
  const bank = useRef(new Map());
  // The live transforms as of the last layout effect, to tell which pane a change came from.
  const lastLive = useRef({ primary: selectCompareTransform(state, 'primary'), compare: selectCompareTransform(state, 'compare') });
  const sameSession = binding.current.sessionKey === sessionKey;
  const other = (pane) => (pane === 'primary' ? 'compare' : 'primary');
  const resolve = (pane, key) => {
    if (!sameSession) return INITIAL_COMPARE_TRANSFORM_STATE[pane];
    if (binding.current[`${pane}Key`] === key) return selectCompareTransform(state, pane);
    // The page is on screen in the other pane: its live transform is newer than the bank's.
    if (key != null && binding.current[`${other(pane)}Key`] === key) return selectCompareTransform(state, other(pane));
    return (key != null && bank.current.get(key)) || INITIAL_COMPARE_TRANSFORM_STATE[pane];
  };
  const primaryTransform = resolve('primary', primaryKey);
  const compareTransform = resolve('compare', compareKey);

  // What the ordinary viewer shows of the two pages: the pane zoom and pane rotation, no offset.
  // The objects keep their identity while their values do, so they are safe as memo dependencies.
  const primaryShown = selectViewTransform(primaryTransform, 'standard');
  const compareShown = selectViewTransform(compareTransform, 'standard');
  const primaryViewTransform = useMemo(
    () => ({ scale: primaryShown.scale, dx: 0, dy: 0, rotation: primaryShown.rotation }),
    [primaryShown.rotation, primaryShown.scale]
  );
  const compareViewTransform = useMemo(
    () => ({ scale: compareShown.scale, dx: 0, dy: 0, rotation: compareShown.rotation }),
    [compareShown.rotation, compareShown.scale]
  );
  const viewTransforms = useMemo(
    () => ({ primary: primaryViewTransform, compare: compareViewTransform }),
    [compareViewTransform, primaryViewTransform]
  );

  // Every page of the session that is turned in the ordinary viewer, the shown pages included,
  // for the surfaces away from the large view (thumbnails, multi-page print: utils/pageEdits.js).
  // Those surfaces are the ordinary viewer's, so a page that is only moved or scaled in the
  // overlay or curtain view is not in the map. Nor is a page that is only zoomed in a pane of
  // compare mode: that zoom is how the pane looks at the page, not an edit of the page.
  // During the render right after a navigation the pages just left are not in the bank yet (the
  // layout effect below stores them), so they are read from the live state here. The map keeps
  // its identity while its content is the same, so it is safe as a memo dependency.
  const pagesRef = useRef(EMPTY_PAGE_TRANSFORMS);
  const collected = new Map();
  if (sameSession) {
    bank.current.forEach((transform, key) => collected.set(key, transform));
    if (binding.current.compareKey != null) collected.set(binding.current.compareKey, selectCompareTransform(state, 'compare'));
    if (binding.current.primaryKey != null) collected.set(binding.current.primaryKey, selectCompareTransform(state, 'primary'));
  }
  if (compareKey != null) collected.set(compareKey, compareTransform);
  if (primaryKey != null) collected.set(primaryKey, primaryTransform);
  collected.forEach((transform, key) => {
    const edit = selectPageEditTransform(transform);
    if (isIdentityCompareTransform(edit)) collected.delete(key);
    else collected.set(key, edit);
  });
  const pageTransforms = sameTransformMap(pagesRef.current, collected)
    ? pagesRef.current
    : (collected.size > 0 ? collected : EMPTY_PAGE_TRANSFORMS);
  useLayoutEffect(() => { pagesRef.current = pageTransforms; }, [pageTransforms]);

  useLayoutEffect(() => {
    const previous = binding.current;
    const livePrimary = selectCompareTransform(state, 'primary');
    const liveCompare = selectCompareTransform(state, 'compare');
    if (previous.sessionKey === sessionKey && previous.primaryKey === primaryKey && previous.compareKey === compareKey) {
      // Both panes show the same page: a change made in one pane is copied to the other. The
      // pane whose transform changed since the last pass is the source; the left pane otherwise,
      // which is also what ends a detached stretch: the page keeps the left slot's transform.
      if (!detached && primaryKey != null && primaryKey === compareKey && !sameTransform(livePrimary, liveCompare)) {
        const source = !sameTransform(liveCompare, lastLive.current.compare) && sameTransform(livePrimary, lastLive.current.primary)
          ? liveCompare
          : livePrimary;
        lastLive.current = { primary: source, compare: source };
        dispatch({ type: 'restore', state: { primary: source, compare: source } });
        return;
      }
      lastLive.current = { primary: livePrimary, compare: liveCompare };
      return;
    }
    if (previous.sessionKey !== sessionKey) {
      bank.current = new Map();
    } else {
      // The left pane is stored last, so it is the one kept should the two ever differ on a page.
      if (previous.compareKey != null) bank.current.set(previous.compareKey, liveCompare);
      if (previous.primaryKey != null) bank.current.set(previous.primaryKey, livePrimary);
    }
    binding.current = { sessionKey, primaryKey, compareKey };
    lastLive.current = { primary: primaryTransform, compare: compareTransform };
    dispatch({ type: 'restore', state: { primary: primaryTransform, compare: compareTransform } });
  }, [compareKey, compareTransform, detached, dispatch, primaryKey, primaryTransform, sessionKey, state]);

  // An action from the viewer belongs to the view on screen: the alignment while the overlay or
  // curtain view is open, the ordinary viewer's own part of the page otherwise. An action that
  // names its view keeps it.
  const detachedRef = useRef(detached);
  detachedRef.current = detached;
  const dispatchForView = useCallback((action) => {
    if (!action || typeof action !== 'object' || action.view || detachedRef.current) {
      dispatch(action);
      return;
    }
    dispatch({ ...action, view: 'standard' });
  }, [dispatch]);

  // The pane zoom buttons and the fit presets are the ordinary viewer's, whatever is open.
  /** @param {number} sign Use +1 to increase, -1 to decrease. */
  const bumpPostZoomLeft = useCallback((sign) => {
    dispatch({ type: 'zoomStep', target: 'primary', sign, view: 'standard' });
  }, [dispatch]);

  /** @param {number} sign Use +1 to increase, -1 to decrease. */
  const bumpPostZoomRight = useCallback((sign) => {
    dispatch({ type: 'zoomStep', target: 'compare', sign, view: 'standard' });
  }, [dispatch]);

  /** Pane zoom 1 on both pages (fit and actual-size presets). */
  const resetPostZoom = useCallback(() => {
    dispatch({ type: 'resetScale', view: 'standard' });
  }, [dispatch]);

  // Mode changes deliberately keep calibration. Only explicit resets and the fit/actual-size
  // presets change it.

  return useMemo(() => ({
    primaryTransform: primaryViewTransform,
    compareTransform: compareViewTransform,
    viewTransforms,
    pageTransforms,
    dispatchCompareTransform: dispatchForView,
    postZoomLeft: primaryViewTransform.scale,
    postZoomRight: compareViewTransform.scale,
    bumpPostZoomLeft,
    bumpPostZoomRight,
    resetPostZoom,
  }), [
    bumpPostZoomLeft, bumpPostZoomRight, compareViewTransform, dispatchForView, pageTransforms,
    primaryViewTransform, resetPostZoom, viewTransforms,
  ]);
}
