// File: src/components/DocumentViewer/hooks/usePaneImageAdjustments.js
/**
 * File: src/components/DocumentViewer/hooks/usePaneImageAdjustments.js
 *
 * Per-page image adjustments (brightness, contrast, grayscale, invert) and the resets that combine
 * them with the per-page compare transform (utils/compareTransform.js). Rotation is not stored
 * here: it lives in the transform, and useDocumentViewer derives the canvas quarter turn from it.
 *
 * An adjustment belongs to its page, not to the pane that shows it: the handlers take a pane as
 * their target and write the page that pane shows. While both panes show the same page they
 * show the same adjustment.
 *
 * The overlay and curtain views are the exception (`detached`): there the two layers are
 * adjusted apart also when both are the same page. Page B's layer then has a copy of the page's
 * adjustment, taken when the view opens and dropped when it closes; the page keeps what the
 * left layer (page A) has.
 *
 * Resets, per pane:
 * - `clearImageAdjustments(target)`  image only; the transform is kept ("Reset image").
 * - `resetPane(target)`              what the view on screen shows of the transform to neutral
 *                                    (the ordinary viewer's own zoom and rotation, or in the
 *                                    overlay and curtain views the alignment with its rotation;
 *                                    the quarter turn included) and image to neutral ("Reset
 *                                    all" in the panel). The other view's rotation is kept.
 * - `resetImageProperties(target)`   the main toolbar reset, and the reset of a pane's zone
 *                                    (`onResetShown`). In compare mode it is `resetPane`, so
 *                                    toolbar, zone and panel end in the same state; outside
 *                                    compare mode it is rotation 0 and image neutral, and the
 *                                    page's own zoom stays: that zoom is compare mode's, and with
 *                                    one page shown it is not on screen to be taken back.
 * - `restoreImageAdjustments(state)` both panes' stored image fields from a saved
 *                                    `{ primary, compare }` (the overlay view's "reset to compare").
 *
 * @module usePaneImageAdjustments
 */

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  normalizeGrayscale,
  normalizeInvert,
  pickStoredImageAdjustments,
} from '../../../utils/imageAdjustments.js';

/** Neutral per-page image adjustment state. */
export const DEFAULT_IMAGE_ADJUSTMENTS = Object.freeze({
  rotation: 0,
  brightness: 100,
  contrast: 100,
  grayscale: 0,
  invert: false,
});

/** The stored pages of a session without any. Never mutated. */
const EMPTY_PAGE_ADJUSTMENTS = new Map();

/**
 * @param {*} target
 * @returns {('primary'|'compare')}
 */
function normalizeTarget(target) {
  return target === 'compare' ? 'compare' : 'primary';
}

/**
 * @param {*} e  A `{ target: { value } }` event.
 * @returns {number} The value clamped to 0..200; 100 when it is not a number.
 */
function readPercent200(e) {
  const raw = Number(e && e.target ? e.target.value : undefined);
  return Number.isFinite(raw) ? Math.max(0, Math.min(200, raw)) : 100;
}

/**
 * @param {Object} options
 * @param {boolean} options.isComparing
 * @param {function(Object): void} options.dispatchCompareTransform compareTransformReducer dispatcher.
 * @param {(number|string|null)=} options.primaryKey Original primary page identity.
 * @param {(number|string|null)=} options.compareKey Original secondary page identity.
 * @param {*=} options.sessionKey Bundle identity; replacing it discards saved image adjustments.
 * @param {boolean=} options.detached True while the overlay or curtain view is open.
 */
