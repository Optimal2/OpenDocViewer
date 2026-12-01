// File: src/hooks/usePresence.js
/**
 * Keeps something mounted for a moment after it is hidden, so that it can be animated out.
 *
 * `shown` is the caller's own state and takes effect at once for everything except the markup:
 * `mounted` stays true for `leaveMs` after `shown` turns false, and `leaving` is true during that
 * time (the caller styles it and makes it inert). Showing again while leaving cancels the wait.
 *
 * Nothing lingers when the user asks for reduced motion, or where the preference cannot be read
 * (no `matchMedia`, as in jsdom): `mounted` then simply follows `shown`.
 */
import { useEffect, useState } from 'react';

/** @returns {boolean} true when leaving should not be animated. */
function skipsMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return true;
  }
}

/**
 * @param {boolean} shown
 * @param {number} leaveMs How long the leaving animation takes.
 * @returns {{ mounted: boolean, leaving: boolean }}
 */
export default function usePresence(shown, leaveMs) {
  const [state, setState] = useState({ shown: !!shown, leaving: false });
  let current = state;
  if (state.shown !== !!shown) {
    // Derived from the prop during render, so there is no render in which it is unmounted and
    // then mounted again.
    current = { shown: !!shown, leaving: !shown && leaveMs > 0 && !skipsMotion() };
    setState(current);
  }

  useEffect(() => {
    if (!current.leaving) return undefined;
    const timer = window.setTimeout(() => {
      setState((latest) => (latest.leaving ? { shown: latest.shown, leaving: false } : latest));
    }, leaveMs);
    return () => window.clearTimeout(timer);
  }, [current.leaving, leaveMs]);

  return { mounted: current.shown || current.leaving, leaving: current.leaving };
}
