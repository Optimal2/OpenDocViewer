// File: src/app/AppBootstrap.jsx
/**
 * File: src/app/AppBootstrap.jsx
 *
 * Application bootstrap React component.
 *
 * Responsibilities:
 * - run bootstrap detection exactly once after mount
 * - convert the detected startup mode into a stable prop shape for `OpenDocViewer`
 * - present the demo launcher when no host-provided startup payload exists
 *
 * Supported startup inputs:
 * - URL pattern mode (`folder` + `extension` + `endNumber`)
 * - explicit source lists derived from normalized bundles
 * - local demo source lists built from files in `public/`
 *
 * This file should stay focused on *startup selection*. It should not own document rendering,
 * bundle normalization rules, or viewer interaction state.
 */

import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import '../i18n.js'; // initialize i18n before any components render
import logger from '../logging/systemLogger.js';
import ErrorBoundary from '../ErrorBoundary.jsx';
import OpenDocViewer from './OpenDocViewer.jsx';
import {
  bootstrapDetect,
  consumeHostStart,
  ODV_BOOTSTRAP_MODES,
  subscribeToHostStart,
} from '../integrations/bootstrapRuntime.js';
import { applyIntegrationSettings } from '../integrations/integrationSettings.js';
import { makeExplicitSource } from '../components/DocumentLoader/sources/explicitListSource.js';
import { isPerformanceOverlayEnabled } from '../utils/performanceOverlayFlag.js';

/**
 * Session metadata for a bundle.
 * @typedef {Object} SessionShape
 * @property {string} id
 * @property {string} [userId]
 * @property {string} [issuedAt]
 */

/**
 * Explicit item (URL list).
 * @typedef {Object} ExplicitItem
 * @property {string} url
 * @property {string} [ext]
 * @property {number} [fileIndex]
 * @property {boolean} [missingSource]
 */

/**
 * Portable document bundle shape.
 * @typedef {Object} PortableDocumentBundle
 * @property {SessionShape} session
 * @property {Array.<*>} documents
 */

/**
 * URL parameter config (pattern mode).
 * @typedef {Object} UrlConfig
 * @property {string} folder
 * @property {string} extension
 * @property {number} endNumber
 */

/**
 * Diagnostics-only bootstrap metadata.
 * @typedef {Object} BootstrapDebugInfo
 * @property {string} mode
 * @property {(string|undefined)} [hostPayloadSource]
 * @property {*=} [hostPayload]
 * @property {Object=} [filterInfo]
 */

/**
 * Options for building a demo source list.
 * @typedef {Object} DemoBuildOptions
 * @property {number} count
 * @property {'repeat'|'mix'} strategy
 * @property {Array.<string>} formats
 */

/**
 * One entry in the demo source list.
 * @typedef {Object} DemoSourceItem
 * @property {string} url
 * @property {string} ext
 * @property {number} fileIndex
 */

const DEMO_MAX = 300;
const BOOTSTRAP_LOADING_PHASES = [
  'preparing',
  'checking',
  'pages',
  'viewer'
];

