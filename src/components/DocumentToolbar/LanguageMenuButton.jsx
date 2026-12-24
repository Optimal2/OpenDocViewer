// File: src/components/DocumentToolbar/LanguageMenuButton.jsx
/**
 * Compact language selector: a button with a menu of the interface languages. Used by the
 * stand-alone manual page (manual-page/ManualPage.jsx); the viewer's toolbar has the language
 * in its settings dialog instead (SettingsOverlayDialog.jsx), together with the reading language.
 *
 * Uses the already-initialized i18next instance and persists the chosen language via the shared
 * viewer-preferences utility (handled centrally in `src/i18n.js`).
 */

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';

/**
 * @param {string} code
 * @param {function(string, Object=): string} t
 * @returns {string}
 */
function resolveLanguageLabel(code, t) {
  const normalized = String(code || '').trim().toLowerCase();
  if (!normalized) return '';
  if (normalized === 'sv') return t('toolbar.language.options.sv', { defaultValue: 'Svenska' });
  if (normalized === 'en') return t('toolbar.language.options.en', { defaultValue: 'English' });
  return normalized.toUpperCase();
}

const LanguageMenuButton = ({ className = '' }) => {
  const { t, i18n } = useTranslation('common');
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();
  const [open, setOpen] = useState(false);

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

  const currentLanguage = useMemo(() => {
    const raw = String(i18n?.resolvedLanguage || i18n?.language || supportedLanguages[0] || 'en');
    return raw.toLowerCase().split('-')[0] || 'en';
  }, [i18n?.language, i18n?.resolvedLanguage, supportedLanguages]);

  useEffect(() => {
    if (!open) return undefined;

    /** @param {MouseEvent} event */
    const handlePointerDown = (event) => {
      const target = event.target;
      if (menuRef.current && menuRef.current.contains(target)) return;
      if (buttonRef.current && buttonRef.current.contains(target)) return;
      setOpen(false);
    };

    /** @param {KeyboardEvent} event */
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
      buttonRef.current?.focus?.();
    };

    window.addEventListener('mousedown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  /**
   * @param {string} code
   * @returns {Promise<void>}
   */
  const handleSelectLanguage = async (code) => {
    const normalized = String(code || '').trim().toLowerCase();
    if (!normalized) {
      setOpen(false);
      return;
    }

    // Before the wait: the texts can take a while, and the focus must not be moved when they arrive.
    closeMenu();
    // Read now, not at the last render: a change whose texts are still being fetched renders nothing.
    // Choosing the old language again then replaces that change.
    const pendingLanguage = String(i18n?.isLanguageChangingTo || '').toLowerCase().split('-')[0];
    if (normalized !== (pendingLanguage || currentLanguage)) {
      await i18n.changeLanguage(normalized);
    }
  };

  /** Close the menu and give the focus back to the button (a choice unmounts the focused item). */
  const closeMenu = () => {
    setOpen(false);
    buttonRef.current?.focus?.();
  };

  const currentLabel = resolveLanguageLabel(currentLanguage, t);
  const buttonTitle = t('toolbar.language.current', { language: currentLabel, defaultValue: `Language: ${currentLabel}` });

  const uiEntries = supportedLanguages.map((code) => {
    const label = resolveLanguageLabel(code, t);
    const selected = code === currentLanguage;
    return (
      <button
        key={code}
        type="button"
        className={`toolbar-popup-menu-item${selected ? ' is-selected' : ''}`}
        role="menuitemradio"
        aria-checked={selected}
        onClick={() => { void handleSelectLanguage(code); }}
        title={t('toolbar.language.switchTo', {
          language: label,
          defaultValue: `Switch language to ${label}`,
        })}
      >
        <span
          className={`toolbar-popup-menu-check${selected ? ' material-icons is-selected' : ''}`}
          aria-hidden="true"
        >
          {selected ? 'check' : ''}
        </span>
        <span>{label}</span>
      </button>
    );
  });

  return (
    <div className="toolbar-menu-shell">
      <button
        ref={buttonRef}
        type="button"
        className={`odv-btn${className ? ` ${className}` : ''}`}
        aria-label={t('toolbar.language.openMenu', { defaultValue: 'Choose language' })}
        title={buttonTitle}
        aria-haspopup="menu"
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="material-icons" aria-hidden="true">language</span>
      </button>

      {open ? (
        <div ref={menuRef} id={menuId} className="toolbar-popup-menu" role="menu">
          {uiEntries}
        </div>
      ) : null}
    </div>
  );
};

LanguageMenuButton.propTypes = {
  className: PropTypes.string,
};

export default React.memo(LanguageMenuButton);
