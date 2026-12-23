// File: src/index.jsx
/**
 * File: src/index.jsx
 *
 * OpenDocViewer — Application Entry
 *
 * RESPONSIBILITIES
 *   - Load global styles (CSS variables + layout).
 *   - Initialize the client logger level based on environment.
 *   - Mount the React application (<AppBootstrap/>) into #root.
 *
 * RUNTIME & BUILD NOTES
 *   - This file relies on Vite injecting `import.meta.env.MODE` and (via vite.config.js)
 *     a compatible `process.env.NODE_ENV`. Either can be used to detect development mode.
 *   - The optional Performance HUD is controlled elsewhere via runtime config (odv.config.js).
 *   - Project-wide gotcha: we import from 'file-type' (root) *not* 'file-type/browser';
 *     v22 does not export that subpath for bundlers and builds will fail if changed.
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import 'material-icons/iconfont/filled.css';
import './styles.css';
import './i18n'; // initialize i18n before rendering
import logger from './logging/systemLogger.js';
import AppBootstrap from './app/AppBootstrap.jsx';
import { ThemeProvider } from './contexts/ThemeProvider.jsx';
import { getEffectiveOdvThemeMode, resolveConcreteTheme, applyOdvThemeToDocument } from './utils/ompThemePreference.js';
import { getEffectiveToolbarLargeButtons } from './utils/viewerPreferences.js';
import { applyToolbarDensityToDocument } from './utils/toolbarDensity.js';
import { getRuntimeConfig, getThemeDefaultMode } from './utils/runtimeConfig.js';
import { warnAboutOlderConfigNames } from './utils/olderConfigNameWarnings.js';

// Apply the shared choice, or the site's default, before React renders the viewer's first content.
const initialThemeMode = getEffectiveOdvThemeMode(getThemeDefaultMode());
applyOdvThemeToDocument(resolveConcreteTheme(initialThemeMode), initialThemeMode);
applyToolbarDensityToDocument(getEffectiveToolbarLargeButtons());

/**
 * Determine environment and set a sensible client-side log level.
 * - dev:   'debug' (more verbose for local iteration)
 * - prod:  'warn'  (keep console noise down for end users)
 */
const isDev =
  (typeof import.meta !== 'undefined' && import.meta?.env?.MODE === 'development') ||
  (typeof globalThis !== 'undefined' && globalThis.process?.env?.NODE_ENV === 'development');

logger.setLogLevel(isDev ? 'debug' : 'warn');
logger.info('OpenDocViewer entry loaded', { mode: isDev ? 'development' : 'production' });

// Tell the site's administrator, once per page load, about older configuration names that
// still win over the documented key. This entry runs on the main thread only.
warnAboutOlderConfigNames(getRuntimeConfig());

/**
 * Mount the app into #root. Fail fast (but safely) if the target is missing.
 */
const container = document.getElementById('root');

if (!container) {
  // Avoid throwing; log clearly so diagnostics are actionable.
  logger.error('Failed to bootstrap: #root element not found in document.');
} else {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <ThemeProvider>
        <AppBootstrap />
      </ThemeProvider>
    </React.StrictMode>
  );
}