function readPositiveIntegerQueryParam(params, key) {
  const parsed = Math.floor(Number(params.get(key)));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function readBootstrapSummaryFromUrl() {
  if (typeof window === 'undefined' || typeof URLSearchParams === 'undefined') {
    return { documents: 0, files: 0 };
  }

  try {
    const params = new URLSearchParams(window.location.search);
    return {
      documents: readPositiveIntegerQueryParam(params, 'odvDocs'),
      files: readPositiveIntegerQueryParam(params, 'odvFiles')
    };
  } catch {
    return { documents: 0, files: 0 };
  }
}

function BootstrapLoading({ ready, t }) {
  const [tick, setTick] = useState(0);
  const summary = useMemo(() => readBootstrapSummaryFromUrl(), []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTick((value) => value + 1);
    }, 180);
    return () => window.clearInterval(timer);
  }, []);

  const progress = Math.min(96, Math.round(12 + (1 - Math.exp(-tick / 24)) * 84));
  const phaseIndex = Math.min(
    BOOTSTRAP_LOADING_PHASES.length - 1,
    Math.floor(progress / 25)
  );
  const phaseKey = BOOTSTRAP_LOADING_PHASES[phaseIndex];
  const translate = ready && typeof t === 'function'
    ? (key, options) => t(key, options)
    : (_key, options) => options?.defaultValue || '';

  const title = translate('bootstrapLoading.title', { defaultValue: 'Preparing documents' });
  const summaryText = summary.documents > 0 || summary.files > 0
    ? translate('bootstrapLoading.summary', {
      documents: summary.documents,
      files: summary.files,
      defaultValue: `Documents: ${summary.documents || '-'} Files: ${summary.files || '-'}`
    })
    : translate('bootstrapLoading.summaryUnknown', { defaultValue: 'Preparing document session' });
  const phaseText = translate(`bootstrapLoading.phases.${phaseKey}`, {
    defaultValue: 'Preparing viewer'
  });
  const stepText = translate('bootstrapLoading.step', {
    step: phaseIndex + 1,
    total: BOOTSTRAP_LOADING_PHASES.length,
    defaultValue: `Step ${phaseIndex + 1} of ${BOOTSTRAP_LOADING_PHASES.length}`
  });

  return (
    <div
      role="region"
      aria-busy="true"
      aria-live="polite"
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f7f8fb',
        color: '#1e293b',
        fontFamily: 'Arial, Helvetica, sans-serif'
      }}
    >
      <div style={{ width: 'min(420px, calc(100vw - 48px))' }}>
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>{title}</div>
        <div style={{ fontSize: 13, color: '#475569', marginBottom: 12 }}>{summaryText}</div>
        <div
          aria-label={phaseText}
          style={{
            height: 8,
            background: '#dbe3ee',
            borderRadius: 999,
            overflow: 'hidden'
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: '100%',
              background: '#b85c00',
              borderRadius: 999,
              transition: 'width 180ms ease-out'
            }}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 8, fontSize: 12, color: '#64748b' }}>
          <span>{phaseText}</span>
          <span>{stepText}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Build a stable reload-cache scope from host/user identity without including short-lived
 * source URLs/tickets, session ids, or the current document selection. Individual source entries
 * carry their own document-version identity, so the same document can be reused whether it is
 * opened alone or as part of a larger comparison bundle.
 *
 * @param {(PortableDocumentBundle|null|undefined)} bundle
 * @returns {string}
 */
function makeReloadCacheSeedFromBundle(bundle) {
  if (!bundle) return '';
  const session = bundle.session || {};

  return [
    'odv-cache-scope-v2',
    String(session.userId || session.UserId || ''),
    String(bundle.integration?.kind || ''),
  ].join('||');
}

/**
 * Build a demo source list from the /public sample files.
 * Use Vite's BASE_URL so paths work under any mount point.
 *
 * @param {DemoBuildOptions} opts
 * @returns {Array.<DemoSourceItem>}
 */
function buildDemoSourceList({ count, strategy, formats }) {
  if (!Array.isArray(formats) || formats.length === 0) formats = ['jpg'];
  const base = (import.meta?.env?.BASE_URL || '/').replace(/\/+$/, '/'); // ensure trailing slash
  /** @type {Array.<DemoSourceItem>} */
  const out = [];
  const n = Math.max(0, Number(count) | 0);
  for (let i = 0; i < n; i++) {
    const fmt = (strategy === 'mix') ? formats[i % formats.length] : formats[0];
    out.push({ url: `${base}sample.${fmt}`, ext: fmt, fileIndex: i });
  }
  logger.info('Demo sourceList built', {
    count: out.length,
    first3: out.slice(0, 3).map(x => x.url),
  });
  return out;
}

/**
 * Top-level bootstrapper component.
 * Detects environment, prepares props, and mounts the main viewer.
 * @returns {*} React element
 */
