// File: src/components/DocumentToolbar/AboutOverlayDialog.jsx
/**
 * Small About dialog for version/build/support information.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import { getRuntimeConfig } from '../../utils/runtimeConfig.js';
import {
  collectSupportDiagnostics,
  downloadJsonFile,
  loadLatestOcrBenchmarkResult,
  loadLatestOcrBoostBenchmarkResult,
  loadLatestPdfBenchmarkResult,
  loadLatestRenderDecodeBenchmarkResult,
} from '../../utils/supportDiagnostics.js';

const I18N_VERSION_STORAGE_KEY = 'ODV_I18N_VERSION';

/**
 * @returns {{ version:string, buildId:string, githubUrl:string, contactEmail:string }}
 */
function resolveAboutInfo() {
  const cfg = getRuntimeConfig();
  const version = String(
    (typeof window !== 'undefined' && (window.__ODV_APP_VERSION__ || window.__APP_VERSION__))
      || (typeof import.meta !== 'undefined' && import.meta.env && (import.meta.env.VITE_APP_VERSION || import.meta.env.APP_VERSION))
      || 'unknown'
  );
  const buildId = String(
    (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.ODV_BUILD_ID)
      || ''
  ).trim();
  return {
    version,
    buildId,
    githubUrl: String(cfg?.help?.about?.githubUrl || 'https://github.com/Optimal2/OpenDocViewer').trim(),
    contactEmail: String(cfg?.help?.about?.contactEmail || 'dev@optimal2.se').trim(),
  };
}

/**
 * The language in use, or the one i18next is changing to while its texts are being fetched.
 *
 * @param {Object} i18n
 * @returns {string}
 */
function currentLanguageOf(i18n) {
  const language = i18n?.isLanguageChangingTo || i18n?.resolvedLanguage || i18n?.language || 'en';
  return String(language).toLowerCase().split('-')[0] || 'en';
}

/**
 * @param {Object} props
 * @param {boolean} props.isOpen
 * @param {function(): void} props.onClose
 * @param {boolean=} props.benchmarkEnabled
 * @param {function(Object=): Promise<Object>=} props.onRunPdfBenchmark
 * @param {boolean=} props.renderBenchmarkEnabled
 * @param {function(Object=): Promise<Object>=} props.onRunRenderBenchmark
 * @param {boolean=} props.ocrBenchmarkEnabled  `ocr.benchmark.enabled` with OCR on (src/ocr/benchmark.js).
 * @param {function(Object=): Promise<Object>=} props.onRunOcrBenchmark
 * @param {boolean=} props.ocrBoostBenchmarkEnabled  `ocr.boostBenchmark.enabled` with OCR on (src/ocr/boostBenchmark.js).
 * @param {function(Object=): Promise<Object>=} props.onRunOcrBoostBenchmark
 * @returns {(React.ReactElement|null)}
 */
