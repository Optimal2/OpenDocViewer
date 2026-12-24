// File: src/components/DocumentViewer/hooks/useViewerZoomEffects.js
/**
 * Zoom, resize, wheel, print-shortcut, and initial-fit effects for DocumentViewer.
 *
 * @module useViewerZoomEffects
 */

import { useEffect, useRef } from 'react';
import logger from '../../../logging/systemLogger.js';

/**
 * The container element watched for size changes, its observer and the current resize handler.
 * @typedef {Object} ContainerWatch
 * @property {HTMLElement|null} element
 * @property {ResizeObserver|null} observer
 * @property {function(): void} onResize
 */

/**
 * @param {Object} args
 * @returns {void}
 */
export function useViewerZoomEffects({
  zoom,
  zoomState,
  setZoomState,
  documentRenderRef,
  viewerContainerRef,
  imageRotationKey,
  isComparing,
  thumbnailWidth,
  pageNumber,
  zoomIn,
  zoomOut,
  onOpenPrintDialog,
  printEnabled = true,
  interactionSuspended = false,
  keyboardPrintShortcutBehavior = 'browser',
  hasActiveModalDialog,
  isEditableTarget,
}) {
  const containerWatchRef = useRef(/** @type {ContainerWatch|null} */ (null));

  // Keep zoomState.scale in sync with numeric zoom.
  useEffect(() => {
    setZoomState((current) => {
      if (Number(current?.scale) === Number(zoom)) return current;
      return { ...current, scale: zoom };
    });
  }, [zoom, setZoomState]);

  // Sticky Fit recomputation on relevant changes.
  // Defer the DOM reads/writes to the next animation frame so fast key-repeat navigation does not
  // stack synchronous layout work in the middle of React state commits.
  useEffect(() => {
    const mode = zoomState.mode;
    if (mode !== 'FIT_PAGE' && mode !== 'FIT_WIDTH' && mode !== 'FIT_CUSTOM') return undefined;

    const ref = documentRenderRef.current;
    if (!ref) return undefined;

    const rafId = window.requestAnimationFrame(() => {
      try {
        if (mode === 'FIT_PAGE') ref.fitToScreen?.();
        else if (mode === 'FIT_WIDTH') ref.fitToWidth?.();
        else if (mode === 'FIT_CUSTOM') ref.fitToCustomWidth?.();
      } catch (error) {
        logger.warn('Sticky fit recomputation failed', {
          mode,
          pageNumber,
          error: String(error?.message || error),
        });
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [pageNumber, imageRotationKey, isComparing, thumbnailWidth, zoomState.mode, documentRenderRef]);

  // Re-fit on container resize (only in Fit modes). This effect owns the resize handling for the
  // current mode; the effect below connects it to the container element.
  useEffect(() => {
    let rafId = 0;
    const onResize = () => {
      const mode = zoomState.mode;
      if (mode !== 'FIT_PAGE' && mode !== 'FIT_WIDTH' && mode !== 'FIT_CUSTOM') return;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        try {
          if (mode === 'FIT_PAGE') documentRenderRef.current?.fitToScreen?.();
          else if (mode === 'FIT_WIDTH') documentRenderRef.current?.fitToWidth?.();
          else if (mode === 'FIT_CUSTOM') documentRenderRef.current?.fitToCustomWidth?.();
        } catch (error) {
          logger.warn('ResizeObserver fit recomputation failed', {
            mode,
            error: String(error?.message || error),
          });
        }
      });
    };

    /** @type {ContainerWatch} */
    const watch = { element: null, observer: null, onResize };
    containerWatchRef.current = watch;
    return () => {
      cancelAnimationFrame(rafId);
      watch.observer?.disconnect();
      containerWatchRef.current = null;
    };
  }, [zoomState.mode, documentRenderRef]);

  // The print selection, overlay and curtain views replace the container element while they are
  // open, and a ref change triggers no effect. The element is therefore compared after every render,
  // and the observer moves only when it is another one. Must stay after the effect above.
  useEffect(() => {
    const watch = containerWatchRef.current;
    const el = /** @type {HTMLElement|null} */ (viewerContainerRef.current);
    if (!watch || watch.element === el) return;

    watch.observer?.disconnect();
    watch.observer = el ? new ResizeObserver(watch.onResize) : null;
    watch.observer?.observe(el);
    watch.element = el;
  });

  // Global Ctrl/Cmd + wheel to zoom the document (never the browser page)
  useEffect(() => {
    /** @param {WheelEvent} e */
    const onWheelGlobal = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (hasActiveModalDialog()) return;
      if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;

      e.preventDefault();
      if (interactionSuspended) return;
      if (e.deltaY < 0) zoomIn();
      else if (e.deltaY > 0) zoomOut();
    };
    window.addEventListener('wheel', onWheelGlobal, { passive: false, capture: true });
    return () => { window.removeEventListener('wheel', onWheelGlobal, { capture: true }); };
  }, [hasActiveModalDialog, interactionSuspended, isEditableTarget, zoomIn, zoomOut]);

  // Config-driven Ctrl/Cmd+P handling.
  useEffect(() => {
    /** @param {KeyboardEvent} e */
    const onKeyDown = (e) => {
      const key = String(e.key || '').toLowerCase();
      if (key !== 'p') return;
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      // The press opened the print dialog, and an open dialog leaves the key to the browser: the
      // repeats of a held key must not go on to open the browser's own print dialog on top of it.
      if (e.repeat && keyboardPrintShortcutBehavior !== 'browser') {
        e.preventDefault();
        return;
      }
      if (hasActiveModalDialog()) return;
      if (interactionSuspended) {
        e.preventDefault();
        return;
      }
      if (!printEnabled) {
        e.preventDefault();
        return;
      }
      if (keyboardPrintShortcutBehavior === 'browser') return;

      e.preventDefault();
      if (keyboardPrintShortcutBehavior === 'dialog') {
        try { onOpenPrintDialog?.(); } catch {}
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => { window.removeEventListener('keydown', onKeyDown, true); };
  }, [hasActiveModalDialog, interactionSuspended, keyboardPrintShortcutBehavior, onOpenPrintDialog, printEnabled]);

  // Optional: apply the configured initial zoom mode after first mount if the renderer supports it.
  useEffect(() => {
    const mode = zoomState.mode;
    const t = setTimeout(() => {
      try {
        if (mode === 'FIT_WIDTH') documentRenderRef.current?.fitToWidth?.();
        else if (mode === 'FIT_CUSTOM') documentRenderRef.current?.fitToCustomWidth?.();
        else if (mode === 'FIT_PAGE') documentRenderRef.current?.fitToScreen?.();
      } catch {}
    }, 0);
    return () => { clearTimeout(t); };
  }, [documentRenderRef, zoomState.mode]);
}
