// File: src/components/DocumentViewer/TransformNumberField.jsx
/**
 * File: src/components/DocumentViewer/TransformNumberField.jsx
 *
 * The number field and the reset button of the adjustment controls: the layer cards of the
 * overlay and curtain views (CompareLayerPanel.jsx) and the floating image panel
 * (ImageAdjustPanel.jsx).
 *
 * The field accepts both decimal comma and point. Enter or blur commits, Escape reverts what
 * was typed, and ArrowUp/ArrowDown step (Shift: ten steps). Text that is not a number is
 * refused: the field is flagged and keeps its value. A field that was not edited commits
 * nothing, so the stored value is never rounded to the decimals shown.
 *
 * @component
 */

import React, { useCallback, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { formatTransformNumber, parseLocaleNumber } from '../../utils/compareTransform.js';

/**
 * Numeric text field with locale-aware parsing; keeps a draft while focused.
 *
 * @param {Object} props
 * @param {number} props.value
 * @param {number} props.decimals
 * @param {string} props.language
 * @param {string} props.label
 * @param {string} props.unit
 * @param {number} props.step
 * @param {number=} props.min
 * @param {number=} props.max
 * @param {string} props.invalidMessage
 * @param {string} props.className
 * @param {string=} props.icon Material icon shown before the field (decorative).
 * @param {function(number): void} props.onCommit
 * @param {function(number): void} props.onStep
 * @returns {React.ReactElement}
 */
function TransformNumberField({
  value, decimals, language, label, unit, step, min, max, invalidMessage, className, icon, onCommit, onStep,
}) {
  const formatted = formatTransformNumber(value, decimals, language);
  const [draft, setDraft] = useState(formatted);
  const [editing, setEditing] = useState(false);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (!editing) setDraft(formatted);
  }, [editing, formatted]);

  const commit = useCallback(() => {
    // An untouched field must not round the stored value to the displayed decimals.
    if (draft === formatted) {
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
  }, [draft, formatted, onCommit]);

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
      setEditing(false);
      onStep(sign * step * (event.shiftKey ? 10 : 1));
    }
  };

  return (
    <span className={`compare-transform-field ${className}`}>
      {icon ? <span className="material-icons compare-transform-field-icon" aria-hidden="true">{icon}</span> : null}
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
        onFocus={(event) => { setEditing(true); event.target.select(); }}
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
  step: PropTypes.number.isRequired,
  min: PropTypes.number,
  max: PropTypes.number,
  invalidMessage: PropTypes.string.isRequired,
  className: PropTypes.string,
  icon: PropTypes.string,
  onCommit: PropTypes.func.isRequired,
  onStep: PropTypes.func.isRequired,
};

/**
 * Icon-only reset, named by its tooltip and accessible name.
 *
 * @param {Object} props
 * @param {string} props.label Tooltip and accessible name; says what is reset.
 * @param {boolean} props.disabled Nothing to clear.
 * @param {function(): void} props.onClick
 * @returns {React.ReactElement}
 */
function ResetButton({ label, disabled, onClick }) {
  return (
    <button
      type="button"
      className="odv-btn icon compare-transform-reset"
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
};

export { ResetButton };

export default TransformNumberField;
