// File: src/components/DocumentToolbar/CustomFitSizeFields.jsx
/**
 * The limits of the "Custom size" fit (the 1:X button): the largest share of the window width,
 * of the window height and of the page's actual size the page may take. They are a setting of
 * the viewer, kept in the viewer preferences, and are edited in the settings dialog
 * (SettingsOverlayDialog.jsx).
 *
 * Only the window-width factor shows by default. The window-height and actual-size factors sit
 * behind an "Advanced" disclosure that starts collapsed every time the fields are mounted, also
 * when the user has stored values in them (operator decision 2026-09-10).
 *
 * A field applies on blur and on Enter. An empty field means "use the installation's value";
 * it shows the unit alone, as its placeholder, so that it reads as a percentage like a filled one.
 * Escape is the dialog's: it closes the settings and drops a typed value that was not applied.
 */

import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';

const CUSTOM_SIZE_FIELDS = Object.freeze([
  {
    key: 'widthFactorPercent',
    id: 'odv-custom-fit-width-factor',
    max: 100,
    labelKey: 'toolbar.fitCustomWidthFactor.widthLabel',
    defaultLabel: 'Window width',
    advanced: false,
  },
  {
    key: 'heightFactorPercent',
    id: 'odv-custom-fit-height-factor',
    max: 500,
    labelKey: 'toolbar.fitCustomWidthFactor.heightLabel',
    defaultLabel: 'Window height',
    advanced: true,
  },
  {
    key: 'actualSizeFactorPercent',
    id: 'odv-custom-fit-actual-size-factor',
    max: 200,
    labelKey: 'toolbar.fitCustomWidthFactor.actualSizeLabel',
    defaultLabel: 'Actual size',
    advanced: true,
  },
]);

/** Fields shown by default (window width) vs. behind the "Advanced" disclosure (height, actual size). */
const BASIC_CUSTOM_SIZE_FIELDS = Object.freeze(CUSTOM_SIZE_FIELDS.filter((field) => !field.advanced));
const ADVANCED_CUSTOM_SIZE_FIELDS = Object.freeze(CUSTOM_SIZE_FIELDS.filter((field) => field.advanced));
const ADVANCED_CUSTOM_SIZE_PANEL_ID = 'odv-custom-fit-advanced-fields';

function getCustomSizeField(key) {
  return CUSTOM_SIZE_FIELDS.find((field) => field.key === key) || CUSTOM_SIZE_FIELDS[0];
}

function clampFactorPercent(n, max = 100) {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return null;
  if (v <= 0) return null;
  const safeMax = Math.max(1, Math.round(Number(max)) || 100);
  return Math.max(1, Math.min(safeMax, v));
}

function getOptionalFactorDraft(value, max = 100) {
  const next = clampFactorPercent(value, max);
  return next == null ? '' : String(next);
}

function draftFromLimits(limits) {
  return {
    widthFactorPercent: getOptionalFactorDraft(limits?.widthFactorPercent, 100),
    heightFactorPercent: getOptionalFactorDraft(limits?.heightFactorPercent, 500),
    actualSizeFactorPercent: getOptionalFactorDraft(limits?.actualSizeFactorPercent, 200),
  };
}

/**
 * @param {Object} props
 * @param {{ widthFactorPercent:(number|null), heightFactorPercent:(number|null), actualSizeFactorPercent:(number|null) }=} props.userCustomFitSizeLimits
 * @param {function(number):void=} props.onCustomFitWidthFactorChange
 * @param {function({ widthFactorPercent:*, heightFactorPercent:*, actualSizeFactorPercent:* }):void=} props.onCustomFitSizeLimitsChange
 * @returns {JSX.Element}
 */
