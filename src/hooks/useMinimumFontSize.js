// File: src/hooks/useMinimumFontSize.js
/**
 * The smallest font size the browser lays text out at (utils/ocrTextLayout.js,
 * measureMinimumFontSize), kept current for a component that has to size invisible text exactly:
 * the OCR text layer. 0 when the browser enforces none, which is the usual case.
 *
 * The value is measured once per device pixel ratio and shared by every component that asks
 * (one layer per page). Zooming the page changes the ratio and fires `resize`, and zooming out
 * is one of the two things that raise the minimum, so the hook measures again then. A change of
 * the browser's own "minimum font size" setting changes nothing the page can listen for: it is
 * picked up at the next zoom, resize or reload.
 */
import { useEffect, useState } from 'react';
import { measureMinimumFontSize } from '../utils/ocrTextLayout.js';

/** @type {{ ratio: number, value: number }|null} */
let cached = null;

/** @returns {number} */
function currentRatio() {
  const ratio = typeof window !== 'undefined' ? Number(window.devicePixelRatio) : 1;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
}

/**
 * The minimum font size for the current device pixel ratio, measured at most once per ratio.
 *
 * @returns {number}  CSS px; 0 for none.
 */
export function getMinimumFontSize() {
  const ratio = currentRatio();
  if (!cached || cached.ratio !== ratio) cached = { ratio, value: measureMinimumFontSize() };
  return cached.value;
}

/** Forget the measured value (tests). */
export function resetMinimumFontSizeCache() {
  cached = null;
}

/**
 * @returns {number}  CSS px; 0 for none. Re-rendered when a zoom or resize changes it.
 */
export default function useMinimumFontSize() {
  const [minimum, setMinimum] = useState(getMinimumFontSize);
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const update = () => setMinimum(getMinimumFontSize());
    // Measured in the first render already; again here in case the ratio changed in between.
    update();
    window.addEventListener('resize', update);
    return () => { window.removeEventListener('resize', update); };
  }, []);
  return minimum;
}