export default function AboutOverlayDialog({
  isOpen,
  onClose,
  benchmarkEnabled = false,
  onRunPdfBenchmark,
  renderBenchmarkEnabled = false,
  onRunRenderBenchmark,
  ocrBenchmarkEnabled = false,
  onRunOcrBenchmark,
  ocrBoostBenchmarkEnabled = false,
  onRunOcrBoostBenchmark,
}) {
  const { t, i18n } = useTranslation('common');
  const dialogRef = useRef(/** @type {(HTMLDivElement|null)} */ (null));
  const aboutInfo = useMemo(() => resolveAboutInfo(), []);
  const [latestBenchmark, setLatestBenchmark] = useState(() => loadLatestPdfBenchmarkResult());
  const [latestRenderBenchmark, setLatestRenderBenchmark] = useState(() => loadLatestRenderDecodeBenchmarkResult());
  const [benchmarkState, setBenchmarkState] = useState(/** @type {{status:string,message:string}} */ ({ status: 'idle', message: '' }));
  const [renderBenchmarkState, setRenderBenchmarkState] = useState(/** @type {{status:string,message:string}} */ ({ status: 'idle', message: '' }));
  const [latestOcrBenchmark, setLatestOcrBenchmark] = useState(() => loadLatestOcrBenchmarkResult());
  const [ocrBenchmarkState, setOcrBenchmarkState] = useState(/** @type {{status:string,message:string}} */ ({ status: 'idle', message: '' }));
  const [latestOcrBoostBenchmark, setLatestOcrBoostBenchmark] = useState(() => loadLatestOcrBoostBenchmarkResult());
  const [ocrBoostBenchmarkState, setOcrBoostBenchmarkState] = useState(/** @type {{status:string,message:string}} */ ({ status: 'idle', message: '' }));
  const anyBenchmarkRunning = benchmarkState.status === 'running' || renderBenchmarkState.status === 'running' || ocrBenchmarkState.status === 'running' || ocrBoostBenchmarkState.status === 'running';
  const [resourceReloadState, setResourceReloadState] = useState(/** @type {{status:string,message:string}} */ ({ status: 'idle', message: '' }));
  /** The benchmark that runs now; the buttons allow one at a time. */
  const benchmarkControllerRef = useRef(/** @type {(AbortController|null)} */ (null));
  const startBenchmarkSignal = useCallback(() => {
    benchmarkControllerRef.current = new AbortController();
    return benchmarkControllerRef.current.signal;
  }, []);

  // A run is stopped when the toolbar goes away (a full-surface compare view opens): the dialog
  // that comes back knows nothing of it and would offer a second run beside it.
  useEffect(() => () => { benchmarkControllerRef.current?.abort(); }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    setLatestBenchmark(loadLatestPdfBenchmarkResult());
    setLatestRenderBenchmark(loadLatestRenderDecodeBenchmarkResult());
    setLatestOcrBenchmark(loadLatestOcrBenchmarkResult());
    setLatestOcrBoostBenchmark(loadLatestOcrBoostBenchmarkResult());
    dialogRef.current?.focus?.();

    /** @param {KeyboardEvent} event */
    const handleEscape = (event) => {
      if (String(event?.key || '') !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose?.();
    };

    document.addEventListener('keydown', handleEscape, true);
    window.addEventListener('keydown', handleEscape, true);
    return () => {
      document.removeEventListener('keydown', handleEscape, true);
      window.removeEventListener('keydown', handleEscape, true);
    };
  }, [isOpen, onClose]);

  const diagnostics = useMemo(() => collectSupportDiagnostics({
    latestPdfBenchmark: latestBenchmark,
    latestRenderDecodeBenchmark: latestRenderBenchmark,
    latestOcrBenchmark,
    latestOcrBoostBenchmark,
  }), [latestBenchmark, latestOcrBenchmark, latestOcrBoostBenchmark, latestRenderBenchmark]);

  const downloadDiagnostics = useCallback(() => {
    downloadJsonFile('opendocviewer-diagnostics.json', collectSupportDiagnostics({
      latestPdfBenchmark: latestBenchmark,
      latestRenderDecodeBenchmark: latestRenderBenchmark,
      latestOcrBenchmark,
      latestOcrBoostBenchmark,
    }));
  }, [latestBenchmark, latestOcrBenchmark, latestOcrBoostBenchmark, latestRenderBenchmark]);

  const reloadResourceFiles = useCallback(async () => {
    setResourceReloadState({
      status: 'running',
      message: t('about.resources.reloadRunning', { defaultValue: 'Reloading resource files…' }),
    });

    try {
      const now = new Date();
      const token = [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0'),
        String(now.getHours()).padStart(2, '0'),
        String(now.getMinutes()).padStart(2, '0'),
        String(now.getSeconds()).padStart(2, '0'),
      ].join('');

      try {
        window.localStorage.setItem(I18N_VERSION_STORAGE_KEY, token);
      } catch {
        // Resource reload still works in-memory when localStorage is unavailable.
      }

      await i18n.reloadResources([currentLanguageOf(i18n)], ['common']);
      // Shows the reloaded texts. Read again: the user may have changed language during the reload.
      await i18n.changeLanguage(currentLanguageOf(i18n));

      setResourceReloadState({
        status: 'done',
        message: t('about.resources.reloadDone', { defaultValue: 'Resource files were reloaded.' }),
      });
    } catch (error) {
      setResourceReloadState({
        status: 'error',
        message: t('about.resources.reloadError', {
          error: String(error?.message || error),
          defaultValue: `Resource reload failed: ${String(error?.message || error)}`,
        }),
      });
    }
  }, [i18n, t]);

  const downloadBenchmark = useCallback(() => {
    if (!latestBenchmark) return;
    downloadJsonFile('opendocviewer-pdf-benchmark.json', latestBenchmark);
  }, [latestBenchmark]);

  const downloadRenderBenchmark = useCallback(() => {
    if (!latestRenderBenchmark) return;
    downloadJsonFile('opendocviewer-render-decode-benchmark.json', latestRenderBenchmark);
  }, [latestRenderBenchmark]);

  const downloadOcrBenchmark = useCallback(() => {
    if (!latestOcrBenchmark) return;
    downloadJsonFile('opendocviewer-ocr-benchmark.json', latestOcrBenchmark);
  }, [latestOcrBenchmark]);

  const downloadOcrBoostBenchmark = useCallback(() => {
    if (!latestOcrBoostBenchmark) return;
    downloadJsonFile('opendocviewer-ocr-boost-benchmark.json', latestOcrBoostBenchmark);
  }, [latestOcrBoostBenchmark]);

  const runBenchmark = useCallback(async () => {
    if (!benchmarkEnabled || typeof onRunPdfBenchmark !== 'function') return;
    setBenchmarkState({
      status: 'running',
      message: t('about.diagnostics.benchmarkRunning', { defaultValue: 'Running PDF benchmark…' }),
    });
    try {
      const result = await onRunPdfBenchmark({
        signal: startBenchmarkSignal(),
        onProgress: (event) => {
          const completed = Math.max(0, Number(event?.completedRuns || 0));
          const total = Math.max(1, Number(event?.totalRuns || 1));
          if (event?.phase === 'running') {
            const scenario = String(event?.scenarioLabel || '').trim();
            setBenchmarkState({
              status: 'running',
              message: t('about.diagnostics.benchmarkProgress', {
                current: completed + 1,
                total,
                scenario,
                defaultValue: scenario
                  ? `Running benchmark ${completed + 1} of ${total}: ${scenario}…`
                  : `Running benchmark ${completed + 1} of ${total}…`,
              }),
            });
          }
        },
      });
      setLatestBenchmark(result);
      setBenchmarkState({
        status: 'done',
        message: t('about.diagnostics.benchmarkDone', { defaultValue: 'Benchmark completed.' }),
      });
    } catch (error) {
      setBenchmarkState({
        status: 'error',
        message: t('about.diagnostics.benchmarkError', {
          error: String(error?.message || error),
          defaultValue: `Benchmark failed: ${String(error?.message || error)}`,
        }),
      });
    }
  }, [benchmarkEnabled, onRunPdfBenchmark, startBenchmarkSignal, t]);

  const runRenderBenchmark = useCallback(async () => {
    if (!renderBenchmarkEnabled || typeof onRunRenderBenchmark !== 'function') return;
    setRenderBenchmarkState({
      status: 'running',
      message: t('about.diagnostics.renderBenchmarkRunning', { defaultValue: 'Running render/decode benchmark…' }),
    });
    try {
      const result = await onRunRenderBenchmark({
        signal: startBenchmarkSignal(),
        onProgress: (event) => {
          const completed = Math.max(0, Number(event?.completedRuns || 0));
          const total = Math.max(1, Number(event?.totalRuns || 1));
          const renderedPages = Math.max(0, Number(event?.renderedPages || 0));
          const pageCount = Math.max(0, Number(event?.pageCount || 0));
          if (event?.phase === 'running') {
            const scenario = String(event?.scenarioLabel || '').trim();
            const pageProgress = pageCount > 0 ? `${renderedPages}/${pageCount}` : '';
            setRenderBenchmarkState({
              status: 'running',
              message: t('about.diagnostics.renderBenchmarkProgress', {
                current: completed + 1,
                total,
                scenario,
                renderedPages,
                pageCount,
                pageProgress,
                defaultValue: scenario
                  ? `Running render/decode benchmark ${completed + 1} of ${total}: ${scenario}${pageProgress ? ` (${pageProgress} pages)` : ''}…`
                  : `Running render/decode benchmark ${completed + 1} of ${total}…`,
              }),
            });
          }
        },
      });
      setLatestRenderBenchmark(result);
      setRenderBenchmarkState({
        status: 'done',
        message: t('about.diagnostics.renderBenchmarkDone', { defaultValue: 'Render/decode benchmark completed.' }),
      });
    } catch (error) {
      setRenderBenchmarkState({
        status: 'error',
        message: t('about.diagnostics.renderBenchmarkError', {
          error: String(error?.message || error),
          defaultValue: `Render/decode benchmark failed: ${String(error?.message || error)}`,
        }),
      });
    }
  }, [onRunRenderBenchmark, renderBenchmarkEnabled, startBenchmarkSignal, t]);

  const runOcrBenchmark = useCallback(async () => {
    if (!ocrBenchmarkEnabled || typeof onRunOcrBenchmark !== 'function') return;
    setOcrBenchmarkState({
      status: 'running',
      message: t('about.diagnostics.ocrBenchmarkRunning', { defaultValue: 'Running OCR benchmark…' }),
    });
    try {
      const result = await onRunOcrBenchmark({
        signal: startBenchmarkSignal(),
        onProgress: (event) => {
          if (event?.phase !== 'running') return;
          const completed = Math.max(0, Number(event?.completedRuns || 0));
          const total = Math.max(1, Number(event?.totalRuns || 1));
          const completedPages = Math.max(0, Number(event?.completedPages || 0));
          const pageCount = Math.max(0, Number(event?.pageCount || 0));
          const scenario = String(event?.scenarioLabel || '').trim();
          const pageProgress = pageCount > 0 ? `${completedPages}/${pageCount}` : '';
          setOcrBenchmarkState({
            status: 'running',
            message: t('about.diagnostics.ocrBenchmarkProgress', {
              current: completed + 1,
              total,
              scenario,
              pageProgress,
              defaultValue: `Running OCR benchmark ${completed + 1} of ${total}: ${scenario}${pageProgress ? ` (${pageProgress} pages)` : ''}…`,
            }),
          });
        },
      });
      setLatestOcrBenchmark(result);
      setOcrBenchmarkState({
        status: 'done',
        message: t('about.diagnostics.ocrBenchmarkDone', { defaultValue: 'OCR benchmark completed.' }),
      });
    } catch (error) {
      setOcrBenchmarkState({
        status: 'error',
        message: t('about.diagnostics.ocrBenchmarkError', {
          error: String(error?.message || error),
          defaultValue: `OCR benchmark failed: ${String(error?.message || error)}`,
        }),
      });
    }
  }, [ocrBenchmarkEnabled, onRunOcrBenchmark, startBenchmarkSignal, t]);

  const runOcrBoostBenchmark = useCallback(async () => {
    if (!ocrBoostBenchmarkEnabled || typeof onRunOcrBoostBenchmark !== 'function') return;
    setOcrBoostBenchmarkState({
      status: 'running',
      message: t('about.diagnostics.ocrBoostBenchmarkRunning', { defaultValue: 'Running OCR boost benchmark…' }),
    });
    try {
      const result = await onRunOcrBoostBenchmark({
        signal: startBenchmarkSignal(),
        onProgress: (event) => {
          if (event?.phase !== 'running') return;
          const completed = Math.max(0, Number(event?.completedRuns || 0));
          const total = Math.max(1, Number(event?.totalRuns || 1));
          const completedPages = Math.max(0, Number(event?.completedPages || 0));
          const pageCount = Math.max(0, Number(event?.pageCount || 0));
          const workerCount = Math.max(0, Number(event?.workerCount || 0));
          const scenario = String(event?.scenarioLabel || '').trim();
          if (event?.skipped) {
            // `skipReason` is the raw enum ('cores'/'memory'), which is not a sentence in any
            // language: the localized explanation is built from `skipFacts`, and the English
            // `skipDetail` is the fallback for a reason this build does not know.
            const skipReason = String(event?.skipReason || '').trim();
            const skipDetail = String(event?.skipDetail || '').trim();
            const facts = event?.skipFacts && typeof event.skipFacts === 'object' ? event.skipFacts : {};
            const skipWorkers = Math.max(0, Number(facts.workerCount || workerCount || 0));
            const cores = Math.max(0, Number(facts.cores || 0));
            const neededMiB = Math.max(0, Number(facts.neededMiB || 0));
            const budgetMiB = Math.max(0, Number(facts.budgetMiB || 0));
            let reason = skipDetail;
            if (skipReason === 'cores' && skipWorkers > 0 && cores > 0) {
              reason = t('about.diagnostics.ocrBoostBenchmarkSkipCores', {
                workerCount: skipWorkers,
                cores,
                defaultValue: `${skipWorkers} workers exceed the ${cores} logical cores of this client`,
              });
            } else if (skipReason === 'memory' && skipWorkers > 0 && neededMiB > 0 && budgetMiB > 0) {
              reason = t('about.diagnostics.ocrBoostBenchmarkSkipMemory', {
                workerCount: skipWorkers,
                neededMiB,
                budgetMiB,
                defaultValue: `${skipWorkers} workers need about ${neededMiB} MiB, above the ${budgetMiB} MiB budget`,
              });
            }
            setOcrBoostBenchmarkState({
              status: 'running',
              message: t('about.diagnostics.ocrBoostBenchmarkSkipped', {
                scenario,
                skipReason: reason,
                defaultValue: reason
                  ? `Skipped ${scenario}: ${reason}.`
                  : `Skipped ${scenario}.`,
              }),
            });
            return;
          }
          const pageProgress = pageCount > 0 ? `${completedPages}/${pageCount}` : '';
          setOcrBoostBenchmarkState({
            status: 'running',
            message: t('about.diagnostics.ocrBoostBenchmarkProgress', {
              current: completed + 1,
              total,
              scenario,
              completedPages,
              pageCount,
              pageProgress,
              workerCount,
              defaultValue: scenario
                ? `Running OCR boost benchmark ${completed + 1} of ${total}: ${scenario}${pageProgress ? ` (${pageProgress} pages` : ''}${workerCount > 0 ? `${pageProgress ? ', ' : ' ('}${workerCount} workers` : ''}${pageProgress || workerCount > 0 ? ')' : ''}…`
                : `Running OCR boost benchmark ${completed + 1} of ${total}…`,
            }),
          });
        },
      });
      setLatestOcrBoostBenchmark(result);
      setOcrBoostBenchmarkState({
        status: 'done',
        message: t('about.diagnostics.ocrBoostBenchmarkDone', { defaultValue: 'OCR boost benchmark completed.' }),
      });
    } catch (error) {
      setOcrBoostBenchmarkState({
        status: 'error',
        message: t('about.diagnostics.ocrBoostBenchmarkError', {
          error: String(error?.message || error),
          defaultValue: `OCR boost benchmark failed: ${String(error?.message || error)}`,
        }),
      });
    }
  }, [ocrBoostBenchmarkEnabled, onRunOcrBoostBenchmark, startBenchmarkSignal, t]);

  const benchmarkSummary = latestBenchmark?.best
    ? t('about.diagnostics.benchmarkSummary', {
        ms: latestBenchmark.best.durationMs,
        pages: latestBenchmark.pageCount,
        batch: latestBenchmark.best.scenarioLabel || latestBenchmark.best.batchSizeLabel,
        defaultValue: `Best run: ${latestBenchmark.best.durationMs} ms, ${latestBenchmark.pageCount} pages, ${latestBenchmark.best.scenarioLabel || `batch ${latestBenchmark.best.batchSizeLabel}`}.`,
      })
    : t('about.diagnostics.noBenchmark', { defaultValue: 'No PDF benchmark result has been recorded.' });

  const renderBenchmarkSummary = latestRenderBenchmark?.best
    ? t('about.diagnostics.renderBenchmarkSummary', {
        ms: latestRenderBenchmark.best.durationMs,
        pages: latestRenderBenchmark.pageCount,
        scenario: latestRenderBenchmark.best.scenarioLabel,
        defaultValue: `Best render/decode run: ${latestRenderBenchmark.best.durationMs} ms, ${latestRenderBenchmark.pageCount} pages, ${latestRenderBenchmark.best.scenarioLabel}.`,
      })
    : t('about.diagnostics.noRenderBenchmark', { defaultValue: 'No render/decode benchmark result has been recorded.' });

  const ocrBenchmarkSummary = latestOcrBenchmark?.best
    ? t('about.diagnostics.ocrBenchmarkSummary', {
        msPerPage: latestOcrBenchmark.best.msPerPage,
        pages: latestOcrBenchmark.pageCount,
        scenario: latestOcrBenchmark.best.label,
        defaultValue: `Fastest OCR run: ${latestOcrBenchmark.best.msPerPage} ms per page, ${latestOcrBenchmark.pageCount} pages, ${latestOcrBenchmark.best.label}.`,
      })
    : t('about.diagnostics.noOcrBenchmark', { defaultValue: 'No OCR benchmark result has been recorded.' });

  const ocrBoostBenchmarkSummary = latestOcrBoostBenchmark?.best
    ? t('about.diagnostics.ocrBoostBenchmarkSummary', {
        msPerPage: latestOcrBoostBenchmark.best.msPerPage,
        pages: latestOcrBoostBenchmark.pageCount,
        scenario: latestOcrBoostBenchmark.best.label || latestOcrBoostBenchmark.best.scenarioLabel || '',
        defaultValue: `Fastest OCR boost run: ${latestOcrBoostBenchmark.best.msPerPage} ms per page, ${latestOcrBoostBenchmark.pageCount} pages, ${latestOcrBoostBenchmark.best.label || latestOcrBoostBenchmark.best.scenarioLabel || ''}.`,
      })
    : t('about.diagnostics.noOcrBoostBenchmark', { defaultValue: 'No OCR boost benchmark result has been recorded.' });

  if (!isOpen) return null;

  return (
    <div
      className="odv-help-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="odv-about-title"
      data-odv-shortcuts="off"
      onKeyDownCapture={(event) => {
        if (String(event?.key || '') !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        onClose?.();
      }}
      onMouseDown={(event) => {
        if (event.target !== event.currentTarget) return;
        onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        className="odv-help-dialog odv-about-dialog"
        tabIndex={-1}
        data-odv-shortcuts="off"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="odv-help-header">
          <div>
            <h2 id="odv-about-title" className="odv-help-title">
              {t('about.title', { defaultValue: 'About OpenDocViewer' })}
            </h2>
            <p className="odv-help-subtitle">
              {t('about.subtitle', { defaultValue: 'Version, project links, and support contact.' })}
            </p>
          </div>
          <button
            type="button"
            className="odv-help-close-icon"
            onClick={onClose}
            aria-label={t('about.close', { defaultValue: 'Close' })}
            title={t('about.close', { defaultValue: 'Close' })}
          >
            <span className="material-icons" aria-hidden="true">close</span>
          </button>
        </div>

        <div className="odv-help-body odv-about-body">
          <div className="odv-about-grid">
            <div className="odv-about-row">
              <div className="odv-about-label">{t('about.version', { defaultValue: 'Version' })}</div>
              <div className="odv-about-value"><code>{aboutInfo.version}</code></div>
            </div>
            {aboutInfo.buildId ? (
              <div className="odv-about-row">
                <div className="odv-about-label">{t('about.buildId', { defaultValue: 'Build id' })}</div>
                <div className="odv-about-value"><code>{aboutInfo.buildId}</code></div>
              </div>
            ) : null}
            <div className="odv-about-row">
              <div className="odv-about-label">{t('about.project', { defaultValue: 'Project' })}</div>
              <div className="odv-about-value">
                <a href={aboutInfo.githubUrl} target="_blank" rel="noopener noreferrer">{aboutInfo.githubUrl}</a>
              </div>
            </div>
            <div className="odv-about-row">
              <div className="odv-about-label">{t('about.contact', { defaultValue: 'Contact' })}</div>
              <div className="odv-about-value">
                <a href={`mailto:${aboutInfo.contactEmail}`}>{aboutInfo.contactEmail}</a>
              </div>
            </div>
          </div>
          <details className="odv-about-diagnostics">
            <summary>{t('about.diagnostics.summary', { defaultValue: 'Diagnostics' })}</summary>
            <div className="odv-about-diagnostics-actions">
              <button
                type="button"
                className="odv-help-close-button"
                onClick={reloadResourceFiles}
                disabled={resourceReloadState.status === 'running'}
              >
                {resourceReloadState.status === 'running'
                  ? t('about.resources.reloadRunningShort', { defaultValue: 'Reloading…' })
                  : t('about.resources.reload', { defaultValue: 'Reload resource files' })}
              </button>
              <button type="button" className="odv-help-close-button" onClick={downloadDiagnostics}>
                {t('about.diagnostics.download', { defaultValue: 'Download diagnostics JSON' })}
              </button>
              {benchmarkEnabled ? (
                <button
                  type="button"
                  className="odv-help-close-button"
                  onClick={runBenchmark}
                  disabled={anyBenchmarkRunning}
                >
                  {benchmarkState.status === 'running'
                    ? t('about.diagnostics.benchmarkRunningShort', { defaultValue: 'Running…' })
                    : t('about.diagnostics.runBenchmark', { defaultValue: 'Run PDF benchmark' })}
                </button>
              ) : null}
              {latestBenchmark ? (
                <button type="button" className="odv-help-close-button" onClick={downloadBenchmark}>
                  {t('about.diagnostics.downloadBenchmark', { defaultValue: 'Download benchmark JSON' })}
                </button>
              ) : null}
              {renderBenchmarkEnabled ? (
                <button
                  type="button"
                  className="odv-help-close-button"
                  onClick={runRenderBenchmark}
                  disabled={anyBenchmarkRunning}
                >
                  {renderBenchmarkState.status === 'running'
                    ? t('about.diagnostics.renderBenchmarkRunningShort', { defaultValue: 'Running…' })
                    : t('about.diagnostics.runRenderBenchmark', { defaultValue: 'Run render/decode benchmark' })}
                </button>
              ) : null}
              {latestRenderBenchmark ? (
                <button type="button" className="odv-help-close-button" onClick={downloadRenderBenchmark}>
                  {t('about.diagnostics.downloadRenderBenchmark', { defaultValue: 'Download render/decode JSON' })}
                </button>
              ) : null}
              {ocrBenchmarkEnabled ? (
                <button
                  type="button"
                  className="odv-help-close-button"
                  data-odv-ocr="benchmark-run"
                  onClick={runOcrBenchmark}
                  disabled={anyBenchmarkRunning}
                >
                  {ocrBenchmarkState.status === 'running'
                    ? t('about.diagnostics.ocrBenchmarkRunningShort', { defaultValue: 'Running…' })
                    : t('about.diagnostics.runOcrBenchmark', { defaultValue: 'Run OCR benchmark' })}
                </button>
              ) : null}
              {latestOcrBenchmark ? (
                <button type="button" className="odv-help-close-button" data-odv-ocr="benchmark-download" onClick={downloadOcrBenchmark}>
                  {t('about.diagnostics.downloadOcrBenchmark', { defaultValue: 'Download OCR benchmark JSON' })}
                </button>
              ) : null}
              {ocrBoostBenchmarkEnabled ? (
                <button
                  type="button"
                  className="odv-help-close-button"
                  data-odv-ocr="boost-benchmark-run"
                  onClick={runOcrBoostBenchmark}
                  disabled={anyBenchmarkRunning}
                >
                  {ocrBoostBenchmarkState.status === 'running'
                    ? t('about.diagnostics.ocrBoostBenchmarkRunningShort', { defaultValue: 'Running…' })
                    : t('about.diagnostics.runOcrBoostBenchmark', { defaultValue: 'Run OCR boost benchmark' })}
                </button>
              ) : null}
              {latestOcrBoostBenchmark ? (
                <button type="button" className="odv-help-close-button" data-odv-ocr="boost-benchmark-download" onClick={downloadOcrBoostBenchmark}>
                  {t('about.diagnostics.downloadOcrBoostBenchmark', { defaultValue: 'Download OCR boost benchmark JSON' })}
                </button>
              ) : null}
            </div>
            {benchmarkEnabled || latestBenchmark ? (
              <p className={`odv-about-diagnostics-status is-${benchmarkState.status}`}>
                {benchmarkState.message || benchmarkSummary}
              </p>
            ) : null}
            {renderBenchmarkEnabled || latestRenderBenchmark ? (
              <p className={`odv-about-diagnostics-status is-${renderBenchmarkState.status}`}>
                {renderBenchmarkState.message || renderBenchmarkSummary}
              </p>
            ) : null}
            {ocrBenchmarkEnabled || latestOcrBenchmark ? (
              <p className={`odv-about-diagnostics-status is-${ocrBenchmarkState.status}`} data-odv-ocr="benchmark-status" data-odv-ocr-benchmark-state={ocrBenchmarkState.status}>
                {ocrBenchmarkState.message || ocrBenchmarkSummary}
              </p>
            ) : null}
            {ocrBoostBenchmarkEnabled || latestOcrBoostBenchmark ? (
              <p className={`odv-about-diagnostics-status is-${ocrBoostBenchmarkState.status}`} data-odv-ocr="boost-benchmark-status" data-odv-ocr-boost-benchmark-state={ocrBoostBenchmarkState.status}>
                {ocrBoostBenchmarkState.message || ocrBoostBenchmarkSummary}
              </p>
            ) : null}
            {resourceReloadState.message ? (
              <p className={`odv-about-diagnostics-status is-${resourceReloadState.status}`}>
                {resourceReloadState.message}
              </p>
            ) : null}
            <pre className="odv-about-diagnostics-json">
              {JSON.stringify({
                app: diagnostics.app,
                navigator: diagnostics.navigator,
                config: diagnostics.config,
                latestPdfBenchmark: latestBenchmark ? {
                  createdUtc: latestBenchmark.createdUtc,
                  pageCount: latestBenchmark.pageCount,
                  testedStrategies: latestBenchmark.testedStrategies,
                  testedWorkerCounts: latestBenchmark.testedWorkerCounts,
                  testedBatchSizes: latestBenchmark.testedBatchSizes,
                  testedImageLoadConcurrencies: latestBenchmark.testedImageLoadConcurrencies,
                  scenarioCount: latestBenchmark.scenarioCount,
                  best: latestBenchmark.best,
                  bestTimings: latestBenchmark.best?.timings || null,
                } : null,
                latestRenderDecodeBenchmark: latestRenderBenchmark ? {
                  createdUtc: latestRenderBenchmark.createdUtc,
                  pageCount: latestRenderBenchmark.pageCount,
                  testedVariants: latestRenderBenchmark.testedVariants,
                  testedPdfToImageModes: latestRenderBenchmark.testedPdfToImageModes,
                  testedWorkerCounts: latestRenderBenchmark.testedWorkerCounts,
                  scenarioCount: latestRenderBenchmark.scenarioCount,
                  best: latestRenderBenchmark.best,
                  bestRendererStats: latestRenderBenchmark.best?.rendererStats || null,
                } : null,
                latestOcrBenchmark: latestOcrBenchmark ? {
                  createdUtc: latestOcrBenchmark.createdUtc,
                  pageCount: latestOcrBenchmark.pageCount,
                  hardwareConcurrency: latestOcrBenchmark.hardwareConcurrency,
                  languages: latestOcrBenchmark.languages,
                  scenarioCount: Array.isArray(latestOcrBenchmark.scenarios) ? latestOcrBenchmark.scenarios.length : 0,
                  baseline: latestOcrBenchmark.baseline,
                  best: latestOcrBenchmark.best,
                } : null,
                latestOcrBoostBenchmark: latestOcrBoostBenchmark ? {
                  createdUtc: latestOcrBoostBenchmark.createdUtc,
                  pageCount: latestOcrBoostBenchmark.pageCount,
                  hardwareConcurrency: latestOcrBoostBenchmark.hardwareConcurrency,
                  languages: latestOcrBoostBenchmark.languages,
                  scenarioCount: Array.isArray(latestOcrBoostBenchmark.scenarios) ? latestOcrBoostBenchmark.scenarios.length : 0,
                  baseline: latestOcrBoostBenchmark.baseline,
                  best: latestOcrBoostBenchmark.best,
                } : null,
              }, null, 2)}
            </pre>
          </details>
        </div>

        <div className="odv-help-footer">
          <div className="odv-help-footer-start">
            <button
              type="button"
              className="odv-help-close-button"
              onClick={reloadResourceFiles}
              disabled={resourceReloadState.status === 'running'}
            >
              {resourceReloadState.status === 'running'
                ? t('about.resources.reloadRunningShort', { defaultValue: 'Reloading…' })
                : t('about.resources.reload', { defaultValue: 'Reload resource files' })}
            </button>
            {resourceReloadState.message ? (
              <span className={`odv-help-footer-status is-${resourceReloadState.status}`}>
                {resourceReloadState.message}
              </span>
            ) : null}
          </div>
          <button type="button" className="odv-help-close-button" onClick={onClose}>
            {t('about.close', { defaultValue: 'Close' })}
          </button>
        </div>
      </div>
    </div>
  );
}

AboutOverlayDialog.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  benchmarkEnabled: PropTypes.bool,
  onRunPdfBenchmark: PropTypes.func,
  renderBenchmarkEnabled: PropTypes.bool,
  onRunRenderBenchmark: PropTypes.func,
  ocrBenchmarkEnabled: PropTypes.bool,
  onRunOcrBenchmark: PropTypes.func,
  ocrBoostBenchmarkEnabled: PropTypes.bool,
  onRunOcrBoostBenchmark: PropTypes.func,
};