export default function AppBootstrap() {
  // NOTE: Gate demo UI on `ready` to avoid calling t(...) before i18n has initialized.
  const { t, ready } = useTranslation('common');

  const [mode, setMode] = useState(ODV_BOOTSTRAP_MODES.DEMO);
  const [bundle, setBundle] = useState(/** @type {(PortableDocumentBundle|null)} */ (null));
  const [urlConfig, setUrlConfig] = useState(/** @type {(UrlConfig|null)} */ (null));
  const [bootstrapDebugInfo, setBootstrapDebugInfo] = useState(/** @type {(BootstrapDebugInfo|null)} */ (null));
  const [bootstrapPending, setBootstrapPending] = useState(true);
  // Documents were requested but startup failed: the user gets a message, not the demo launcher.
  const [startupFailed, setStartupFailed] = useState(false);

  const perfOverlayEnabled = useMemo(() => isPerformanceOverlayEnabled(), []);

  // Demo UI state (shown only when mode === DEMO and we haven't started)
  const [count, setCount] = useState(10);
  const [format, setFormat] = useState('png'); // 'jpg'|'png'|'tif'|'pdf'
  const [mix, setMix] = useState(false);
  const [start, setStart] = useState(false);
  const demoStartedRef = useRef(false);

  // Detect startup mode once on mount and cache the resulting input shape. When nothing was
  // requested, a later window.ODV.start(...) from the host may still open documents.
  useEffect(() => {
    let mounted = true;
    let detectionFinished = false;
    let waitingForHost = false;

    const applyResult = (res) => {
      setMode(res.mode);
      setBootstrapDebugInfo(perfOverlayEnabled ? (res.debugInfo || null) : null);
      // Before the bundle reaches any component: settings the opening integration is allowed
      // to carry (see integrationSettings.js). No bundle clears an earlier overlay.
      applyIntegrationSettings(res.bundle || null, res.mode);
      if (res.bundle) setBundle(res.bundle);
      if (res.urlConfig) setUrlConfig(res.urlConfig);

      // Auto-start in non-demo modes
      if (res.bundle || res.urlConfig) {
        setStart(true);
      } else if (res.debugInfo?.hostPayloadSource === 'session-url-unavailable') {
        setStartupFailed(true);
        logger.warn('The requested document session could not be loaded');
      }

      logger.info('Bootstrap detection', {
        mode: res.mode,
        hasBundle: !!res.bundle,
        hasUrlConfig: !!res.urlConfig,
        debugSource: res.debugInfo?.hostPayloadSource || null,
      });
    };

    const openFromHost = () => {
      // While the detection runs it reads the queued payload itself.
      if (!mounted || !detectionFinished) return;
      const res = consumeHostStart({ diagnosticsEnabled: perfOverlayEnabled });
      if (!waitingForHost || demoStartedRef.current) {
        logger.warn('window.ODV.start() was ignored: startup has already been decided');
        return;
      }
      if (!res) {
        logger.warn('window.ODV.start() was ignored: the payload cannot be opened');
        return;
      }
      waitingForHost = false;
      applyResult(res);
    };
    const unsubscribe = subscribeToHostStart(openFromHost);

    (async () => {
      try {
        // A development build mounts this effect, cleans it up and mounts it again (React
        // StrictMode). The detection reads the payload queued by window.ODV.start(...) only once,
        // so the mount that is thrown away must not start it. The cleanup has run by the next
        // microtask.
        await Promise.resolve();
        if (!mounted) return;
        const res = await bootstrapDetect({ diagnosticsEnabled: perfOverlayEnabled });
        if (!mounted) return;
        applyResult(res);
        detectionFinished = true;
        // A session that was requested but failed is not replaced by a later call.
        waitingForHost = res.mode === ODV_BOOTSTRAP_MODES.DEMO
          && res.debugInfo?.hostPayloadSource !== 'session-url-unavailable';
        if (waitingForHost && window.ODV?.__pending) openFromHost();
      } catch (error) {
        logger.error('Bootstrap detection failed', { error: String(error?.message || error) });
        detectionFinished = true;
        if (mounted) setStartupFailed(true);
      } finally {
        if (mounted) setBootstrapPending(false);
      }
    })();
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [perfOverlayEnabled]);

  const onEndChange = useCallback((e) => {
    const v = Math.max(1, Math.min(DEMO_MAX, Number(e?.target?.value) || 1));
    setCount(v);
    logger.info('Demo endNumber changed', { value: v });
  }, []);

  const onSelectFormat = useCallback((fmt) => {
    demoStartedRef.current = true;
    setFormat(fmt);
    setMix(false);
    setStart(true);
    logger.info('Demo type selected', { type: fmt });
  }, []);

  const onMix = useCallback(() => {
    demoStartedRef.current = true;
    setMix(true);
    setStart(true);
    logger.info('Demo mix selected');
  }, []);

  // Convert a normalized bundle into the explicit source-list format consumed by the loader.
  const sourceListFromBundle = useMemo(() => {
    if (!bundle) return null;
    try {
      const src = makeExplicitSource(bundle);
      return src.items; // array of { url, ext?, fileIndex }
    } catch (error) {
      logger.error('Failed to create explicit source from bundle', { error: String(error?.message || error) });
      return null;
    }
  }, [bundle]);

  // Build the canonical prop object expected by the application shell.
  const viewerProps = useMemo(() => {
    // 1) URL params or the pattern form of window.ODV.start(...) → pattern mode
    if ((mode === ODV_BOOTSTRAP_MODES.URL_PARAMS || mode === ODV_BOOTSTRAP_MODES.JS_API) && urlConfig) {
      return {
        folder: urlConfig.folder,
        extension: urlConfig.extension,
        endNumber: urlConfig.endNumber,
        bootstrapDebugInfo,
      };
    }

    // 2) Bundle-backed modes → explicit-list mode
    if (
      (mode === ODV_BOOTSTRAP_MODES.PARENT_PAGE ||
        mode === ODV_BOOTSTRAP_MODES.SESSION_URL ||
        mode === ODV_BOOTSTRAP_MODES.SESSION_TOKEN ||
        mode === ODV_BOOTSTRAP_MODES.JS_API) &&
      Array.isArray(sourceListFromBundle) &&
      // Files without any source keep their place as failed pages, but open nothing on their own.
      sourceListFromBundle.some((item) => !item.missingSource)
    ) {
      return {
        sourceList: sourceListFromBundle,
        bundle,
        bootstrapDebugInfo,
        reloadCacheSeed: makeReloadCacheSeedFromBundle(bundle),
      };
    }

    // 3) Demo launcher pressed → explicit-list mode from /public samples
    if (mode === ODV_BOOTSTRAP_MODES.DEMO && start) {
      const formats = mix ? ['jpg', 'png', 'tif', 'pdf'] : [format];
      const sourceList = buildDemoSourceList({ count, strategy: mix ? 'mix' : 'repeat', formats });
      // Pass demoMode so the loader knows it can insert simple image pages directly (no workers).
      return { sourceList, demoMode: true, bootstrapDebugInfo };
    }

    // No props yet → show demo launcher
    return null;
  }, [mode, urlConfig, sourceListFromBundle, bundle, start, mix, format, count, bootstrapDebugInfo]);

  // Until a startup payload exists, show the demo launcher instead of the viewer shell.
  if (!viewerProps) {
    if (bootstrapPending) {
      return <BootstrapLoading ready={ready} t={t} />;
    }

    // Avoid calling t(...) before i18n is initialized (prevents noisy dev warnings).
    if (!ready) {
      return (
        <div className="button-container" role="region" aria-busy="true" aria-live="polite">
          Loading...
        </div>
      );
    }

    // A host payload arrived but gave nothing the viewer can open. The demo launcher only works in
    // demo mode, so say what happened instead of showing buttons that do nothing.
    if (mode !== ODV_BOOTSTRAP_MODES.DEMO) {
      return (
        <div className="button-container" role="alert">
          {t('bootstrapError.noSources', { defaultValue: 'The document session contains no files that can be opened.' })}
        </div>
      );
    }

    if (startupFailed) {
      return (
        <div className="button-container" role="alert">
          {t('bootstrapError.sessionUnavailable', { defaultValue: 'The document session could not be loaded. It may have expired. Close the viewer and open the document again from the source system.' })}
        </div>
      );
    }

    return (
      <div className="button-container" role="region" aria-label={t('demoLauncher.aria.region')}>
        <label htmlFor="endNumber" style={{ marginRight: 8 }}>
          {t('demoControls.totalLabel')}
        </label>
        <input
          type="number"
          id="endNumber"
          value={count}
          onChange={onEndChange}
          placeholder={t('demoControls.endNumberPlaceholder')}
          min={1}
          max={DEMO_MAX}
          aria-label={t('demoControls.totalAria')}
        />
        {['jpg', 'png', 'tif', 'pdf'].map((fmt) => {
          const label = (fmt || '').toUpperCase();
          return (
            <button
              key={fmt}
              onClick={() => onSelectFormat(fmt)}
              type="button"
              aria-label={t('demoControls.startFormatDemo', { fmt: label })}
              title={t('demoControls.startFormatDemo', { fmt: label })}
            >
              {label}
            </button>
          );
        })}
        <button
          onClick={onMix}
          type="button"
          aria-label={t('demoControls.startMixedDemo')}
          title={t('demoControls.startMixedDemo')}
          style={{ marginLeft: 8 }}
        >
          {t('demoControls.mix')}
        </button>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <OpenDocViewer {...viewerProps} />
    </ErrorBoundary>
  );
}