const CustomFitSizeFields = ({
  userCustomFitSizeLimits = null,
  onCustomFitWidthFactorChange,
  onCustomFitSizeLimitsChange,
}) => {
  const { t } = useTranslation('common');
  const [draft, setDraft] = useState(() => draftFromLimits(userCustomFitSizeLimits));
  const [focusedField, setFocusedField] = useState(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const storedWidth = userCustomFitSizeLimits?.widthFactorPercent;
  const storedHeight = userCustomFitSizeLimits?.heightFactorPercent;
  const storedActualSize = userCustomFitSizeLimits?.actualSizeFactorPercent;
  useEffect(() => {
    setDraft(draftFromLimits({
      widthFactorPercent: storedWidth,
      heightFactorPercent: storedHeight,
      actualSizeFactorPercent: storedActualSize,
    }));
  }, [storedActualSize, storedHeight, storedWidth]);

  function parseFieldDraft(key, value) {
    if (value == null || String(value).trim() === '') return null;
    return clampFactorPercent(value, getCustomSizeField(key).max);
  }

  function applyDraft() {
    const next = {
      widthFactorPercent: parseFieldDraft('widthFactorPercent', draft.widthFactorPercent),
      heightFactorPercent: parseFieldDraft('heightFactorPercent', draft.heightFactorPercent),
      actualSizeFactorPercent: parseFieldDraft('actualSizeFactorPercent', draft.actualSizeFactorPercent),
    };
    setDraft(draftFromLimits(next));
    setFocusedField(null);

    if (typeof onCustomFitSizeLimitsChange === 'function') {
      onCustomFitSizeLimitsChange(next);
    } else if (next.widthFactorPercent != null) {
      onCustomFitWidthFactorChange?.(next.widthFactorPercent);
    }
  }

  function displayValue(key) {
    const value = draft[key];
    if (focusedField === key || String(value || '').trim() === '') return value;
    return `${value}%`;
  }

  const renderField = (field) => (
    <div className="odv-settings-number-row" key={field.key}>
      <label htmlFor={field.id}>{t(field.labelKey, { defaultValue: field.defaultLabel })}</label>
      <input
        id={field.id}
        type="text"
        inputMode="numeric"
        pattern="[0-9%]*"
        role="spinbutton"
        aria-valuemin={0}
        aria-valuemax={field.max}
        aria-valuenow={draft[field.key] === '' ? undefined : Number(draft[field.key])}
        aria-valuetext={draft[field.key] === '' ? undefined : `${draft[field.key]}%`}
        placeholder="%"
        value={displayValue(field.key)}
        onChange={(event) => {
          const digits = String(event.target.value || '').replace(/\D/g, '');
          setDraft((current) => ({ ...current, [field.key]: digits }));
        }}
        onFocus={(event) => {
          setFocusedField(field.key);
          event.currentTarget.select();
        }}
        onBlur={applyDraft}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          applyDraft();
        }}
      />
    </div>
  );

  return (
    <div className="odv-settings-number-fields">
      {BASIC_CUSTOM_SIZE_FIELDS.map(renderField)}
      <button
        type="button"
        className="odv-settings-disclosure"
        aria-expanded={advancedOpen}
        aria-controls={ADVANCED_CUSTOM_SIZE_PANEL_ID}
        onClick={() => setAdvancedOpen((current) => !current)}
      >
        <span className="material-icons" aria-hidden="true">
          {advancedOpen ? 'expand_less' : 'expand_more'}
        </span>
        {t('toolbar.fitCustomWidthFactor.advancedLabel', { defaultValue: 'Advanced' })}
      </button>
      {advancedOpen ? (
        <div id={ADVANCED_CUSTOM_SIZE_PANEL_ID} className="odv-settings-number-fields">
          {ADVANCED_CUSTOM_SIZE_FIELDS.map(renderField)}
        </div>
      ) : null}
    </div>
  );
};

CustomFitSizeFields.propTypes = {
  userCustomFitSizeLimits: PropTypes.shape({
    widthFactorPercent: PropTypes.number,
    heightFactorPercent: PropTypes.number,
    actualSizeFactorPercent: PropTypes.number,
  }),
  onCustomFitWidthFactorChange: PropTypes.func,
  onCustomFitSizeLimitsChange: PropTypes.func,
};

export default CustomFitSizeFields;
