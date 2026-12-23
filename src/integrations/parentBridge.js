// File: src/integrations/parentBridge.js
/**
 * File: src/integrations/parentBridge.js
 *
 * Same-origin parent-window bootstrap adapter.
 *
 * Responsibilities:
 * - detect whether the viewer is hosted inside a same-origin parent frame
 * - read one of the supported parent bootstrap surfaces
 * - clone the data safely so downstream code does not depend on live parent objects
 *
 * Cross-origin access is intentionally treated as unavailable rather than exceptional.
 */

/**
 * Result object when data is obtained from a same-origin parent.
 * @typedef {Object} ParentBootstrapResult
 * @property {('parent'|'opener')} source
 * @property {*} data
 */

/**
 * Try to obtain a same-origin parent window reference.
 * Returns null if:
 *   - There is no parent (top-level window), or
 *   - The parent is cross-origin (any property access throws).
 *
 * @returns {(Window|null)}
 */
function getSameOriginParent() {
  try {
    if (typeof window === 'undefined') return null;
    if (window.parent && window.parent !== window) {
      // Accessing .location.href on a cross-origin parent will throw a DOMException.
      // If this line does not throw, we can safely treat the parent as same-origin.
      void window.parent.location.href;
      return window.parent;
    }
  } catch {
    // cross-origin access denied
  }
  return null;
}

/**
 * Try to obtain a same-origin opener window reference.
 * Returns null when the viewer was opened with noopener, from another origin,
 * or without an opener.
 *
 * @returns {(Window|null)}
 */
function getSameOriginOpener() {
  try {
    if (typeof window === 'undefined') return null;
    if (window.opener && window.opener !== window) {
      void window.opener.location.href;
      return window.opener;
    }
  } catch {
    // cross-origin access denied
  }
  return null;
}

/**
 * Perform a safe, structured clone of serializable data.
 * Falls back to a JSON round-trip when structuredClone is unavailable or refuses the object, as it
 * does when a member is a function. The round-trip drops such members and keeps the rest.
 *
 * @template T
 * @param {T} obj
 * @returns {(T|null)}
 */
function safeClone(obj) {
  try {
    if (typeof structuredClone === 'function') return structuredClone(obj);
  } catch {
    // not cloneable as it is: try the round-trip
  }
  try {
    return JSON.parse(JSON.stringify(obj)); // drops functions / non-serializables
  } catch {
    return null;
  }
}

/**
 * Decode a base64-encoded Unicode string into text (handles UTF-8).
 *
 * @param {string} str
 * @returns {(string|null)}
 */
function b64DecodeUnicode(str) {
  try {
    const bin = atob(str);
    const pct = Array.prototype.map
      .call(bin, (c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('');
    return decodeURIComponent(pct);
  } catch {
    return null;
  }
}

/**
 * Attempt to read a bootstrap object from a same-origin related window.
 *
 * @param {(Window|null)} candidate
 * @param {('parent'|'opener')} source
 * @returns {(ParentBootstrapResult|null)}
 */
function readFromWindow(candidate, source) {
  if (!candidate) return null;

  // 1) Preferred generic surface
  try {
    if (candidate.ODV_BOOTSTRAP && typeof candidate.ODV_BOOTSTRAP === 'object') {
      const clone = safeClone(candidate.ODV_BOOTSTRAP);
      if (clone) return { source, data: clone };
    }
  } catch {
    // ignore and continue probing
  }

  // 2a) Legacy: base64 JSON
  try {
    if (typeof candidate.modelRaw === 'string') {
      const json = b64DecodeUnicode(candidate.modelRaw);
      if (json) {
        try {
          const obj = JSON.parse(json);
          return { source, data: obj };
        } catch {
          // fall through
        }
      }
    }
  } catch {
    // ignore and continue probing
  }

  // 2b) Legacy: expanded object
  try {
    if (candidate.model && typeof candidate.model === 'object') {
      const clone = safeClone(candidate.model);
      if (clone) return { source, data: clone };
    }
  } catch {
    // ignore
  }

  return null;
}

/**
 * Attempt to read a bootstrap object from a same-origin parent.
 *
 * Priority:
 *   1) parent.ODV_BOOTSTRAP   (generic, recommended)
 *   2) parent.modelRaw/model  (legacy compatibility)
 *
 * @returns {(ParentBootstrapResult|null)}
 */
export function readFromParent() {
  return readFromWindow(getSameOriginParent(), 'parent');
}

/**
 * Attempt to read a bootstrap object from a same-origin opener.
 *
 * @returns {(ParentBootstrapResult|null)}
 */
export function readFromOpener() {
  return readFromWindow(getSameOriginOpener(), 'opener');
}

/**
 * Attempt to read a bootstrap object from a same-origin parent or opener.
 *
 * @returns {(ParentBootstrapResult|null)}
 */
export function readFromRelatedWindow() {
  return readFromParent() || readFromOpener();
}

export default { readFromParent, readFromOpener, readFromRelatedWindow };
