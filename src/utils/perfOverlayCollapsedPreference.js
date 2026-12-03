/** Browser-local preference for the optional performance overlay. */
export const PERF_OVERLAY_COLLAPSED_STORAGE_KEY = 'ODV_PERF_OVERLAY_COLLAPSED';

/**
 * Read the saved preference, defaulting to expanded if storage is unavailable.
 * @returns {boolean}
 */
export function readPerfOverlayCollapsed() {
  try {
    return window.localStorage.getItem(PERF_OVERLAY_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Save the preference and return the collapsed state to use.
 * @param {boolean} collapsed
 * @returns {boolean} The requested state on success, or expanded on failure.
 */
export function storePerfOverlayCollapsed(collapsed) {
  try {
    window.localStorage.setItem(PERF_OVERLAY_COLLAPSED_STORAGE_KEY, String(collapsed));
    return collapsed;
  } catch {
    return false;
  }
}
