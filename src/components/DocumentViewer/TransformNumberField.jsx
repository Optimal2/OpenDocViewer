// File: src/components/DocumentViewer/TransformNumberField.jsx
/**
 * File: src/components/DocumentViewer/TransformNumberField.jsx
 *
 * The number field and the reset button of the adjustment controls: the layer cards of the
 * overlay and curtain views (CompareLayerPanel.jsx) and the floating image panel
 * (ImageAdjustPanel.jsx).
 *
 * The field accepts both decimal comma and point. Enter or blur commits, Escape reverts what
 * was typed, and ArrowUp/ArrowDown step (Shift: ten steps), from the typed number when there is
 * one. Text that is not a number is refused: the field is flagged and keeps its value. A field
 * that was not typed in follows its value, also while it has focus, and commits nothing, so the
 * stored value is never rounded to the decimals shown.
 *
 * The unit stands after the input and an optional prefix (the X of an offset) before it. Both
 * are decoration: the input is named by its label. Where they stand, beside the field or
 * inside its frame, is the stylesheet's choice (`is-inset` in a layer card, layout.css).
 *
 * @component
 */

import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { formatTransformNumber, parseLocaleNumber } from '../../utils/compareTransform.js';

/**
 * Numeric text field with locale-aware parsing; keeps a draft while it is being typed in.
 *
 * @param {Object} props
 * @param {number} props.value
 * @param {number} props.decimals
 * @param {string} props.language
 * @param {string} props.label
 * @param {string} props.unit
 * @param {string=} props.prefix Shown before the value, for example the axis of an offset.
 * @param {number} props.step
 * @param {number=} props.min
 * @param {number=} props.max
 * @param {string} props.invalidMessage
 * @param {string} props.className
 * @param {function(number): void} props.onCommit
 * @param {function(number): void} props.onStep
 * @param {function(number, number): void=} props.onStepFrom Called instead of `onStep` when a number
 *   has been typed, with that number and the key's own step. For a value that goes round, whose
 *   typed number must be brought into range before the step is limited.
 * @returns {React.ReactElement}
 */
function TransformNumberField({
  value, decimals, language, label, unit, prefix, step, min, max, invalidMessage, className, onCommit, onStep, onStepFrom,
}) {
  const formatted = formatTransformNumber(value, decimals, language);
  const [draft, setDraft] = useState(formatted);
  // True from the first typed character until the text is committed or dropped; focus alone is not editing.
  const [editing, setEditing] = useState(false);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (!editing) setDraft(formatted);
  }, [editing, formatted]);

  const commit = useCallback(() => {
    // An untouched field must not round the stored value to the displayed decimals.
    if (!editing || draft === formatted) {
      setInvalid(false);
      return;
    }
    const parsed = parseLocaleNumber(draft);
    if (Number.isNaN(parsed)) {
      setInvalid(true);
      setDraft(formatted);
      return;
    }
    setInvalid(false);
    onCommit(parsed);
  }, [draft, editing, formatted, onCommit]);

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
      setEditing(false);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setInvalid(false);
      setDraft(formatted);
      setEditing(false);
      return;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const sign = event.key === 'ArrowUp' ? 1 : -1;
      const delta = sign * step * (event.shiftKey ? 10 : 1);
      // The caller steps from the stored value, so a typed number is added as its distance from
      // it: the caller's own limits and rounding then apply to the whole step.
      const typed = editing && draft !== formatted ? parseLocaleNumber(draft) : Number.NaN;
      setInvalid(false);
      setEditing(false);
      if (Number.isNaN(typed)) onStep(delta);
      else if (onStepFrom) onStepFrom(typed, delta);
      else onStep(typed - value + delta);
    }
  };

  return (
    <span className={`compare-transform-field ${className}`}>
      {prefix ? <span className="compare-transform-prefix" aria-hidden="true">{prefix}</span> : null}
      <input
        type="text"
        inputMode="decimal"
        role="spinbutton"
        className={invalid ? 'is-invalid' : ''}
        value={draft}
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={`${formatted} ${unit}`.trim()}
        aria-invalid={invalid || undefined}
        title={invalid ? invalidMessage : label}
        spellCheck={false}
        autoComplete="off"
        onFocus={(event) => { event.target.select(); }}
        onChange={(event) => { setEditing(true); setDraft(event.target.value); }}
        onBlur={() => { commit(); setEditing(false); }}
        onKeyDown={handleKeyDown}
      />
      {unit ? <span className="compare-transform-unit" aria-hidden="true">{unit}</span> : null}
    </span>
  );
}

TransformNumberField.propTypes = {
  value: PropTypes.number.isRequired,
  decimals: PropTypes.number.isRequired,
  language: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  unit: PropTypes.string,
  prefix: PropTypes.string,
  step: PropTypes.number.isRequired,
  min: PropTypes.number,
  max: PropTypes.number,
  invalidMessage: PropTypes.string.isRequired,
  className: PropTypes.string,
  onCommit: PropTypes.func.isRequired,
  onStep: PropTypes.func.isRequired,
  onStepFrom: PropTypes.func,
};

/**
 * Icon-only reset, named by its tooltip and accessible name.
 *
 * @param {Object} props
 * @param {string} props.label Tooltip and accessible name; says what is reset.
 * @param {boolean} props.disabled Nothing to clear.
 * @param {function(): void} props.onClick
 * @param {string=} props.className Added to the button's own classes.
 * @param {string=} props.name What the button resets, as `data-odv-reset`.
 * @returns {React.ReactElement}
 */
function ResetButton({ label, disabled, onClick, className, name }) {
  return (
    <button
      type="button"
      className={className ? `odv-btn icon ${className}` : 'odv-btn icon'}
      data-odv-reset={name}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="material-icons" aria-hidden="true">restart_alt</span>
    </button>
  );
}

ResetButton.propTypes = {
  label: PropTypes.string.isRequired,
  disabled: PropTypes.bool.isRequired,
  onClick: PropTypes.func.isRequired,
  className: PropTypes.string,
  name: PropTypes.string,
};

export { ResetButton };

export default TransformNumberField;
