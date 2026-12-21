// File: src/hooks/useOcrTextLayers.js
/**
 * Runs OCR for the pages near the viewer's focus and exposes the outcomes per page.
 *
 * Loading the document comes before recognising it. While the load is not settled (`loading`,
 * as the provider reports it: the loader's run and the first rendering of every page after
 * it, hooks/useDocumentLoadSettled.js), the queue is paused: nothing is recognised, not even the shown page, so
 * the loader's own workers have the machine and the user sees the document as soon as it can
 * be shown. When the load is done the queue takes over with everything it has. Pages already
 * in flight when a load starts finish, as with every pause. Measured on a four-core client with
 * the 300-page test document recognised as a whole, the pages were all in after 15 s without
 * OCR, 19 s with the window's two engines recognising meanwhile, 31 s with four engines on the
 * whole document and 93 s with eight.
 *
 * The hook is inert until the OCR module has arrived (useOcrModule.js hands it over only when
 * `ocr.enabled` is the literal true), so on the default code path it holds an empty map and
 * creates nothing. With the module it builds one engine (or a pool sized for the client by
 * `ocr.workerCount` and `ocr.workerPolicy`, which recognises as many pages at a time as are
 * pending and the pool allows), one in-memory result cache, one PDF
 * text prober and one page queue for the session; feeds the queue the window around the focus
 * pages (src/ocr/window.js) every time the pages or the focus change; pauses it while the viewer
 * says so (print PDF preparation, hard memory pressure, two pages being compared); drops a document's outcomes when the
 * document leaves; and terminates the worker after a minute without work so its WebAssembly
 * memory is released (the next page starts it again). Recognition input is the page image the
 * viewer already rendered (`ensurePageAsset`), so no page is rasterised twice; the module's
 * prepareOcrImage measures it and removes ruling lines on a private copy that is released right
 * after (the displayed image and printing are never touched), in the module's preparation
 * worker, which the hook ends on unmount (src/ocr/imagePreparer.js). With `ocr.speech.autoDetectLanguage`
 * on (the default) each finished page's text is given a language guess among the viewer's OCR
 * languages (src/ocr/detectLanguage.js), which read-aloud and the text layer's
 * `lang` use; the guess is one pass over the page's words.
 *
 * With `ocr.boost.enabled` (off by default) the hook also owns the boost's triggers: the engine
 * is then always a pool, and a boost control (src/ocr/boost.js) may raise its ceiling above the
 * cautious count while the user is idle. The ways in are the configured triggers: no input for
 * `idleAfterMs` (pointer, keys, wheel and touch on the window; a pointer move counts only once
 * the pointer has travelled `pointerTravelPx`, so a pointer resting on the page is not
 * input), a hidden tab, and the toolbar's
 * search over the whole document waiting for pages (`searchOpen`); each applies only while
 * more pages are pending than the cautious count can take, and never while the viewer is still
 * loading the document (`loading`, when the whole queue is paused): a user who waits for the
 * document to appear gives no input either, and a boost then would take the cores from the very
 * thing they wait for. The first input ends the boosted state at once, and so do the end of
 * the work and the start of a load. The control measures with a small synthetic
 * reference page (src/ocr/referencePage.js), drawn once; where none can be drawn, or where
 * `ocr.workerCount` is set by hand, or where the client has no room above the cautious count,
 * there is no boost and nothing listens. The state is exposed as `ocrBoost`.
 *
 * Without recognition (`pdfTextLayer.enabled` with `ocr.enabled` off: the module is then its
 * text-only entry, src/ocr/pdfText.js, which has no engine to build, and that is how the hook
 * tells; `recognition` false says the same by hand) the hook builds no engine and no boost,
 * and asks for no page image: the queue only reads the text a PDF page already carries and
 * skips every other page (reason `recognition-off`). Reading is cheap, so the whole document is
 * always planned then, whatever `ocr.recognizeWholeDocument` says, and the search covers every
 * page that has text; a page joins as soon as it is loaded, since its text does not need the
 * page's render. Loading still comes first, and the pauses apply as above.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import logger from '../logging/systemLogger.js';
import { ocrPageKeyOf } from '../utils/ocrPageKey.js';
import {
  getOcrLanguages, isOcrBoostEnabled, isOcrWholeDocumentEnabled, isSpeechLanguageAutoDetectEnabled, normalizeOcrBoostConfig,
} from '../utils/runtimeConfig.js';
import { speechLanguagesForOcr } from '../utils/ocrLanguageCodes.js';

/** Idle time after which the OCR worker is terminated to free its memory. */
export const OCR_IDLE_SHUTDOWN_MS = 60000;

