// File: src/components/DocumentToolbar/SettingsOverlayDialog.jsx
/**
 * The viewer's settings in one dialog, opened from the gear button at the end of the toolbar.
 *
 * It holds what the user sets once for the viewer, as opposed to what they do to the document in
 * front of them: interface language, reading language (only with read-aloud provided), theme,
 * toolbar button size, the default print scope, the default zoom and the limits of the
 * "Custom size" fit. Every one of them is kept in the viewer preferences
 * (utils/viewerPreferences.js) and applies at once; there is nothing to save.
 *
 * The settings are grouped in categories, a vertical tab list on the left. The dialog remembers
 * the category it was left on for as long as the toolbar stays mounted.
 *
 * "Installation default" is the choice of having no own value: the viewer then follows the
 * runtime configuration, also when the operator changes it later.
 *
 * The dialog is rendered into `document.body`, not inside the toolbar that opens it: the
 * toolbar's button and icon rules (`.toolbar button`, `.toolbar .material-icons`) would
 * otherwise restyle every control in it.
 */

import React, { useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import ThemeContext from '../../contexts/themeContext.js';
import ReadAloudContext from '../../contexts/readAloudContext.js';
import CustomFitSizeFields from './CustomFitSizeFields.jsx';

const SECTIONS = Object.freeze([
  { id: 'general', icon: 'tune', labelKey: 'settings.sections.general', defaultLabel: 'General' },
  { id: 'print', icon: 'print', labelKey: 'settings.sections.print', defaultLabel: 'Printing' },
  { id: 'view', icon: 'visibility', labelKey: 'settings.sections.view', defaultLabel: 'Viewing' },
]);

const THEME_MODES = Object.freeze(['system', 'normal', 'light', 'dark']);
const PRINT_MODES = Object.freeze(['active', 'all']);
const ZOOM_MODES = Object.freeze(['FIT_WIDTH', 'FIT_PAGE', 'ACTUAL_SIZE', 'FIT_CUSTOM']);
const FOCUSABLE_SELECTOR = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * @param {string} code
 * @param {function(string, Object=): string} t
 * @returns {string}
 */
function languageLabel(code, t) {
  if (code === 'sv') return t('toolbar.language.options.sv', { defaultValue: 'Svenska' });
  if (code === 'en') return t('toolbar.language.options.en', { defaultValue: 'English' });
  return String(code || '').toUpperCase();
}

/**
 * @param {string} mode
 * @param {function(string, Object=): string} t
 * @returns {string}
 */
function themeLabel(mode, t) {
  if (mode === 'dark') return t('toolbar.theme.options.dark', { defaultValue: 'Dark' });
  if (mode === 'light') return t('toolbar.theme.options.light', { defaultValue: 'Light' });
  if (mode === 'normal') return t('toolbar.theme.options.normal', { defaultValue: 'Normal' });
  return t('toolbar.theme.system', { defaultValue: 'System' });
}

/**
 * @param {string} mode
 * @param {function(string, Object=): string} t
 * @returns {string}
 */
function printModeLabel(mode, t) {
  return mode === 'all'
    ? t('printDialog.modes.all', { defaultValue: 'All pages' })
    : t('printDialog.modes.active', { defaultValue: 'Active page' });
}

/**
 * @param {string} mode
 * @param {function(string, Object=): string} t
 * @returns {string}
 */
function zoomModeLabel(mode, t) {
  if (mode === 'ACTUAL_SIZE') return t('toolbar.zoomDefault.modes.actual', { defaultValue: 'Actual size (1:1)' });
  if (mode === 'FIT_PAGE') return t('toolbar.zoomDefault.modes.fitPage', { defaultValue: 'Fit to screen' });
  if (mode === 'FIT_CUSTOM') return t('toolbar.zoomDefault.modes.fitCustom', { defaultValue: 'Custom size' });
  return t('toolbar.zoomDefault.modes.fitWidth', { defaultValue: 'Fit to width' });
}

/**
 * A row of mutually exclusive choices drawn as one segmented control. Native radio buttons, so
 * the arrow keys and the checked state come from the browser.
 *
 * @param {Object} props
 * @param {string} props.name
 * @param {string} props.label
 * @param {Array<{ value:string, label:string }>} props.options
 * @param {string} props.value
 * @param {function(string): void} props.onChange
 * @returns {JSX.Element}
 */
function SegmentedChoice({ name, label, options, value, onChange }) {
  const labelId = `${name}-label`;
  return (
    <div className="odv-settings-row">
      <span id={labelId} className="odv-settings-label">{label}</span>
      <div className="odv-settings-control">
        <div className="odv-settings-segments" role="radiogroup" aria-labelledby={labelId}>
          {options.map((option) => (
            <label key={option.value} className="odv-settings-segment">
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={option.value === value}
                onChange={() => onChange(option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

SegmentedChoice.propTypes = {
  name: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  options: PropTypes.arrayOf(PropTypes.shape({
    value: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
  })).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

/**
 * @param {Object} props
 * @param {boolean} props.isOpen
 * @param {function(): void} props.onClose
 * @param {{ current:(HTMLElement|null) }} [props.returnFocusRef] Gets the focus back on close.
 * @param {('active'|'all'|null)} [props.userPrintDefaultMode] The user's own default print scope.
 * @param {('active'|'all')} [props.configuredPrintDefaultMode] The installation's.
 * @param {function((string|null)): void} [props.onPrintDefaultModeChange] null: follow the installation.
 * @param {(string|null)} [props.userDefaultZoomMode] The user's own default zoom mode.
 * @param {string} [props.configuredDefaultZoomMode] The installation's.
 * @param {function((string|null)): void} [props.onDefaultZoomModeChange] null: follow the installation.
 * @param {Object} [props.userCustomFitSizeLimits]
 * @param {function(number): void} [props.onCustomFitWidthFactorChange]
 * @param {function(Object): void} [props.onCustomFitSizeLimitsChange]
 * @returns {(React.ReactElement|null)}
 */
export default function SettingsOverlayDialog({
  isOpen,
  onClose,
  returnFocusRef = undefined,
  userPrintDefaultMode = null,
  configuredPrintDefaultMode = 'active',
  onPrintDefaultModeChange,
  userDefaultZoomMode = null,
  configuredDefaultZoomMode = 'FIT_WIDTH',
  onDefaultZoomModeChange,
  userCustomFitSizeLimits = null,
  onCustomFitWidthFactorChange,
  onCustomFitSizeLimitsChange,
}) {
  const { t, i18n } = useTranslation('common');
  const theme = useContext(ThemeContext);
  const readAloud = useContext(ReadAloudContext);
  const dialogRef = useRef(/** @type {(HTMLDivElement|null)} */ (null));
  const wasOpenRef = useRef(false);
  const [activeSection, setActiveSection] = useState(SECTIONS[0].id);
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const tabId = (id) => `${baseId}-tab-${id}`;
  const panelId = (id) => `${baseId}-panel-${id}`;

  // Focus the dialog once per opening; on close the focus goes back to the gear button.
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      dialogRef.current?.focus?.();
      return;
    }
    if (!wasOpenRef.current) return;
    wasOpenRef.current = false;
    const opener = returnFocusRef?.current;
    if (opener && typeof opener.focus === 'function' && opener.isConnected !== false) opener.focus();
  }, [isOpen, returnFocusRef]);

  const supportedLanguages = useMemo(() => {
    const raw = Array.isArray(i18n?.options?.supportedLngs) ? i18n.options.supportedLngs : [];
    const unique = [];
    raw.forEach((entry) => {
      const normalized = String(entry || '').trim().toLowerCase();
      if (!normalized || normalized === 'cimode' || unique.includes(normalized)) return;
      unique.push(normalized);
    });
    return unique.length ? unique : ['en'];
  }, [i18n?.options?.supportedLngs]);

  if (!isOpen) return null;

  const currentLanguage = String(i18n?.resolvedLanguage || i18n?.language || supportedLanguages[0] || 'en')
    .toLowerCase().split('-')[0] || 'en';
  const themeMode = THEME_MODES.includes(theme?.themeMode) ? theme.themeMode : 'system';
  const toolbarLargeButtons = theme?.toolbarLargeButtons !== false;
  const followInstallation = (label) => t('settings.followInstallation', {
    value: label,
    defaultValue: `Installation default (${label})`,
  });
  const readingEntries = readAloud ? readAloud.entries.filter((entry) => entry.value !== 'none') : [];

  /** Keep Tab and Shift+Tab inside the open modal dialog. */
  const handleTabTrap = (event) => {
    if (String(event?.key || '') !== 'Tab') return;
    const dialogNode = dialogRef.current;
    if (!dialogNode) return;
    const focusable = Array.from(dialogNode.querySelectorAll(FOCUSABLE_SELECTOR))
      .filter((element) => !element.matches(':disabled') && element.tabIndex >= 0
        // A radio group is one tab stop: its checked button, or all of them when none is checked.
        && !(element.matches('input[type="radio"]') && !element.checked
          && dialogNode.querySelector(`input[type="radio"][name="${element.name}"]:checked`)));
    if (focusable.length === 0) {
      event.preventDefault();
      dialogNode.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (active === dialogNode || !dialogNode.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    }
  };

  /** Arrow keys, Home and End move between the categories, as in any tab list. */
  const handleTabListKeyDown = (event) => {
    const index = SECTIONS.findIndex((section) => section.id === activeSection);
    let next = -1;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % SECTIONS.length;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index - 1 + SECTIONS.length) % SECTIONS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = SECTIONS.length - 1;
    if (next < 0) return;
    event.preventDefault();
    const target = SECTIONS[next].id;
    setActiveSection(target);
    dialogRef.current?.querySelector(`#${CSS.escape(tabId(target))}`)?.focus?.();
  };

  const languageSelectId = `${baseId}-language`;
  const readingSelectId = `${baseId}-reading`;
  const largeButtonsId = `${baseId}-large-buttons`;
  const printSelectId = `${baseId}-print-scope`;
  const zoomSelectId = `${baseId}-zoom`;
  const customSizeLabelId = `${baseId}-custom-size`;

  const generalPanel = (
    <>
      <div className="odv-settings-row">
        <label className="odv-settings-label" htmlFor={languageSelectId}>
          {t('settings.language', { defaultValue: 'Language' })}
        </label>
        <div className="odv-settings-control">
          <select
            id={languageSelectId}
            className="odv-settings-select"
            value={currentLanguage}
            onChange={(event) => { void i18n.changeLanguage(event.target.value); }}
          >
            {supportedLanguages.map((code) => (
              <option key={code} value={code}>{languageLabel(code, t)}</option>
            ))}
          </select>
        </div>
      </div>

      {readAloud ? (
        <div className="odv-settings-row" data-odv-ocr="read-setting">
          {readingEntries.length > 0 ? (
            <label className="odv-settings-label" htmlFor={readingSelectId}>{readAloud.languageTitle}</label>
          ) : (
            // Nothing to choose, so nothing to label: the title and a note.
            <span className="odv-settings-label">{readAloud.languageTitle}</span>
          )}
          <div className="odv-settings-control">
            {readingEntries.length > 0 ? (
              <select
                id={readingSelectId}
                className="odv-settings-select"
                value={readAloud.selectedValue}
                onChange={(event) => readAloud.chooseLanguage(event.target.value)}
              >
                {readingEntries.map((entry) => (
                  <option key={entry.value || 'auto'} value={entry.value} disabled={entry.disabled}>{entry.label}</option>
                ))}
              </select>
            ) : (
              <p className="odv-settings-hint odv-settings-hint--alone">{readAloud.currentLabel}</p>
            )}
          </div>
        </div>
      ) : null}

      <SegmentedChoice
        name={`${baseId}-theme`}
        label={t('settings.theme', { defaultValue: 'Theme' })}
        options={THEME_MODES.map((mode) => ({ value: mode, label: themeLabel(mode, t) }))}
        value={themeMode}
        onChange={(mode) => theme?.setThemeMode?.(mode)}
      />

      <div className="odv-settings-row">
        <span className="odv-settings-label">{t('settings.toolbar', { defaultValue: 'Toolbar' })}</span>
        <div className="odv-settings-control">
          <label className="odv-settings-check" htmlFor={largeButtonsId}>
            <input
              id={largeButtonsId}
              type="checkbox"
              checked={toolbarLargeButtons}
              onChange={(event) => theme?.setToolbarLargeButtons?.(event.target.checked)}
            />
            <span>{t('toolbar.theme.largeButtons', { defaultValue: 'Larger toolbar buttons' })}</span>
          </label>
        </div>
      </div>
    </>
  );

  const printPanel = (
    <div className="odv-settings-row">
      <label className="odv-settings-label" htmlFor={printSelectId}>
        {t('toolbar.printDefault.title', { defaultValue: 'Default print scope' })}
      </label>
      <div className="odv-settings-control">
        <select
          id={printSelectId}
          className="odv-settings-select"
          value={PRINT_MODES.includes(userPrintDefaultMode) ? userPrintDefaultMode : ''}
          onChange={(event) => onPrintDefaultModeChange?.(event.target.value || null)}
        >
          <option value="">{followInstallation(printModeLabel(configuredPrintDefaultMode, t))}</option>
          {PRINT_MODES.map((mode) => (
            <option key={mode} value={mode}>{printModeLabel(mode, t)}</option>
          ))}
        </select>
        <p className="odv-settings-hint">
          {t('settings.printScopeHint', { defaultValue: 'What the print dialog suggests when it opens.' })}
        </p>
      </div>
    </div>
  );

  const viewPanel = (
    <>
      <div className="odv-settings-row">
        <label className="odv-settings-label" htmlFor={zoomSelectId}>
          {t('toolbar.zoomDefault.title', { defaultValue: 'Default zoom/size' })}
        </label>
        <div className="odv-settings-control">
          <select
            id={zoomSelectId}
            className="odv-settings-select"
            value={ZOOM_MODES.includes(userDefaultZoomMode) ? userDefaultZoomMode : ''}
            onChange={(event) => onDefaultZoomModeChange?.(event.target.value || null)}
          >
            <option value="">{followInstallation(zoomModeLabel(configuredDefaultZoomMode, t))}</option>
            {ZOOM_MODES.map((mode) => (
              <option key={mode} value={mode}>{zoomModeLabel(mode, t)}</option>
            ))}
          </select>
          <p className="odv-settings-hint">
            {t('toolbar.zoomDefault.description', { defaultValue: 'Used for each new session.' })}
          </p>
        </div>
      </div>

      <div className="odv-settings-row">
        <span id={customSizeLabelId} className="odv-settings-label">
          {t('toolbar.fitCustomWidthFactor.label', { defaultValue: 'Custom size (max % of)' })}
        </span>
        <div className="odv-settings-control" role="group" aria-labelledby={customSizeLabelId}>
          <CustomFitSizeFields
            userCustomFitSizeLimits={userCustomFitSizeLimits}
            onCustomFitWidthFactorChange={onCustomFitWidthFactorChange}
            onCustomFitSizeLimitsChange={onCustomFitSizeLimitsChange}
          />
          <p className="odv-settings-hint">
            {t('toolbar.fitCustomWidthFactor.emptyHint', { defaultValue: 'Leave empty to use default values.' })}
          </p>
        </div>
      </div>
    </>
  );

  const panels = { general: generalPanel, print: printPanel, view: viewPanel };

  return createPortal((
    <div
      className="odv-help-backdrop odv-settings-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-odv-shortcuts="off"
      onKeyDownCapture={(event) => {
        if (String(event?.key || '') !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        onClose?.();
      }}
      onMouseDown={(event) => {
        if (event.target !== event.currentTarget) return;
        // Without the default action: the press would otherwise move the focus to the page behind
        // the closing dialog, away from the gear button that just got it back. A field being
        // edited applies on blur, so it is blurred here, as a press on Close would blur it.
        event.preventDefault();
        const active = document.activeElement;
        if (active && typeof active.blur === 'function' && dialogRef.current?.contains(active)) active.blur();
        onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        className="odv-help-dialog odv-settings-dialog"
        tabIndex={-1}
        data-odv-shortcuts="off"
        onKeyDown={handleTabTrap}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="odv-help-header">
          <div>
            <h2 id={titleId} className="odv-help-title">{t('settings.title', { defaultValue: 'Settings' })}</h2>
            <p className="odv-help-subtitle">
              {t('settings.subtitle', {
                defaultValue: 'Saved in this browser and used for every document you open.',
              })}
            </p>
          </div>
          <button
            type="button"
            className="odv-help-close-icon"
            onClick={onClose}
            aria-label={t('help.close', { defaultValue: 'Close' })}
            title={t('help.close', { defaultValue: 'Close' })}
          >
            <span className="material-icons" aria-hidden="true">close</span>
          </button>
        </div>

        <div className="odv-settings-body">
          <div
            className="odv-settings-nav"
            role="tablist"
            aria-orientation="vertical"
            aria-label={t('settings.sectionsLabel', { defaultValue: 'Categories' })}
            onKeyDown={handleTabListKeyDown}
          >
            {SECTIONS.map((section) => {
              const selected = section.id === activeSection;
              return (
                <button
                  key={section.id}
                  id={tabId(section.id)}
                  type="button"
                  role="tab"
                  className={`odv-settings-tab${selected ? ' is-selected' : ''}`}
                  aria-selected={selected}
                  // Only the selected category's panel is rendered, so only its tab names one.
                  aria-controls={selected ? panelId(section.id) : undefined}
                  data-settings-tab={section.id}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveSection(section.id)}
                >
                  <span className="material-icons" aria-hidden="true">{section.icon}</span>
                  <span>{t(section.labelKey, { defaultValue: section.defaultLabel })}</span>
                </button>
              );
            })}
          </div>

          <div
            id={panelId(activeSection)}
            className="odv-settings-panel"
            role="tabpanel"
            aria-labelledby={tabId(activeSection)}
            data-settings-section={activeSection}
          >
            {panels[activeSection]}
          </div>
        </div>

        <div className="odv-help-footer">
          <button type="button" className="odv-help-close-button" onClick={onClose}>
            {t('help.close', { defaultValue: 'Close' })}
          </button>
        </div>
      </div>
    </div>
  ), document.body);
}

SettingsOverlayDialog.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  returnFocusRef: PropTypes.shape({ current: PropTypes.any }),
  userPrintDefaultMode: PropTypes.oneOf(['active', 'all', null]),
  configuredPrintDefaultMode: PropTypes.oneOf(['active', 'all']),
  onPrintDefaultModeChange: PropTypes.func,
  userDefaultZoomMode: PropTypes.oneOf(['FIT_PAGE', 'FIT_WIDTH', 'FIT_CUSTOM', 'ACTUAL_SIZE', null]),
  configuredDefaultZoomMode: PropTypes.string,
  onDefaultZoomModeChange: PropTypes.func,
  userCustomFitSizeLimits: PropTypes.object,
  onCustomFitWidthFactorChange: PropTypes.func,
  onCustomFitSizeLimitsChange: PropTypes.func,
};
