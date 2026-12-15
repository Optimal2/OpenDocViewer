// File: src/components/DocumentToolbar/ToolbarEndActions.jsx
/**
 * File: src/components/DocumentToolbar/ToolbarEndActions.jsx
 *
 * The end group of a toolbar: the settings button (gear) and the help menu (manual, About),
 * with the three dialogs they open. The ordinary toolbar (DocumentToolbar.jsx) ends in it, and
 * so do the toolbars of the full-surface compare views (CompareOverlayView.jsx,
 * CompareCurtainView.jsx), so that the manual and the settings are in the same place whichever
 * of them is shown.
 *
 *   ... [children] [gear] [help ▾]
 *
 * - `children` come first in the group: the ordinary toolbar puts the search in the pages' text
 *   there.
 * - The group keeps its own state: which dialog is open, and the user's print default, which
 *   only the settings dialog reads and writes (utils/viewerPreferences.js).
 * - The About dialog's benchmarks need the ordinary toolbar's print pipeline; a caller without
 *   it leaves `about` out and the dialog offers none.
 *
 * @component
 */

import React, { useCallback, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import SettingsOverlayDialog from './SettingsOverlayDialog.jsx';
import ManualOverlayDialog from './ManualOverlayDialog.jsx';
import AboutOverlayDialog from './AboutOverlayDialog.jsx';
import HelpMenuButton from './HelpMenuButton.jsx';
import { getPrintDefaultMode } from '../../utils/runtimeConfig.js';
import {
  clearPrintDefaultModePreference,
  getPrintDefaultModePreference,
  setPrintDefaultModePreference,
} from '../../utils/viewerPreferences.js';

/**
 * @param {Object} props
 * @param {React.ReactNode=} props.children Controls that come first in the group.
 * @param {('off'|'pending'|'ready'|'active'|'warning'|'error')=} props.statusLedState Runtime
 *   status shown on the help button.
 * @param {string=} props.statusLedTitle
 * @param {('FIT_PAGE'|'FIT_WIDTH'|'FIT_CUSTOM'|'ACTUAL_SIZE'|null)=} props.userDefaultZoomMode
 * @param {string=} props.configuredDefaultZoomMode
 * @param {function((string|null)): void=} props.onDefaultZoomModeChange
 * @param {Object=} props.userCustomFitSizeLimits
 * @param {function(number): void=} props.onCustomFitWidthFactorChange
 * @param {function(Object): void=} props.onCustomFitSizeLimitsChange
 * @param {Object=} props.about Props of the About dialog's benchmarks (AboutOverlayDialog.jsx):
 *   `benchmarkEnabled`, `onRunPdfBenchmark` and the like.
 * @returns {React.ReactElement}
 */
const ToolbarEndActions = ({
  children = null,
  statusLedState = 'off',
  statusLedTitle = '',
  userDefaultZoomMode = null,
  configuredDefaultZoomMode = 'FIT_WIDTH',
  onDefaultZoomModeChange,
  userCustomFitSizeLimits,
  onCustomFitWidthFactorChange,
  onCustomFitSizeLimitsChange,
  about = null,
}) => {
  const { t } = useTranslation('common');
  const [isManualDialogOpen, setIsManualDialogOpen] = useState(false);
  const [isAboutDialogOpen, setIsAboutDialogOpen] = useState(false);
  const [isSettingsDialogOpen, setIsSettingsDialogOpen] = useState(false);
  const [printPreferenceRevision, setPrintPreferenceRevision] = useState(0);
  // Gear button; focus returns to it when the settings dialog closes.
  const settingsButtonRef = useRef(/** @type {(HTMLButtonElement|null)} */ (null));
  // Help button that opened the manual; focus returns to it when the manual closes.
  const manualOpenerRef = useRef(/** @type {(HTMLElement|null)} */ (null));

  const userPrintDefaultMode = useMemo(() => {
    void printPreferenceRevision;
    return getPrintDefaultModePreference() || null;
  }, [printPreferenceRevision]);

  const updatePrintDefaultModePreference = useCallback((mode) => {
    if (mode === 'active' || mode === 'all') setPrintDefaultModePreference(mode);
    else clearPrintDefaultModePreference();
    setPrintPreferenceRevision((current) => current + 1);
  }, []);

  const handleOpenManual = useCallback((opener) => {
    manualOpenerRef.current = opener || null;
    setIsManualDialogOpen(true);
  }, []);
  const handleOpenAbout = useCallback(() => setIsAboutDialogOpen(true), []);

  return (
    <>
      <div className="toolbar-end-actions">
        {children}
        {/* Language, theme and the viewer's defaults live in the settings dialog. */}
        <div className="toolbar-menu-shell">
          <button
            ref={settingsButtonRef}
            type="button"
            className="odv-btn settings-button"
            aria-label={t('settings.open', { defaultValue: 'Settings' })}
            title={t('settings.open', { defaultValue: 'Settings' })}
            aria-haspopup="dialog"
            onClick={() => setIsSettingsDialogOpen(true)}
          >
            <span className="material-icons" aria-hidden="true">settings</span>
          </button>
        </div>
        <HelpMenuButton
          onOpenManual={handleOpenManual}
          onOpenAbout={handleOpenAbout}
          statusLedState={statusLedState}
          statusLedTitle={statusLedTitle}
        />
      </div>

      <SettingsOverlayDialog
        isOpen={isSettingsDialogOpen}
        onClose={() => setIsSettingsDialogOpen(false)}
        returnFocusRef={settingsButtonRef}
        userPrintDefaultMode={userPrintDefaultMode}
        configuredPrintDefaultMode={getPrintDefaultMode()}
        onPrintDefaultModeChange={updatePrintDefaultModePreference}
        userDefaultZoomMode={userDefaultZoomMode}
        configuredDefaultZoomMode={configuredDefaultZoomMode}
        onDefaultZoomModeChange={onDefaultZoomModeChange}
        userCustomFitSizeLimits={userCustomFitSizeLimits}
        onCustomFitWidthFactorChange={onCustomFitWidthFactorChange}
        onCustomFitSizeLimitsChange={onCustomFitSizeLimitsChange}
      />

      <ManualOverlayDialog
        isOpen={isManualDialogOpen}
        onClose={() => setIsManualDialogOpen(false)}
        returnFocusRef={manualOpenerRef}
      />

      <AboutOverlayDialog
        isOpen={isAboutDialogOpen}
        onClose={() => setIsAboutDialogOpen(false)}
        {...(about || {})}
      />
    </>
  );
};

ToolbarEndActions.propTypes = {
  children: PropTypes.node,
  statusLedState: PropTypes.oneOf(['off', 'pending', 'ready', 'active', 'warning', 'error']),
  statusLedTitle: PropTypes.string,
  userDefaultZoomMode: PropTypes.oneOf(['FIT_PAGE', 'FIT_WIDTH', 'FIT_CUSTOM', 'ACTUAL_SIZE', null]),
  configuredDefaultZoomMode: PropTypes.string,
  onDefaultZoomModeChange: PropTypes.func,
  userCustomFitSizeLimits: PropTypes.object,
  onCustomFitWidthFactorChange: PropTypes.func,
  onCustomFitSizeLimitsChange: PropTypes.func,
  about: PropTypes.object,
};

export default React.memo(ToolbarEndActions);