/**
 * PDF pages read at a time while nothing is recognised (`pdfTextLayer.enabled` with OCR off).
 * Reading a page's own text is pdf.js work of milliseconds, so two at a time keeps the queue
 * moving without a burst on the main thread; the prober keeps as many documents open
 * (src/ocr/pdfTextProbe.js DEFAULT_OPEN_PDF_DOCUMENTS).
 */
export const PDF_TEXT_ONLY_CONCURRENCY = 2;

/**
 * Window events that count as input for the boost: they end the boosted state and restart the
 * idle clock. A `pointermove` does so only once the pointer has travelled
 * (`ocr.boost.pointerTravelPx`); the others always do.
 */
export const OCR_BOOST_ACTIVITY_EVENTS = Object.freeze(['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']);

/**
 * How far (CSS pixels) the pointer must travel before a pointer move counts as input for the
 * boost, where the site says nothing else (`ocr.boost.pointerTravelPx`, whose default this
 * is). A pointer that rests on the page is not still as the browser reports it: a hand on a
 * mouse or a finger on a trackpad jitters by a pixel or two, and a browser may report a move
 * without travel when the content under the pointer changes (the specification says it should
 * not, and not every browser follows it). Counted as input, such moves keep the idle clock
 * from ever running out and end a boost that had started, for a user who is doing nothing.
 */
export const OCR_BOOST_POINTER_SLOP_PX = 16;

/**
 * Tell pointer moves that travel from those that do not. The first move only gives the pointer
 * a resting place; after that a move counts once it is `slopPx` or more from that place, which
 * then moves there. So jitter around a point never counts, however long it goes on, and a
 * pointer that is moved on purpose counts within a few pixels. A move without a position
 * counts, since nothing says it did not travel. Each kind of pointer (`pointerType`: mouse,
 * pen, touch) has a resting place of its own, so a pen hovering in one place and a mouse
 * resting in another are both at rest.
 *
 * @param {number=} slopPx
 * @returns {function(*): boolean}  True when the move is input.
 */
