// File: src/components/DocumentViewer/AdjustSlider.jsx
/**
 * File: src/components/DocumentViewer/AdjustSlider.jsx
 *
 * The slider of an image adjustment: the Color tab of a layer card (CompareLayerPanel.jsx) and
 * the floating image panel (ImageAdjustPanel.jsx). The overlay view's slider between its two
 * layers is the same one (CompareOverlayView.jsx): its neutral value is the even blend.
 *
 * It is the browser's own slider with two things added for a value that has a neutral one
 * inside its range (brightness and contrast, 100 of 0 to 200):
 *
 * - A mark on the track where the neutral value lies, so that the slider shows where
 *   "unchanged" is and to which side the value has been taken. The mark lies behind the slider,
 *   which covers it with its thumb when the value is the neutral one.
 * - A slight pull: a value dragged to within a couple of pixels of the mark becomes the neutral
 *   one (utils/neutralSnap.js), so it is found again without letting go of the slider. Only the
 *   pointer is pulled. The arrow keys step through every value: a pull there would hold the
 *   value at the mark, where no step could leave it.
 *
 * A value with its neutral one at an end of the range (grayscale, 0) has neither: the slider
 * stops there by itself.
 *
 * @component
 */

import React, { useCallback, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { hasInnerNeutral, neutralFraction, snapToNeutral } from '../../utils/neutralSnap.js';

/**
 * @param {Object} props
 * @param {number} props.value
 * @param {number=} props.min
 * @param {number} props.max
 * @param {number=} props.step
 * @param {number=} props.neutral The value that leaves the image unchanged.
 * @param {string} props.label Accessible name.
 * @param {string=} props.valueText Accessible value, for example "130 %".
 * @param {function(number): void} props.onChange
 * @param {Object=} props.inputRef Ref to the slider itself.
 * @param {string=} props.className A class of the caller's for the slider itself.
 * @param {Function=} props.onKeyDown A key handler of the caller's on the slider itself.
 * @returns {React.ReactElement}
 */
export default function AdjustSlider({ value, min = 0, max, step = 1, neutral, label, valueText, onChange, inputRef, className, onKeyDown }) {
  // True from a press on the slider until the pointer is let go, wherever that happens.
  const draggingRef = useRef(false);
  const releaseRef = useRef(/** @type {?Function} */ (null));
  const marked = hasInnerNeutral(min, max, neutral);

  const endDrag = useCallback(() => {
    draggingRef.current = false;
    if (releaseRef.current) {
      releaseRef.current();
      releaseRef.current = null;
    }
  }, []);

  const beginDrag = useCallback(() => {
    endDrag();
    draggingRef.current = true;
    // The pointer may be let go outside the slider, so the release is heard on the window.
    const release = () => endDrag();
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    releaseRef.current = () => {
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
    };
  }, [endDrag]);

  useEffect(() => endDrag, [endDrag]);

  const handleChange = useCallback((event) => {
    const input = event.target;
    const dragged = Number(input.value);
    if (!draggingRef.current) {
      onChange(dragged);
      return;
    }
    const widthPx = typeof input.getBoundingClientRect === 'function' ? input.getBoundingClientRect().width : 0;
    onChange(snapToNeutral(dragged, { min, max, neutral, widthPx }));
  }, [max, min, neutral, onChange]);

  return (
    <span className="image-adjust-slider-wrap">
      {marked ? (
        <span
          className="image-adjust-slider-mark"
          aria-hidden="true"
          style={{ '--odv-slider-neutral': String(neutralFraction(min, max, neutral)) }}
        />
      ) : null}
      <input
        ref={inputRef}
        type="range"
        className={className ? `image-adjust-slider ${className}` : 'image-adjust-slider'}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={valueText}
        onPointerDown={beginDrag}
        onBlur={endDrag}
        onKeyDown={onKeyDown}
        onChange={handleChange}
      />
    </span>
  );
}

AdjustSlider.propTypes = {
  value: PropTypes.number.isRequired,
  min: PropTypes.number,
  max: PropTypes.number.isRequired,
  step: PropTypes.number,
  neutral: PropTypes.number,
  label: PropTypes.string.isRequired,
  valueText: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  inputRef: PropTypes.oneOfType([PropTypes.func, PropTypes.object]),
  className: PropTypes.string,
  onKeyDown: PropTypes.func,
};