export function usePaneImageAdjustments({ isComparing, dispatchCompareTransform, primaryKey = 'primary', compareKey = 'compare', sessionKey, detached = false }) {
  const [stored, setStored] = useState(() => ({ sessionKey, pages: new Map() }));
  useLayoutEffect(() => {
    if (stored.sessionKey === sessionKey) return;
    setStored({ sessionKey, pages: new Map() });
  }, [sessionKey, stored.sessionKey]);
  // The session's stored pages, also for the surfaces away from the large view (utils/pageEdits.js).
  const pageImageAdjustments = stored.sessionKey === sessionKey ? stored.pages : EMPTY_PAGE_ADJUSTMENTS;
  const primaryImageAdjustments = pageImageAdjustments.get(primaryKey) || DEFAULT_IMAGE_ADJUSTMENTS;
  const pageCompareAdjustments = pageImageAdjustments.get(compareKey) || DEFAULT_IMAGE_ADJUSTMENTS;
  // Detached and the same page in both: the right pane's adjustment is a copy of its own.
  const isDetached = !!detached && primaryKey === compareKey;
  const [copy, setCopy] = useState(/** @type {(null|{ sessionKey:*, key:*, value:Object })} */ (null));
  const liveCopy = isDetached && copy && copy.sessionKey === sessionKey && copy.key === compareKey ? copy.value : null;
  const compareImageAdjustments = liveCopy || pageCompareAdjustments;
  const compareAdjustmentsRef = useRef(compareImageAdjustments);
  compareAdjustmentsRef.current = compareImageAdjustments;
  useLayoutEffect(() => {
    // Taken when the detached stretch begins, so a later change to page A leaves the copy alone.
    if (isDetached && !liveCopy) setCopy({ sessionKey, key: compareKey, value: pageCompareAdjustments });
    else if (!isDetached && copy) setCopy(null);
  }, [compareKey, copy, isDetached, liveCopy, pageCompareAdjustments, sessionKey]);
  const updatePane = useCallback((pane, update) => {
    if (pane === 'compare' && isDetached) {
      setCopy((previous) => {
        const base = previous && previous.sessionKey === sessionKey && previous.key === compareKey
          ? previous.value
          : compareAdjustmentsRef.current;
        return { sessionKey, key: compareKey, value: update(base) };
      });
      return;
    }
    const key = pane === 'compare' ? compareKey : primaryKey;
    setStored((previous) => {
      const current = previous.sessionKey === sessionKey ? previous : { sessionKey, pages: new Map() };
      const pages = new Map(current.pages);
      pages.set(key, update(pages.get(key) || DEFAULT_IMAGE_ADJUSTMENTS));
      return { ...current, pages };
    });
  }, [compareKey, isDetached, primaryKey, sessionKey]);

  /** @param {*} target @param {Object} patch */
  const patchPane = useCallback((target, patch) => {
    const update = (state) => ({ ...state, ...patch });
    updatePane(normalizeTarget(target), update);
  }, [updatePane]);

  /** @param {{target:{value:*}}} e */
  const handleBrightnessChange = useCallback((e, target = 'primary') => {
    patchPane(target, { brightness: readPercent200(e) });
  }, [patchPane]);

  /** @param {{target:{value:*}}} e */
  const handleContrastChange = useCallback((e, target = 'primary') => {
    patchPane(target, { contrast: readPercent200(e) });
  }, [patchPane]);

  /** @param {{target:{value:*}}} e */
  const handleGrayscaleChange = useCallback((e, target = 'primary') => {
    patchPane(target, { grayscale: normalizeGrayscale(e && e.target ? e.target.value : undefined) });
  }, [patchPane]);

  /**
   * Accepts a checkbox event (`target.checked`), a `{ target: { value } }` event or a plain value.
   * @param {*} e
   */
  const handleInvertChange = useCallback((e, target = 'primary') => {
    const source = e && e.target ? e.target : null;
    const readsChecked = source && (source.type === 'checkbox' || !('value' in source));
    const raw = source ? (readsChecked ? source.checked : source.value) : e;
    patchPane(target, { invert: normalizeInvert(raw) });
  }, [patchPane]);

  /** Image only; the transform is kept. */
  const clearImageAdjustments = useCallback((target = 'primary') => {
    updatePane(normalizeTarget(target), () => DEFAULT_IMAGE_ADJUSTMENTS);
  }, [updatePane]);

  /**
   * Restore both panes' stored image fields (brightness, contrast, grayscale, invert) from a saved
   * `{ primary, compare }`; the transform, and with it the quarter turn, is not touched.
   * @param {({ primary:Object, compare:Object }|null|undefined)} state
   */
  const restoreImageAdjustments = useCallback((state) => {
    if (!state) return;
    updatePane('primary', (current) => ({ ...current, ...pickStoredImageAdjustments(state.primary) }));
    updatePane('compare', (current) => ({ ...current, ...pickStoredImageAdjustments(state.compare) }));
  }, [updatePane]);

  /** Everything for one pane: identity transform (no quarter turn either) and neutral image. */
  const resetPane = useCallback((target = 'primary') => {
    const normalizedTarget = normalizeTarget(target);
    dispatchCompareTransform({ type: 'reset', target: normalizedTarget });
    clearImageAdjustments(normalizedTarget);
  }, [clearImageAdjustments, dispatchCompareTransform]);

  /** The main toolbar reset: `resetPane` in compare mode, its earlier scope otherwise. */
  const resetImageProperties = useCallback((target = 'primary') => {
    const normalizedTarget = normalizeTarget(target);
    if (isComparing) {
      resetPane(normalizedTarget);
      return;
    }
    dispatchCompareTransform({ type: 'set', target: normalizedTarget, transform: { rotation: 0 } });
    clearImageAdjustments(normalizedTarget);
  }, [clearImageAdjustments, dispatchCompareTransform, isComparing, resetPane]);

  // What the layer cards and the image panel call; one object keeps their props short.
  const compareImageHandlers = useMemo(() => ({
    onBrightnessChange: handleBrightnessChange,
    onContrastChange: handleContrastChange,
    onGrayscaleChange: handleGrayscaleChange,
    onInvertChange: handleInvertChange,
    onResetImage: clearImageAdjustments,
    onResetPane: resetPane,
    onResetShown: resetImageProperties,
  }), [
    clearImageAdjustments,
    handleBrightnessChange,
    handleContrastChange,
    handleGrayscaleChange,
    handleInvertChange,
    resetImageProperties,
    resetPane,
  ]);

  return {
    primaryImageAdjustments,
    compareImageAdjustments,
    pageImageAdjustments,
    handleBrightnessChange,
    handleContrastChange,
    handleGrayscaleChange,
    handleInvertChange,
    clearImageAdjustments,
    resetPane,
    resetImageProperties,
    restoreImageAdjustments,
    compareImageHandlers,
  };
}