export function createPointerTravelFilter(slopPx = OCR_BOOST_POINTER_SLOP_PX) {
  // Read as runtimeConfig.js reads the key: a finite number, or the default.
  const slop = typeof slopPx === 'number' && Number.isFinite(slopPx) ? Math.max(0, slopPx) : OCR_BOOST_POINTER_SLOP_PX;
  /** Resting place per pointer type: a handful of entries at most. */
  const resting = new Map();
  return (event) => {
    const x = Number(event?.clientX);
    const y = Number(event?.clientY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return true;
    const kind = String(event?.pointerType || '');
    const rest = resting.get(kind);
    if (!rest) {
      resting.set(kind, { x, y });
      return false;
    }
    if (Math.hypot(x - rest.x, y - rest.y) < slop) return false;
    rest.x = x;
    rest.y = y;
    return true;
  };
}

/** Queue statuses (src/ocr/queue.js OCR_PAGE_STATUS) of a page still to do. */
const OCR_BOOST_PENDING_STATUSES = new Set(['queued', 'probing', 'recognizing']);

/** @returns {(Object|null)} The boost configuration when the boost is on, else null. */
function readBoostConfig() {
  return isOcrBoostEnabled() ? normalizeOcrBoostConfig() : null;
}

/** @returns {number} `navigator.hardwareConcurrency`, or 0 when unknown. */
function reportedThreads() {
  return typeof navigator !== 'undefined' ? Math.max(0, Math.floor(Number(navigator.hardwareConcurrency)) || 0) : 0;
}

const EMPTY_PAGES = Object.freeze({});

/**
 * @param {Object} options
 * @param {(Object|null)} options.ocrModule  The loaded OCR module, or null while OCR is off.
 * @param {Array<Object>} options.allPages  Viewer pages.
 * @param {Array<number>} options.focusPageIndexes  Indexes into allPages: displayed page first.
 * @param {boolean} options.ready  True once the first page is shown; nothing runs before.
 * @param {boolean} options.paused  True while the viewer wants no new OCR work started.
 * @param {function(string): Promise<(ArrayBuffer|null)>} options.readSourceArrayBuffer
 * @param {function(number, string): Promise<(string|null)>} options.ensurePageAsset
 *   `(pageIndex, 'full')` to the rendered page's object URL.
 * @param {(function(number, string): void|null)=} options.releasePageAsset  `(pageIndex, url)`
 *   drops that render of the page again; called for a page rendered only for OCR (beyond the
 *   window) once its bytes are in hand, so the whole document does not pile up renders. The
 *   URL names the render, so a newer one is left alone. Optional.
 * @param {number=} options.idleShutdownMs  Default OCR_IDLE_SHUTDOWN_MS.
 * @param {boolean=} options.wholeDocument  Queue the rest of the document after the window
 *   (`ocr.recognizeWholeDocument`); default from the runtime configuration. The outcome cache
 *   is then bounded by the page count, so no planned page's outcome is dropped and recognised
 *   again.
 * @param {boolean=} options.searchOpen  True while the toolbar's search over the whole document
 *   is open with a term: one of the boost's ways in. Default false.
 * @param {boolean=} options.loading  True while the viewer is still loading the document's
 *   pages. Loading comes first, since it is what the user waits for: until it is done the
 *   queue is paused (nothing new is recognised, so no engine competes with the loader's
 *   workers), the boost stays out, and a boosted state ends. Default false.
 * @param {(Object|null)=} options.boost  The boost configuration (runtimeConfig.js
 *   normalizeOcrBoostConfig), or null for no boost; left out, it is read from the runtime
 *   configuration once (a fresh object every render would restart the runtime every render).
 * @param {number=} options.hardwareThreads  Logical threads the boost may plan with; default
 *   `navigator.hardwareConcurrency`.
 * @param {boolean=} options.recognition  Default true: pages are recognised when the module
 *   can (the full module; its text-only entry never can). False reads PDF pages' own text only
 *   whatever the module is: no engine, no boost.
 * @returns {{ ocrPages: Object<string, Object>, ocrEngineFailure: (string|null), ocrBoost: (Object|null) }}
 *   `ocrPages` maps utils/ocrPageKey.js keys to outcomes (`status` done/skipped/failed with
 *   text, words and image size, or a transient queued/probing/recognizing state). `ocrBoost`
 *   is the boost control's state (`inspect()` of src/ocr/boost.js), or null without a boost.
 */
export default function useOcrTextLayers({
  ocrModule,
  allPages,
  focusPageIndexes,
  ready,
  paused,
  readSourceArrayBuffer,
  ensurePageAsset,
  releasePageAsset = null,
  idleShutdownMs = OCR_IDLE_SHUTDOWN_MS,
  wholeDocument = isOcrWholeDocumentEnabled(),
  searchOpen = false,
  loading = false,
  boost: boostOption,
  hardwareThreads = reportedThreads(),
  recognition = true,
}) {
  // Recognition needs the full module; its text-only entry (src/ocr/pdfText.js, what the loader
  // hands over while only `pdfTextLayer.enabled` is on) has no engine to build.
  const recognizes = recognition !== false && typeof ocrModule?.createConfiguredOcrEngine === 'function';
  // Read once: the runtime effect depends on it, and the accessors hand out a new object every call.
  const boost = useMemo(() => (boostOption === undefined ? readBoostConfig() : boostOption), [boostOption]);
  const [snapshot, setSnapshot] = useState({ pages: EMPTY_PAGES, engineFailure: null });
  const [boostState, setBoostState] = useState(/** @type {(Object|null)} */ (null));
  const runtimeRef = useRef(/** @type {(Object|null)} */ (null));
  /** The boost control and its triggers while the boost is on: `{ controller, onPlanned, detach }`. */
  const boostRef = useRef(/** @type {(Object|null)} */ (null));
  /** What the last window plan decided for the pages in flight, for the boost to restore. */
  const planRef = useRef({ concurrency: 1 });
  const pausedRef = useRef(Boolean(paused) || !ready || Boolean(loading));
  pausedRef.current = Boolean(paused) || !ready || Boolean(loading);
  const searchOpenRef = useRef(Boolean(searchOpen));
  searchOpenRef.current = Boolean(searchOpen);
  const loadingRef = useRef(Boolean(loading));
  loadingRef.current = Boolean(loading);
  const allPagesRef = useRef(allPages);
  allPagesRef.current = allPages;
  const ensurePageAssetRef = useRef(ensurePageAsset);
  ensurePageAssetRef.current = ensurePageAsset;
  const readSourceRef = useRef(readSourceArrayBuffer);
  readSourceRef.current = readSourceArrayBuffer;
  const releasePageAssetRef = useRef(releasePageAsset);
  releasePageAssetRef.current = releasePageAsset;
  /** Viewer indexes of the current window (focus pages and neighbours): never released. */
  const windowIndexesRef = useRef(/** @type {Set<number>} */ (new Set()));
  const idleTimerRef = useRef(/** @type {*} */ (null));

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  // One runtime per module arrival: engine, cache, prober and queue live until unmount.
  useEffect(() => {
    if (!ocrModule) return undefined;
    let active = true;
    const cache = ocrModule.createOcrResultCache();
    // One engine, or a pool behind the same interface sized for the client (a manual
    // `ocr.workerCount`, or the automatic plan's capacity from cores and memory); the queue runs
    // up to that many pages at a time, lowered to what the pending pages warrant each time the
    // window is planned (resolveOcrConcurrency), since an engine the queue never reaches is
    // never started.
    // With the boost on the engine is always a pool, which the boost control resizes.
    // Without recognition there is no engine at all: the queue reads PDF pages' own text only.
    const boostWanted = recognizes && Boolean(boost?.enabled) && typeof ocrModule.createOcrBoostController === 'function';
    const { engine, setup, workerCount } = recognizes
      ? ocrModule.createConfiguredOcrEngine(undefined, boostWanted ? { pool: true } : {})
      : { engine: null, setup: null, workerCount: PDF_TEXT_ONLY_CONCURRENCY };
    const prober = ocrModule.createPdfTextProber({
      readSourceArrayBuffer: (sourceKey) => readSourceRef.current(sourceKey),
    });
    const getPageImage = async (candidate) => {
      const url = await ensurePageAssetRef.current(candidate.viewerIndex, 'full');
      if (!url) throw new Error('Page image is unavailable');
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Page image could not be read (${response.status})`);
      const blob = await response.blob();
      // A page rendered only for OCR (beyond the window, the whole document asked for) is
      // released again as soon as its bytes are in hand, so a long document does not pile up
      // hundreds of page renders; a page the user has reached meanwhile is left to the viewer.
      if (candidate.renderedForOcr && !windowIndexesRef.current.has(candidate.viewerIndex)) {
        // The URL names the render to drop: a newer one (the viewer re-rendered meanwhile) stays.
        try { releasePageAssetRef.current?.(candidate.viewerIndex, url); } catch { /* the viewer keeps it */ }
      }
      // prepareOcrImage measures the fetched bytes themselves and removes ruling lines on a
      // private copy (the displayed image is never touched). The page entry's
      // realWidth/realHeight also track thumbnail commits and resolution boosts, so they may
      // describe other pixels than this blob: they are only the fallback where the browser
      // cannot decode the image.
      const page = allPagesRef.current?.[candidate.viewerIndex];
      return ocrModule.prepareOcrImage(blob, {
        fallbackSize: { width: Math.max(0, Number(page?.realWidth) || 0), height: Math.max(0, Number(page?.realHeight) || 0) },
      });
    };
    // The language guess chooses among the OCR languages only (what the viewer can recognise
    // and the reading-language setting offers); off when the site turned it off.
    const languageCandidates = isSpeechLanguageAutoDetectEnabled() ? speechLanguagesForOcr(getOcrLanguages()) : [];
    const detectLanguage = languageCandidates.length > 0 && typeof ocrModule.detectTextLanguage === 'function'
      ? (outcome) => ocrModule.detectTextLanguage((outcome.words || []).map((word) => word?.text), languageCandidates).language
      : null;
    const queue = ocrModule.createOcrQueue({
      engine,
      recognition: recognizes,
      concurrency: Math.max(1, Math.floor(Number(workerCount)) || 1),
      cache,
      probeTextLayer: (sourceKey, pageIndex) => prober.probe(sourceKey, pageIndex),
      getPageImage,
      detectLanguage,
      log: logger,
      onChange: (next) => {
        if (active) setSnapshot({ pages: next.pages, engineFailure: next.engineFailure });
      },
      onBusy: clearIdleTimer,
      onIdle: () => {
        // The work is done: nothing to boost for until more pages come.
        boostRef.current?.controller.disengage('done');
        clearIdleTimer();
        idleTimerRef.current = setTimeout(() => {
          idleTimerRef.current = null;
          if (!active || queue.isBusy()) return;
          void queue.releaseEngineIfIdle();
          void prober.releaseAll();
        }, Math.max(0, Number(idleShutdownMs) || 0));
      },
    });
    runtimeRef.current = { queue, prober, cache, setup, workerCount };
    if (boostWanted) {
      const cautious = Math.max(1, Math.floor(Number(workerCount)) || 1);
      const plan = setup?.workerPlan;
      if (plan && plan.automatic === false) {
        logger.debug('OCR boost is off: ocr.workerCount is set by hand', { workerCount: cautious });
      } else if (typeof engine.resize !== 'function') {
        logger.debug('OCR boost is off: the engine is not a pool');
      } else {
        const memoryCap = Number.isFinite(Number(plan?.caps?.memory)) ? Number(plan.caps.memory) : Infinity;
        const max = Math.min(hardwareThreads, memoryCap, boost.maxWorkerCount);
        const levels = ocrModule.planOcrBoostLevels({ cautious, threads: hardwareThreads, max });
        if (levels.length === 0) {
          logger.debug('OCR boost has no room above the cautious count', { cautious, threads: hardwareThreads, memoryCap, maxWorkerCount: boost.maxWorkerCount });
        } else {
          // The reference page is drawn once; without a canvas there is no yardstick and no boost.
          void Promise.resolve(ocrModule.createOcrReferencePage()).then((referencePage) => {
            if (!active) return;
            if (!referencePage) {
              logger.debug('OCR boost is off: no canvas for the reference page');
              return;
            }
            boostRef.current = attachBoost({
              ocrModule, engine, queue, cautious, levels, referencePage, config: boost, planRef, pausedRef, searchOpenRef, loadingRef,
              onChange: (next) => { if (active) setBoostState(next); },
            });
            setBoostState(boostRef.current.controller.inspect());
          }, (error) => {
            logger.debug('OCR boost is off: the reference page could not be drawn', { error: String(error?.message || error) });
          });
        }
      }
    }
    return () => {
      active = false;
      clearIdleTimer();
      runtimeRef.current = null;
      boostRef.current?.detach();
      boostRef.current = null;
      setBoostState(null);
      queue.dispose();
      void prober.releaseAll();
      // The preparation worker is shared by the module; nothing uses it once the queue is gone.
      ocrModule.disposeOcrImagePreparer?.();
      setSnapshot({ pages: EMPTY_PAGES, engineFailure: null });
    };
  }, [boost, clearIdleTimer, hardwareThreads, idleShutdownMs, ocrModule, recognizes]);

  // The search over the whole document is one of the ways in; it also ends when the search closes.
  useEffect(() => {
    const control = boostRef.current;
    if (!control) return;
    if (searchOpen) control.onPlanned();
    else control.controller.disengage('search closed');
  }, [searchOpen]);

  // A load takes the cores back at once; when it is done, the ways in are looked at again.
  useEffect(() => {
    const control = boostRef.current;
    if (!control) return;
    if (loading) {
      // Paused first: ending the boost hands the queue its cautious count and pumps it, which
      // must not start a page at the very moment the load begins.
      runtimeRef.current?.queue.setPaused(true);
      control.controller.disengage('loading');
    } else {
      control.onPlanned();
    }
  }, [loading]);

  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    // The load is a pause like the others: nothing new starts until the loader is done.
    runtime.queue.setPaused(Boolean(paused) || !ready || Boolean(loading));
  }, [loading, ocrModule, paused, ready]);

  useEffect(() => {
    const runtime = runtimeRef.current;
    if (!runtime) return;
    const pages = Array.isArray(allPages) ? allPages : [];
    const sourceKeys = new Set();
    for (const page of pages) {
      const sourceKey = String(page?.sourceKey || '');
      if (sourceKey) sourceKeys.add(sourceKey);
    }
    runtime.queue.retainSources(sourceKeys);
    void runtime.prober.retainSources(sourceKeys);
    if (!ready) return;
    const windowOrder = ocrModule.planOcrWindow({ focusIndexes: focusPageIndexes, pageCount: pages.length });
    windowIndexesRef.current = new Set(windowOrder);
    // Without recognition the whole document is always planned: reading a page's own text costs
    // milliseconds, and the search is of little use over a handful of pages.
    const whole = wholeDocument || !recognizes;
    const order = whole
      ? ocrModule.planOcrWindow({ focusIndexes: focusPageIndexes, pageCount: pages.length, wholeDocument: true })
      : windowOrder;
    // With the whole document planned, every page's outcome must stay cached while it is
    // planned, or the queue would recognise an evicted page again, without end.
    if (whole && typeof runtime.cache?.setLimit === 'function') runtime.cache.setLimit(pages.length);
    const candidates = [];
    for (const [position, viewerIndex] of order.entries()) {
      const page = pages[viewerIndex];
      if (!page) continue;
      // A page of the window joins the queue once its full-size render exists (the viewer's own
      // prefetch renders neighbours); a failed page is classified and skipped by the queue. A page
      // beyond the window (the whole document asked for) joins once it is loaded: the queue has
      // it rendered on demand through ensurePageAsset, like a page the viewer has not shown, and
      // released again once its bytes are read (`renderedForOcr`).
      const inWindow = position < windowOrder.length;
      // Without recognition no page image is ever read, so the page's render is not waited for.
      const needsRender = inWindow && recognizes;
      if (Number(page.status) !== -1 && (needsRender ? Number(page.fullSizeStatus) !== 1 : Number(page.status) !== 1)) continue;
      const key = ocrPageKeyOf(page);
      if (!key) continue;
      candidates.push({
        key,
        sourceKey: String(page.sourceKey),
        pageIndex: Number(page.pageIndex) || 0,
        viewerIndex,
        page,
        renderedForOcr: recognizes && !inWindow && Number(page.fullSizeStatus) !== 1,
      });
    }
    // Pages in flight for what is still to do: a short window does not start engines it cannot
    // feed, the whole document gets the pool's capacity. Set together with the plan, so the
    // limit never pumps the old plan.
    let concurrency;
    const pending = candidates.filter((entry) => !runtime.cache.has(entry.key)).length;
    if (typeof ocrModule.resolveOcrConcurrency === 'function') {
      concurrency = ocrModule.resolveOcrConcurrency(pending, runtime.setup);
    }
    planRef.current = { concurrency: Math.max(1, Math.floor(Number(concurrency ?? runtime.workerCount)) || 1) };
    // While boosted, the boost's level is the limit; the plan's figure is restored with the cautious count.
    const level = boostRef.current?.controller.level() ?? 0;
    runtime.queue.setWindow(candidates, { concurrency: level > runtime.workerCount ? level : concurrency });
    boostRef.current?.onPlanned();
  }, [allPages, focusPageIndexes, ocrModule, ready, recognizes, wholeDocument]);

  return { ocrPages: snapshot.pages, ocrEngineFailure: snapshot.engineFailure, ocrBoost: boostState };
}

/**
 * Create the boost control and its triggers for one runtime.
 *
 * @param {Object} inputs
 * @returns {{ controller: Object, onPlanned: function(): void, detach: function(): void }}
 */
function attachBoost({ ocrModule, engine, queue, cautious, levels, referencePage, config, planRef, pausedRef, searchOpenRef, loadingRef, onChange }) {
  // The queue's live count of pages still to do (queued, probing or recognising): the boost has
  // work only while more of them wait than the cautious count takes at once, and a level is
  // worth climbing to only while there are pages for that many engines.
  const pendingNow = () => {
    let count = 0;
    for (const entry of Object.values(queue.getSnapshot().pages)) {
      if (OCR_BOOST_PENDING_STATUSES.has(entry?.status)) count += 1;
    }
    return count;
  };
  const controller = ocrModule.createOcrBoostController({
    cautious,
    levels,
    slowdownFraction: config.slowdownFraction,
    log: logger,
    onChange,
    hasRoom: (level) => pendingNow() >= level,
    // The pool's ceiling and the queue's pages in flight follow the level; back at the cautious
    // count the queue gets what the last window plan decided for the pending pages.
    apply: (count) => {
      engine.resize(count);
      queue.setConcurrency(count > cautious ? count : planRef.current.concurrency);
    },
    // The reference page on whichever engine is free: its own recognition time, without the
    // wait for the engine or the engine's start (engine.js recognizeMs).
    probe: () => Promise.resolve(engine.recognize(referencePage)).then((result) => Number(result?.recognizeMs)),
  });
  const triggers = config.triggers;
  let idleTimer = null;
  const clearIdle = () => {
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
  };
  // Worth boosting only while more pages are pending than the cautious count can take at once,
  // and never while the queue is paused, which includes the viewer loading the document (said
  // twice on purpose: the boost must stay out of a load whatever the pause comes to mean).
  const hasWork = () => !pausedRef.current && !loadingRef.current && pendingNow() > cautious;
  const tryEngage = (reason) => {
    if (!hasWork()) return;
    void controller.engage(reason);
  };
  const armIdle = () => {
    clearIdle();
    if (!triggers.idle) return;
    idleTimer = setTimeout(() => {
      idleTimer = null;
      tryEngage('idle');
    }, Math.max(0, Number(config.idleAfterMs) || 0));
  };
  const pointerTravelled = createPointerTravelFilter(config.pointerTravelPx);
  const onActivity = (event) => {
    // A pointer resting on the page is not input (see OCR_BOOST_POINTER_SLOP_PX).
    if (event?.type === 'pointermove' && !pointerTravelled(event)) return;
    controller.disengage('input');
    armIdle();
  };
  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      if (triggers.hidden) tryEngage('hidden');
    } else {
      armIdle();
    }
  };
  const listenerOptions = { passive: true, capture: true };
  if (typeof window !== 'undefined') {
    for (const type of OCR_BOOST_ACTIVITY_EVENTS) window.addEventListener(type, onActivity, listenerOptions);
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
  armIdle();
  const isHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';
  return {
    controller,
    /**
     * After a window plan (or a search opening). Pages arrive while the user does nothing (a
     * document loading, the whole document asked for), so the ways in are looked at again: the
     * search's, the hidden tab's, and the idle clock is restarted when it has run out without
     * work to do, since nothing else would restart it before the next input.
     */
    onPlanned() {
      if (triggers.search && searchOpenRef.current) tryEngage('search');
      if (triggers.hidden && isHidden()) tryEngage('hidden');
      if (triggers.idle && idleTimer === null && controller.inspect().state === 'cautious') armIdle();
    },
    detach() {
      clearIdle();
      if (typeof window !== 'undefined') {
        for (const type of OCR_BOOST_ACTIVITY_EVENTS) window.removeEventListener(type, onActivity, listenerOptions);
      }
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
      controller.disengage('unmount');
    },
  };
}
