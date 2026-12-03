// File: public/odv.config.js
/**
 * OpenDocViewer — Runtime Configuration (public/odv.config.js)
 *
 * INTERNATIONALIZED CONFIG VALUES:
 *   Any user-facing string may be either a plain string (back-compat)
 *   OR a map { [languageCode]: string } — a "LocalizedString".
 *   Example: "Select reason…"  OR  { en: "Select reason…", sv: "Välj orsak…" }
 *
 * Keep stable identifiers (like reason `value`) as plain strings for logging.
 */

/**
 * @typedef {string | Object.<string,string>} LocalizedString
 *
 * @typedef {Object} ReasonFreeText
 * @property {boolean} [required]
 * @property {number}  [maxLen]
 * @property {string|null} [regex]
 * @property {string} [regexFlags]
 * @property {LocalizedString} [placeholder]
 * @property {LocalizedString} [prefix]
 * @property {LocalizedString} [suffix]
 *
 * @typedef {Object} ReasonOption
 * @property {string} value             // stable id sent to logs (keep as plain string)
 * @property {LocalizedString} [label]       // optional localized display label (falls back to value)
 * @property {LocalizedString} [printValue]  // optional localized text used on physical print/log output
 * @property {boolean} [allowFreeText]
 * @property {ReasonFreeText} [input]
 *
 * @typedef {Object} PrintFormatOption
 * @property {string} value                  // stable id for the marker option
 * @property {LocalizedString} [label]       // localized display label
 * @property {LocalizedString} [checkboxLabel] // optional localized checkbox label
 * @property {LocalizedString} [printValue]  // optional localized text used on physical print output
 */

(function (w, d) {
  /**
   * Coerce a value to boolean with a default.
   * @param {*} v
   * @param {boolean} def
   * @returns {boolean}
   */
  function toBool(v, def) { return typeof v === 'boolean' ? v : def; }

  /**
   * @param {*} x
   * @returns {x is Record<string, any>}
   */
  function isObj(x){ return x && typeof x === 'object' && !Array.isArray(x); }

  function isReservedConfigKey(key) {
    return key === '__proto__' || key === 'constructor' || key === 'prototype';
  }

  // Site-only objects and replacement arrays can bypass the recursive merge.
  function stripReservedConfigKeys(value) {
    if (!value || typeof value !== 'object') return value;
    var inputs = [value];
    var copies = [];
    var parents = [[]];
    var needsCopy = [];
    var changed = [];

    // Visit each object once and record the references that may need to be updated.
    for (var i = 0; i < inputs.length; i += 1) {
      var input = inputs[i];
      var copy = Array.isArray(input) ? new Array(input.length) : {};
      copies[i] = copy;
      var keys = Object.keys(input);
      for (var j = 0; j < keys.length; j += 1) {
        var key = keys[j];
        if (isReservedConfigKey(key)) {
          needsCopy[i] = true;
          continue;
        }
        var child = input[key];
        copy[key] = child;
        if (!child || typeof child !== 'object') continue;

        var childIndex = inputs.indexOf(child);
        if (childIndex === -1) {
          childIndex = inputs.length;
          inputs.push(child);
          parents.push([]);
        }
        parents[childIndex].push({ index: i, key: key });
      }
      if (needsCopy[i]) changed.push(i);
    }

    // Only objects that can reach a removed key need copies, even across a cycle.
    for (var k = 0; k < changed.length; k += 1) {
      var index = changed[k];
      var links = parents[index];
      for (var linkIndex = 0; linkIndex < links.length; linkIndex += 1) {
        var link = links[linkIndex];
        copies[link.index][link.key] = copies[index];
        if (!needsCopy[link.index]) {
          needsCopy[link.index] = true;
          changed.push(link.index);
        }
      }
    }
    return needsCopy[0] ? copies[0] : value;
  }

  /**
   * Deep-merge two plain objects. Arrays/primitives are replaced.
   * @param {Record<string, any>} dst
   * @param {Record<string, any>} src
   * @returns {Record<string, any>}
   */
  function deepMerge(dst, src, active){
    if (!isObj(dst)) dst = {};
    if (!isObj(src)) return src === undefined ? dst : src;
    // A pair of objects that is already being merged further up is answered with that merge's
    // own result, so two cyclic inputs end in a cyclic result instead of unbounded recursion.
    active = active || [];
    for (var i = 0; i < active.length; i += 1) {
      if (active[i].dst === dst && active[i].src === src) return active[i].out;
    }
    /** @type {Record<string, any>} */
    var out = {};
    active.push({ dst: dst, src: src, out: out });
    var k;
    for (k in dst) if (!isReservedConfigKey(k) && Object.prototype.hasOwnProperty.call(dst, k)) out[k] = dst[k];
    for (k in src) if (!isReservedConfigKey(k) && Object.prototype.hasOwnProperty.call(src, k)) {
      var dv = out[k], sv = src[k];
      out[k] = (isObj(dv) && isObj(sv)) ? deepMerge(dv, sv, active) : sv;
    }
    active.pop();
    return out;
  }

  function readConfigPath(root, path) {
    var value = root;
    var keys = path.split('.');
    for (var i = 0; i < keys.length; i += 1) {
      var key = keys[i];
      if (isReservedConfigKey(key) || !isObj(value)) return undefined;
      value = value[key];
    }
    return value;
  }

  function writeConfigPath(root, path, value) {
    var keys = path.split('.');
    var target = root;
    for (var i = 0; i < keys.length; i += 1) {
      var key = keys[i];
      if (isReservedConfigKey(key)) return;
      if (i === keys.length - 1) {
        target[key] = value;
        return;
      }
      if (!Object.prototype.hasOwnProperty.call(target, key) || !isObj(target[key])) target[key] = {};
      target = target[key];
    }
  }

  // Runtime readers see the merged configuration, whose canonical defaults would otherwise
  // mask older key names supplied only by the site file. Each row [canonicalPath, olderPath] is
  // therefore resolved against the site file alone, with the readers' own rule (canonical ??
  // older, see src/utils/runtimeConfig.js and src/utils/documentLoadingConfig.js), and the
  // winner is published under the canonical name. An older name never wins over the canonical
  // one: not from another object, and not inside the same object.
  //
  // Rows are listed in the readers' priority order, and the first row that supplies a value
  // settles its canonical path. The row for a whole object comes before the rows for keys
  // inside it; once an older object has been promoted, its keys are read through the canonical
  // path, so an older object is ignored entirely when the site has the canonical object.
  function applySiteAliases(merged, site, aliases) {
    var promoted = [];

    // The site value at a path, counting what earlier rows promoted. null is absent, as for ??.
    function readSite(path) {
      var value = readConfigPath(site, path);
      if (value !== undefined && value !== null) return value;
      for (var i = 0; i < promoted.length; i += 1) {
        var entry = promoted[i];
        if (path === entry.path) return entry.value;
        if (path.indexOf(entry.path + '.') === 0) {
          var nested = readConfigPath(entry.value, path.slice(entry.path.length + 1));
          if (nested !== undefined && nested !== null) return nested;
        }
      }
      return undefined;
    }

    for (var index = 0; index < aliases.length; index += 1) {
      var canonicalPath = aliases[index][0];
      if (readSite(canonicalPath) !== undefined) continue;
      var olderValue = readSite(aliases[index][1]);
      if (olderValue === undefined) continue;
      promoted.push({ path: canonicalPath, value: olderValue });
      var canonicalValue = readConfigPath(merged, canonicalPath);
      // The published value is always an object of its own. Where the merged configuration has
      // no canonical object to merge into (the site set it to null), the older object would
      // otherwise be published as it is, and a later row would write into the site's own object.
      writeOwnedPath(merged, canonicalPath,
        isObj(olderValue) ? deepMerge(isObj(canonicalValue) ? canonicalValue : {}, olderValue) : olderValue);
    }
  }

  // Like writeConfigPath, but every object on the way is replaced by a copy first, so nothing
  // the site file owns is ever written to.
  function writeOwnedPath(root, path, value) {
    var keys = path.split('.');
    var target = root;
    for (var i = 0; i < keys.length; i += 1) {
      var key = keys[i];
      if (isReservedConfigKey(key)) return;
      if (i === keys.length - 1) {
        target[key] = value;
        return;
      }
      var existing = Object.prototype.hasOwnProperty.call(target, key) ? target[key] : undefined;
      target[key] = isObj(existing) ? deepMerge({}, existing) : {};
      target = target[key];
    }
  }

  // Detect our own script tag to infer base paths (works under virtual directories).
  var scriptEl = d.currentScript || (function () {
    var all = d.getElementsByTagName('script');
    for (var i = all.length - 1; i >= 0; i--) {
      var s = all[i].getAttribute && all[i].getAttribute('src');
      if (s && /odv\.config\.js(\?|$)/i.test(s)) return all[i];
    }
    return null;
  })();

  var cfgSrc = scriptEl ? scriptEl.getAttribute('src') : '';
  var abs;
  try {
    abs = new URL(cfgSrc, d.baseURI || w.location.href);
  } catch {
    // URL parsing is only used to infer the deployment base path. If the host supplies an
    // unusual script URL during early bootstrap, fall back quietly before diagnostics exist.
    abs = null;
  }
  var baseHref = abs && abs.pathname
    ? abs.pathname.replace(/\/odv\.config\.js(?:\?.*)?$/i, '/')
    : (w.location.pathname || '/').replace(/[^/]+$/, '/');
  if (!/\/$/.test(baseHref)) baseHref += '/';
  var basePath = baseHref.replace(/\/$/, '');

  var existing = w.__ODV_CONFIG__ || {};
  var siteOverrides = stripReservedConfigKeys(w.__ODV_SITE_CONFIG__ || {});

  // ========================= ACTIVE (mode-less) CONFIG =========================
  // Convention: for worker/concurrency/batch-size knobs, 0 means "auto" unless the local
  // option comment explicitly says otherwise. Threshold fields document their own 0 semantics.
  var ACTIVE_CONFIG = {
    // UI & diagnostics
    exposeStackTraces: toBool(existing.exposeStackTraces, false),
    // Set to true to make the performance overlay available by default.
    // Users can collapse it to a small button, and the browser remembers their choice.
    showPerfOverlay:   toBool(existing.showPerfOverlay,   false),
    metadata: {
      // Controls user-facing document metadata overlays and metadata context-menu actions.
      // Metadata may still be preserved internally for print templates, sorting, diagnostics, etc.
      enabled: true
    },
    pdfSignatures: {
      // Show the small signature symbol on every page thumbnail of a signed PDF file. The
      // document-level symbol next to "Dok {document}" and the toolbar signature overview stay visible
      // when this is false.
      thumbnailPageBadge: true,
      // Symbol colour for a signature the viewer could not check itself ("Not checked in the
      // viewer": format, algorithm, size/time budget, encryption, worker failure). 'ok' (default)
      // shows it green with an information line; 'warning' shows it as a warning. Integrity
      // problems are never shown as less severe. Unknown values fall back to 'ok'.
      uncheckedSeverity: 'ok'
    },
    pdfTextLayer: {
      // Opt-in: show the text a PDF page already carries as a selectable text layer over the
      // page while OCR is off, so the page can be selected, copied, searched and read by a
      // screen reader or read aloud. Only the literal value true turns it on; anything else
      // keeps it off. Nothing is recognised: no OCR engine, worker, WebAssembly or language
      // file is requested and no Content-Security-Policy change is needed. A page without
      // usable text of its own (a scanned page, an image) stays an image. The toolbar's
      // search and read-aloud follow ocr.search and ocr.speech below. With ocr.enabled on
      // this key adds nothing: a PDF page's own text is always read then.
      enabled: false
    },
    ocr: {
      // Opt-in in-browser OCR for scanned pages (TIFF, JPG, PNG and PDF pages without a usable
      // text layer). Only the literal value true turns it on; anything else keeps it off. While
      // off (the default) the OCR module is never imported: no extra download, no worker, no UI,
      // no change in layout, printing, performance or memory. With it on, text is recognized in
      // the browser only, kept in memory for the session and shown as a selectable text layer
      // over the page; nothing is sent anywhere and the source files are never modified.
      // Turning it on also needs 'wasm-unsafe-eval' in the script-src of the site's
      // Content-Security-Policy; see docs-src/runtime-configuration.md.
      enabled: false,
      // Remove the ruling lines of tables and forms from a copy of the page image before
      // recognition (the displayed page and printing are never touched). true (default) keeps
      // the step; only the literal false turns it off. Solid dark lines are removed; light grey
      // and dotted lines are left as they are.
      removeRulingLines: true,
      // Work through the whole document in the background: after the shown page and its
      // neighbours, the remaining pages in reading order, so the search covers every page in
      // time. false (default) recognises only the shown page and its neighbours;
      // only the literal true turns the rest on. Costs CPU in the background on long documents.
      recognizeWholeDocument: false,
      // Pages recognised at the same time, each in its own worker with its own copy of the
      // engine and the language models (so each extra worker costs memory as well as a core).
      // 0 (default) chooses automatically from the pages waiting, the client's cores and its
      // memory, with the thresholds in workerPolicy below; an integer 1 to 8 runs exactly that
      // many instead. Anything else is the automatic choice.
      workerCount: 0,
      // Thresholds of the automatic choice. The defaults come from the OCR benchmark (About ->
      // Diagnostics) on a 4-core, 16 GB client and, for maxWorkerCount, from the boost benchmark
      // on 18- and 24-thread clients; run them on the site's own clients before changing them.
      // The count is the smallest of: cores minus reservedCores; memoryBudgetFraction of
      // the device memory (navigator.deviceMemory, else assumedDeviceMemoryGiB) divided by what
      // one worker takes (memoryPerWorkerMiB plus memoryPerLanguageMiB per model beyond the
      // first); one worker per pagesPerWorker pages waiting; and maxWorkerCount.
      workerPolicy: {
        reservedCores: 1,
        maxWorkerCount: 8,
        pagesPerWorker: 2,
        memoryPerWorkerMiB: 110,
        memoryPerLanguageMiB: 20,
        memoryBudgetFraction: 0.25,
        assumedDeviceMemoryGiB: 4
      },
      // The languages recognised: 'auto' (default) tries Swedish and English together on every
      // text line (best match wins), 'swedish' loads the Swedish model alone and 'english' the
      // English one, so the other model is never downloaded. An array of Tesseract language
      // codes (['swe', 'eng'], ['deu']) still works and replaces the default completely. Each
      // extra language adds some recognition time per page. The viewer's own ocr/ folder holds
      // the Swedish and English models; a code with no model is dropped with a console warning
      // when OCR starts.
      languages: 'auto',
      search: {
        // The toolbar's search in the text layers (the button that also shows the page's
        // recognition status). true (default) offers it; only the literal false turns it off,
        // leaving a status-only indicator in its place. The text layers and the browser's own
        // find (Ctrl+F) stay either way.
        enabled: true,
        // Let Ctrl+F (Cmd+F on a Mac) open this search instead of the browser's own find, as the
        // portal's page search can. false (default) leaves Ctrl+F to the browser; only the
        // literal true hands it over. Inside a dialog, another text field or one of the
        // toolbar's menus Ctrl+F stays the browser's.
        overridesCtrlF: false
      },
      speech: {
        // Read-aloud of selected text: the entry "Read the selection aloud" in the page's
        // context menu and the "Reading language" row in the settings dialog. true (default)
        // offers them; only the literal false turns them off, and the viewer then never follows
        // the selection or touches speech synthesis. Reading uses voices installed on the
        // machine only, never online voices.
        enabled: true,
        // Guess the language of each page's text among the OCR languages above, so the
        // reading language's "Auto" choice reads a Swedish page with a Swedish voice and an
        // English page with an English one, and the text layer tells screen readers the
        // language. true (default) keeps the guess; only the literal false turns it off (the
        // read-aloud language then follows the UI language unless the user picks one).
        // Independent of `enabled` above: with read-aloud off, the guess still gives the text
        // layer its lang for screen readers.
        autoDetectLanguage: true
      },
      // Opt-in support tooling. When enabled (with OCR on), About -> Diagnostics can run the OCR
      // benchmark over a sample of the open document: once per worker count, then (with one
      // worker) with the first language alone and with the page image downscaled, reporting ms
      // per page, recognised words and confidence, and how the main thread fared. The result is
      // offered as a JSON download. The live OCR queue pauses while it runs.
      benchmark: {
        enabled: false,
        // Pages sampled from the loaded document (evenly spaced, or 'first'); at most 1000.
        pageLimit: 40,
        sampleMode: 'evenly-spaced',
        // Worker counts to run; 0 stands for every count from 1 up to the client's cores minus
        // one (at most 8). Explicit counts 1 to 8 are run as they are.
        workerCounts: [0],
        // 'configured' runs the configured languages; 'single' adds a run with the first
        // language alone (skipped when only one is configured).
        languageVariants: ['configured', 'single'],
        // 1 is the page image as rendered; a factor below 1 adds a run with the image downscaled.
        imageScales: [1, 0.75],
        iterations: 1,
        // Bound on one page (image, preparation or recognition) and on the engine start.
        pageTimeoutMs: 180000,
        delayBetweenRunsMs: 500
      },
      // More workers while the user is idle. With OCR on and only the literal true here, the
      // viewer waits idleAfterMs without input (or for a hidden tab, or for a search over the
      // whole document that is waiting for pages), then climbs in three steps from the larger of
      // the cautious count and half the threads towards maxWorkerCount (bounded by the threads
      // and the memory budget of workerPolicy), recognising a small reference page after each
      // step: where that takes more than slowdownFraction longer than at the cautious count, the
      // step before is kept. The first input brings the cautious count back at once; engines
      // above it finish their page and are released. A pointer move is input only once the
      // pointer has travelled pointerTravelPx CSS pixels from where it rested (0 to 200, 0 for
      // no threshold; a hand resting on a mouse is never still). Each trigger can be closed with false.
      // Made for recognizeWholeDocument: true; the window alone rarely holds more pages than
      // the cautious count takes at once, and then there is nothing to boost for.
      boost: {
        enabled: false,
        idleAfterMs: 4000,
        maxWorkerCount: 32,
        slowdownFraction: 0.25,
        pointerTravelPx: 16,
        triggers: { idle: true, hidden: true, search: true }
      },
      // Where the OCR engine, worker and language files are served from. null (default) uses the
      // viewer's own ocr/ folder next to the application. A site can point this at a copy of that
      // folder on its own host (same layout; same origin, or CORS-enabled and allowed by the site
      // CSP) to keep the files out of the application package. A value with a query string or
      // fragment, or a scheme other than http(s), is ignored with a console warning.
      assetBaseUrl: null
    },
    toolbar: {
      // Default for the "Larger toolbar buttons" checkbox in the settings dialog. true (default)
      // keeps the large toolbar buttons; false makes the compact toolbar the default. A user's
      // own choice in the dialog is remembered per browser and outranks this default.
      largeButtons: true
    },
    viewer: {
      // Initial zoom mode when the first page opens.
      // Supported values: "fit-page", "fit-width" (default), "custom-fit-width", "actual-size".
      defaultZoomMode: 'fit-width',
      // Percentage caps used by the Custom Size toolbar button.
      // Width supports 1..100 and defaults to 70% of calculated fit-width zoom.
      // Height supports 1..500. Actual size supports 1..200. Use null for no cap.
      customFitWidthFactorPercent: 70,
      customFitHeightFactorPercent: null,
      customFitActualSizeFactorPercent: null,
      // Optional page turn gesture at the top/bottom scroll edge. When enabled, continued wheel
      // scrolling at the edge fills a small progress indicator before changing page.
      edgeScrollPageTurn: {
        enabled: true,
        thresholdPx: 720,
        quietMs: 140,
        decayMs: 650
      },
      problemNotice: {
        // Viewer-level support notice for serious load failures, for example when host-provided
        // document URLs expire and many pages start showing the failed-page placeholder.
        enabled: true,
        showForLoaderError: true,
        showForFailedPages: true,
        minFailedPages: 1,
        failedPageRatio: 0.5,
        requireLoadComplete: false,
        dismissible: true,
        showReloadButton: true,
        showResetSessionButton: true,
        resetSessionTarget: 'parent-or-current',
        showTechnicalDetails: false,
        title: {
          en: 'The documents could not be shown correctly',
          sv: 'Dokumenten kunde inte visas korrekt'
        },
        message: {
          en: 'The document session may have expired. Close this viewer and open the document again from the source system.',
          sv: 'Dokumentsessionen kan ha gått ut. Stäng visaren och öppna dokumentet på nytt från källsystemet.'
        },
        resetSessionLabel: { en: 'Reset session', sv: 'Starta om sessionen' },
        reloadLabel: { en: 'Reload viewer', sv: 'Ladda om visaren' },
        closeLabel: { en: 'Dismiss', sv: 'Stäng' },
        detailsLabel: { en: 'Technical details', sv: 'Tekniska detaljer' }
      }
    },

    // ---- THEME --------------------------------------------------------------
    theme: {
      // Theme used while the browser has NO stored theme choice. "system" (default) follows the
      // OS light/dark setting; "light", "dark" or "normal" start the viewer in that theme.
      // A user's own choice in the settings dialog is remembered per browser (shared OMP cookie +
      // localStorage mirror) and always outranks this default.
      defaultMode: 'system',
      bridge: {
        // Opt-in cross-origin theme bridge (postMessage). Empty (default) disables it.
        // List exact parent origins to sync the shared OMP theme preference with,
        // for example: ['https://portal.example']. Entries must match event.origin exactly.
        allowedOrigins: []
      }
    },

    // Where the app is mounted (derived above).
    basePath: basePath,
    baseHref: baseHref,

    // ---- INTERNATIONALIZATION -------------------------------------------------
    i18n: {
      default: 'en',
      supported: ['en', 'sv'],
      loadPath: baseHref + 'locales/{{lng}}/{{ns}}.json?v={{ver}}',
      // "auto" = use the current build id injected by Vite so updated locale files
      // are fetched automatically after each build without manual version bumps.
      version: 'auto'
    },

    // ---- SHORTCUTS ------------------------------------------------------------
    shortcuts: {
      print: {
        /**
         * Ctrl/Cmd+P behavior.
         * - "browser": keep the native browser shortcut
         * - "disable": cancel the shortcut without opening any dialog
         * - "dialog": cancel the shortcut and open OpenDocViewer's print dialog
         *
         * NOTE: this only affects keyboard interception. Browser menus / native context menus
         * cannot be reliably overridden by regular web-page code. Runtime validation lives in
         * getKeyboardPrintShortcutBehavior(), so unknown host values fall back to "dialog".
         * @type {"browser"|"disable"|"dialog"}
         */
        ctrlOrCmdP: "dialog"
      }
    },

    // ---- COMPARE VIEWS -------------------------------------------------------
    // Switches for the two extra views of compare mode. A site file (odv.site.config.js) overrides
    // them per installation. Only a literal `false` switches a key off; missing or non-boolean
    // values fall back to `true` (runtime validation in isCompareOverlayEnabled() and siblings).
    //   enabled: false       -> removes the view entirely (toolbar entry, open action and render).
    //   print.enabled: false -> keeps the view but removes its print action.
    // Compare mode itself and the side-by-side compare print are NOT affected by these keys.
    // Switching the overlay off keeps the curtain available on the compare view's own calibration.
    // Master capability for single-page and compare fine tuning, overlay and curtain.
    // Only boolean false disables it; missing/malformed values default to true.
    // Panel visibility is a separate session choice, initially off in the ordinary viewer.
    fineTune: { enabled: true },
    compare: {
      // Overlay view: the two pages stacked with a transparency slider and free calibration.
      overlay: {
        enabled: true,
        print: { enabled: true }
      },
      // Curtain view: the calibrated pages with a draggable border.
      curtain: {
        enabled: true,
        print: { enabled: true }
      },
      // Main-toolbar image controls (90° rotation, brightness, contrast, reset) in compare mode.
      // Each compared page also has its own adjustment panel that holds the same controls and more.
      //   toolbarMode: 'mirror' -> the toolbar controls stay, change the same page state as the
      //                            panel and show that page's current values (default).
      //   toolbarMode: 'hide'   -> the toolbar controls are hidden while fine tuning is shown
      //                            (the toolbar's Fine tuning button), and come back when it is hidden.
      // Missing or unknown values fall back to 'mirror' (runtime validation in
      // getCompareAdjustToolbarMode()). A site file (odv.site.config.js) overrides it. Outside
      // compare mode, and in the overlay and curtain views, this key has no effect.
      adjust: {
        toolbarMode: 'mirror'
      }
    },

    // ---- PRINT UI ------------------------------------------------------------
    print: {
      // Deprecated/no-op since PDF progress became the only print progress overlay.
      // Kept as a harmless compatibility key for older site-local configs.
      preparationNoticeThresholdPages: 0,

      // Default page scope used when the print dialog opens and the user has not stored an
      // override in viewer preferences. Supported values: "active", "all".
      defaultPageMode: 'active',

      // Full-page print selection workspace. Templates support tokens such as {documentNumber},
      // {totalDocuments}, {documentId}, {documentTitle}, {pageCount}, {sourcePage},
      // {printPage}, {documentPageNumber}, {metadata.caseNumber}, and
      // {metaById.123.selectedValue}. Values may be localized objects.
      selectionWorkspace: {
        enabled: true,
        documentHeaderTemplate: {
          en: 'Document {documentNumber} of {totalDocuments} · {pageCount} pages',
          sv: 'Dokument {documentNumber} av {totalDocuments} · {pageCount} sidor'
        },
        previewInfoTemplate: {
          en: 'Page {sourcePage} of {totalPages} · {documentNumber}-{documentPageNumber}',
          sv: 'Sida {sourcePage} av {totalPages} · {documentNumber}-{documentPageNumber}'
        }
      },

      // Optional generated-PDF backend for print output. Direct print remains the default.
      // PDF print generates a PDF inside OpenDocViewer and lets the browser print that PDF.
      pdf: {
        enabled: true,
        // "direct" -> browser HTML print is selected by default.
        // "safe"   -> generated-PDF print is selected by default.
        defaultMode: 'direct',
        // When true, the print dialog also shows a separate "Save PDF" action.
        allowDownload: false,
        filename: 'opendocviewer-print.pdf',
        // 'strict' treats localized print text as part of the generated-PDF cache key.
        // 'ignore' reuses PDFs across UI languages when the deployment guarantees
        // language-independent print output for the same stable option values.
        cacheLanguageMode: 'strict',
        // PDF layout tuning in points. Keep these small so document content keeps maximum space.
        marginPt: 8,
        headerReservePt: 18,
        footerReservePt: 14,
        textFontSize: 7,
        imageFallbackQuality: 0.9,
        // Optional PDF orientation checkbox. When unchecked, fixedMode is used.
        orientation: {
          enabled: false,
          showOption: true,
          defaultAuto: true,
          fixedMode: 'portrait',
          checkboxLabel: { en: 'Automatic page orientation', sv: 'Automatisk sidorientering' },
          tooltip: {
            en: 'Let the generated print job choose portrait or landscape per page.',
            sv: 'Låt den skapade utskriften välja stående eller liggande format per sida.'
          }
        },
        // Offload generated-PDF assembly to web workers for larger jobs.
        // partialMergeEnabled lets ODV create page-batch PDFs in parallel and then
        // merge all completed partial PDFs in one final pass.
        workerEnabled: true,
        workerPageThreshold: 10,
        partialMergeEnabled: true,
        workerCount: 0,
        // 0 = auto; ODV targets a few large partial PDFs based on pages per worker.
        // Benchmarks show that many tiny partial PDFs lose more time in setup/merge
        // overhead than they gain from keeping every core busy.
        workerBatchSize: 0,
        // 0 = choose from navigator.hardwareConcurrency using the same runtime
        // recommendation helper as documentLoading.render.workerCount.
        imageLoadConcurrency: 0,
        // Opt-in support tooling. When enabled, About -> Diagnostics can benchmark
        // generated-PDF assembly with several batch sizes without opening print preview.
        benchmark: {
          enabled: false,
          pageLimit: 80,
          iterations: 1,
          // "focused" tests the combinations that answer the tuning questions quickly.
          // "matrix" performs a full cross-product and is much slower.
          profile: 'focused',
          // Strategies:
          // - "partial-merge": page-batch PDFs in workers, then merge partial PDFs.
          // - "single-worker": one full-document PDF in one worker, no merge.
          // - "main-thread": full-document PDF on the UI thread; useful only for diagnostics.
          strategies: ['partial-merge', 'single-worker'],
          // 0 means auto. Add explicit counts to benchmark worker-pool scaling.
          workerCounts: [0],
          // 0 means auto. Add explicit counts to benchmark image loading inside PDF workers.
          imageLoadConcurrencies: [0, 2, 3, 4],
          // Focused profile uses these to test balanced 2/3/4-way PDF splitting.
          batchCounts: [2, 3, 4],
          // Explicit batch sizes are extra probes; keep this short for support runs.
          batchSizes: [0, 100, 150, 180],
          // Merge mode is kept as a benchmark field for diagnostics compatibility.
          // Runtime merge now waits for all partial PDFs and merges them in one pass.
          mergeModes: ['auto'],
          maxRuns: 40,
          delayBetweenRunsMs: 150
        },
        // Optional future optimization for common "all pages" PDF prints.
        // Step 1 only plans cacheable variants; later wiring can generate them
        // in a background queue after the document has loaded.
        prebuildAllPages: {
          enabled: false,
          // Use explicit languages for deployments that print in a fixed language,
          // e.g. ['sv']. Explicit languages survive UI language changes.
          // Use ['current'] to follow the active UI language.
          languages: ['current'],
          // "default" follows watermark.defaultChecked, "on"/"off" force one state,
          // and "both" prebuilds both copy-marker states.
          copyMarker: 'default',
          includeFixedReasons: true,
          includeEmptyReason: false,
          includeFreeTextReasons: false,
          // Date/time tokens represent PDF creation time and are allowed by default.
          allowDateTimeTokens: true,
          maxPages: 500,
          maxVariants: 12,
          startDelayMs: 1500,
          concurrency: 1
        }
      },

      // Optional per-action button control for the print dialog footer.
      // Labels and tooltips may be localized objects, e.g. { en: "...", sv: "..." }.
      actions: {
        downloadPdf: {
          enabled: true,
          label: { en: 'Save PDF', sv: 'Spara PDF' },
          tooltip: { en: 'Save the generated PDF.', sv: 'Spara den genererade PDF-filen.' }
        },
        printHtml: {
          enabled: true,
          label: { en: 'Print via HTML', sv: 'Skriv ut via HTML' },
          tooltip: {
            en: 'Use the browser print preview. The browser orientation setting applies to the whole print job.',
            sv: 'Använd webbläsarens utskriftsförhandsgranskning. Webbläsarens orientering gäller hela utskriften.'
          }
        },
        printPdf: {
          enabled: true,
          label: { en: 'Print via PDF', sv: 'Skriv ut via PDF' },
          tooltip: {
            en: 'OpenDocViewer generates a PDF before the browser prints it.',
            sv: 'OpenDocViewer skapar en PDF innan webbläsaren skriver ut den.'
          }
        },
        reuseLastPrintSettings: {
          enabled: true,
          label: { en: 'Reuse latest print settings', sv: 'Återanvänd senaste utskriftsval' },
          tooltip: {
            en: 'Fill in the dialog with the same choices as the latest print.',
            sv: 'Fyll i dialogen med samma val som senaste utskriften.'
          }
        }
      },

      // Optional copy marker. The dialog uses a checkbox, not a format dropdown.
      // When inactive, {{isCopy}}/{{printFormat}} are empty and no watermark/header marker is emitted.
      format: {
        enabled: true,
        // true  -> use option.value on physical print output when option.printValue is missing
        // false -> use the localized option.label on physical print output when option.printValue is missing
        useValueForOutput: true,
        headerMarker: { enabled: false },
        watermark: {
          enabled: true,
          // true  -> show a user-controlled checkbox in the print dialog
          // false -> hide the checkbox; combine with defaultChecked=true for forced copy watermark
          showOption: true,
          // false -> normal print by default; user must explicitly choose copy watermark
          defaultChecked: false,
          // "custom" renders the configured marker text as a generated overlay.
          // "copy" and "kopia" use the bundled transparent PNG assets.
          // "auto" chooses COPY for English and KOPIA for Swedish.
          mode: 'auto',
          assets: {
            copy: baseHref + 'assets/watermarks/copy.png',
            kopia: baseHref + 'assets/watermarks/kopia.png'
          },
          // Optional extra CSS appended inside the isolated print iframe for the watermark element.
          // Use this only for trusted, site-local visual tweaks.
          css: ''
        },
        /** @type {PrintFormatOption[]} */
        options: [
          {
            value: 'KOPIA',
            label: { en: 'Copy', sv: 'Kopia' },
            checkboxLabel: { en: 'Add copy watermark', sv: 'Lägg till KOPIA-vattenstämpel' },
            printValue: { en: 'COPY', sv: 'KOPIA' }
          }
        ]
      }
    },

    // ---- INTEGRATION ADAPTERS -------------------------------------------------
    integrations: {
      portableBundle: {
        // Settings the host application may carry in the bundle it opens the viewer with
        // (bundle.integration.settings). One viewer installation can then serve several host
        // applications without a site configuration per host.
        //
        // Off by default. When enabled, only the groups listed in `allow` are read:
        //   - 'userLog': { enabled, endpoint, transport } — where this host's print log is posted.
        //     The endpoint must be on the viewer's own origin; anything else is ignored.
        // Settings are only taken from a bundle the viewer fetched from its own origin
        // (?sessionurl=) or received from a same-origin parent page, never from a bundle passed
        // inside the page address.
        settingsFromBundle: {
          enabled: false,
          allow: ['userLog']
        },

        // Optional mapping from semantic metadata aliases to metadata-record identifiers used by
        // an embedding host's object-document payload. Supported values per alias:
        //   - string:  one field id
        //   - array:   ordered fallback field ids
        //   - object:  { fieldId|fieldIds, prefer, label, type, contexts }
        //
        // `prefer` may be one of:
        //   - 'value'
        //   - 'lookupValue'
        //   - 'valueThenLookup'   (default)
        //   - 'lookupThenValue'
        //
        // The integration layer always preserves raw metadata records. This alias map is only for
        // convenient semantic names and optional presentation hints used later inside the app.
        // Keep concrete deployment values out of the public repo and set them only in a
        // deployment-local override file when needed.
        metadataAliases: {}
      }
    },

    // ---- HELP / ABOUT ---------------------------------------------------------
    help: {
      manual: {
        // Set to false to turn the manual off for this installation. Absent or any other value
        // keeps it on. The stand-alone manual page (manual/) then shows a "not available" notice.
        enabled: true,
        // "auto" (default) prefers an existing site-local HTML file. "standard" always uses the
        // bundled manual, applies its capability filters and never loads site HTML. Unknown values
        // produce a console warning and behave as "auto".
        source: 'auto',
        // Site-local HTML fragments can be added without rebuilding the React app.
        // The loader tries the site path first and falls back to the bundled default file.
        sitePathTemplate: baseHref + 'help/site/manual.{{lng}}.html',
        fallbackPathTemplate: baseHref + 'help/default/manual.{{lng}}.html',
        fallbackLanguage: 'en'
      },
      about: {
        githubUrl: 'https://github.com/Optimal2/OpenDocViewer',
        contactEmail: 'dev@optimal2.se'
      }
    },

    // ---- USER LOG -------------------------------------------------------------
    userLog: {
      enabled:  false,
      endpoint: "/ODVProxy/userlog/record",
      transport: "form",

      // Print dialog UI/validation knobs.
      ui: {
        /**
         * Control Reason/ForWhom visibility.
         * "auto": show when (userLog.enabled || printHeader.enabled),
         * "always": force show, "never": force hide.
         * @type {"auto"|"always"|"never"}
         */
        showReasonWhen: "auto",
        /** @type {"auto"|"always"|"never"} */
        showForWhomWhen: "auto",

        fields: {
          reason: {
            required: true,
            // true keeps stable option.value on print/logs; false prints localized option.label when available.
            useValueForOutput: true,
            maxLen: 255,
            regex: null,
            regexFlags: "",
            /** @type {LocalizedString} */
            placeholder: { en: "Select reason…", sv: "Välj orsak…" },
            source: {
              /** @type {ReasonOption[]} */
              options: [
                { value: "Patient copy",    label: { en: "Patient copy",    sv: "Patientkopia" } },
                { value: "Internal review", label: { en: "Internal review", sv: "Intern granskning" } },
                { value: "Legal request",   label: { en: "Legal request",   sv: "Juridisk begäran" } },
                {
                  value: "Other",
                  label: { en: "Other", sv: "Annat" },
                  allowFreeText: true,
                  input: {
                    required: true,
                    maxLen: 140,
                    regex: null,
                    regexFlags: "",
                    /** @type {LocalizedString} */
                    placeholder: { en: "Type other reason…", sv: "Ange annan orsak…" },
                    /** @type {LocalizedString} */
                    prefix: { en: "Other: ", sv: "Annan: " },
                    /** @type {LocalizedString} */
                    suffix: { en: " (specify)", sv: " (ange)" }
                  }
                }
              ]
            },
            // Default by stable id (matches an option `value` when using options)
            default: null
          },

          forWhom: {
            required: false,
            maxLen: 120,
            regex: null,
            regexFlags: "",
            /** @type {LocalizedString} */
            placeholder: { en: "Who requested this?", sv: "Vem begärde detta?" }
          }
        }
      }
    },

    // ---- PRINT HEADER ---------------------------------------------------------
    printHeader: {
      enabled: true,
      position: "top",
      layout: "flow",
      heightPx: 22,
      applyTo: "all",
      /**
       * Tokenized template.
       * Default layout is "flow", which reserves page space so the header does not cover
       * the printed source image. Use layout: "overlay" only for explicit overlay behavior.
       * @type {LocalizedString}
       */
      template: {
        en: '[[{{isCopy}}, "<strong>{{isCopy}}</strong> | "]]{{date}} {{time}} | Page {{page}}/{{totalPages}}[[{{metadata.patientId}}, " | Patient ID: {{metadata.patientId}}"]][[{{reasonSelection.output}}, " | Reason: {{reasonSelection.output}}"]][[{{forWhom}}, " | For: {{forWhom}}"]][[{{UserId}}, " | Printed by: {{UserId}}"]]',
        sv: '[[{{isCopy}}, "<strong>{{isCopy}}</strong> | "]]{{date}} {{time}} | Sida {{page}}/{{totalPages}}[[{{metadata.patientId}}, " | Patient-ID: {{metadata.patientId}}"]][[{{reasonSelection.output}}, " | Orsak: {{reasonSelection.output}}"]][[{{forWhom}}, " | För: {{forWhom}}"]][[{{UserId}}, " | Utskriven av: {{UserId}}"]]'
      },
      css: `
.odv-print-header{ font:8.5px/1.15 Arial,Helvetica,sans-serif; color:#222;
  background:rgba(255,255,255,.35); padding:1.2mm 3mm; overflow:hidden; }
.odv-print-header strong{ color:#000; font-size:10px; letter-spacing:.06em; }
`.trim()
    },

    // ---- PRINT FOOTER ---------------------------------------------------------
    printFooter: {
      enabled: true,
      position: "bottom",
      layout: "flow",
      heightPx: 14,
      applyTo: "all",
      template: {
        en: '[[{{doc.documentId}}, "Document: {{doc.documentId}}"]][[{{doc.documentPageNumber}}, " (page: {{doc.documentPageNumber}})"]]',
        sv: '[[{{doc.documentId}}, "Dokument: {{doc.documentId}}"]][[{{doc.documentPageNumber}}, " (sida: {{doc.documentPageNumber}})"]]'
      },
      css: `
.odv-print-footer{ font:8px/1.1 Arial,Helvetica,sans-serif; color:#444;
  background:rgba(255,255,255,.25); padding:.9mm 3mm; overflow:hidden; }
`.trim()
    },

    // ---- LARGE-DOCUMENT LOADING -----------------------------------------------
    documentLoading: {
      // Runtime loading mode:
      //   'performance' -> eager worker-heavy rendering and large in-memory caches
      //   'memory'      -> conservative lazy rendering and aggressive cache eviction
      //   'auto'        -> start fast, then degrade one-way toward memory mode under pressure
      mode: 'auto',

      // Warning thresholds. Defaults favor stability/performance and avoid source-count warnings by default.
      warning: {
        sourceCountThreshold: 0,
        pageCountThreshold: 10000,
        // Start estimating total page volume after this many sources were analyzed.
        probePageThresholdSources: 2,
        // Above these values the dialog will recommend stopping and retrying smaller.
        minStopRecommendationSources: 0,
        minStopRecommendationPages: 10000
      },

      // Runtime memory heuristics. High-memory machines get more eager caching/warm-up,
      // while lower-memory machines stay conservative. These application defaults are
      // performance-oriented for stronger desktops (8 GB / 2048 MiB); site configs can override
      // them with a more conservative profile such as 4 GB / 1024 MiB when needed.
      adaptiveMemory: {
        enabled: true,
        preferPerformanceWhenDeviceMemoryAtLeastGb: 8,
        preferPerformanceWhenJsHeapLimitAtLeastMiB: 2048,
        reuseFullImageThumbnailsBelowPageCount: 2000,
        // Keep auto mode on the fast eager path up to roughly this many pages unless memory usage
        // becomes truly catastrophic. That keeps normal 1k-2k page runs smooth.
        performanceWindowPageCount: 2000
      },

      // Network prefetch step used to grab expiring URLs before later page rendering.
      fetch: {
        // 'sequential' behaves like the older stable ticket-link flow:
        // fetch source 1 -> store/analyze -> enqueue render -> move on.
        // 'parallel-limited' keeps multiple prefetches in flight.
        strategy: 'sequential',

        // Only used when strategy === 'parallel-limited'.
        // Deployment-tuned profile: keep the backend pressure moderate, but fail fast so one
        // slow source does not make the whole viewer feel stuck.
        prefetchConcurrency: 4,

        // Retries are disabled in this profile. In observed production deployments, waiting for
        // another conservative attempt made the thumbnail pane feel slower than surfacing the
        // failed source quickly.
        prefetchRetryCount: 0,

        // Retained for deployments that explicitly re-enable retries.
        prefetchRetryBaseDelayMs: 750,
        // Abort a single prefetch attempt after this many milliseconds so one slow source does not
        // keep the viewer waiting on that spot in the sequence for too long.
        prefetchRequestTimeoutMs: 10000,

        // Refuse unusually large source downloads before or during transfer. Content-Length is
        // checked when available, and streamed downloads are still capped if the header is absent
        // or wrong. Increase only when legitimate source files in this deployment need it.
        maxSourceSizeMiB: 512,

        // If the first N source URLs all fail as unavailable (401/403/404/410 or HTML/error
        // payloads) and no source has loaded successfully, treat the host session/tickets as
        // expired and stop the run instead of trying hundreds of doomed URLs.
        abortOnSourceUnavailableCount: 8
      },

      // Temporary storage for the original source bytes.
      sourceStore: {
        // "memory" = always heap-only, "indexeddb" = always browser disk cache,
        // "adaptive" = start in memory and switch to IndexedDB above thresholds.
        mode: 'adaptive',
        switchToIndexedDbAboveSourceCount: 0,
        switchToIndexedDbAboveTotalMiB: 1536,

        // "none" = plain temp storage,
        // "aes-gcm-session" = temp payloads encrypted with an in-memory per-session key.
        protection: 'aes-gcm-session',

        // Best-effort cleanup of stale temp sessions left behind in IndexedDB.
        staleSessionTtlMs: 24 * 60 * 60 * 1000,

        // Optional document-version reload cache. 0 disables it. When enabled, source blobs survive
        // reloads/reopens for this many milliseconds and are encrypted with a key kept in
        // localStorage (sessionStorage as fallback), so a new host session in the same browser can
        // reuse them. Host ticket URLs are not part of document-version cache keys.
        reloadCacheTtlMs: 0,

        // Small in-memory read cache for recently used temp-store blobs.
        blobCacheEntries: 12
      },

      // Persist already-rendered page blobs so a page normally only needs to be rasterized once.
      assetStore: {
        enabled: true,
        mode: 'adaptive',
        switchToIndexedDbAboveAssetCount: 0,
        switchToIndexedDbAboveTotalMiB: 4096,
        protection: 'aes-gcm-session',
        staleSessionTtlMs: 24 * 60 * 60 * 1000,
        // Optional document-version reload cache for rendered page blobs. 0 disables it.
        reloadCacheTtlMs: 0,
        blobCacheEntries: 16,
        // Dedicated thumbnails are skipped by default because the preferred runtime profile reuses
        // the rendered full-size page for both the main view and the thumbnail pane until memory
        // pressure forces a downgrade.
        persistThumbnails: false,
        // Full pages become visible as soon as their rendered Blob is available. Persisting the
        // rendered Blob to memory/IndexedDB continues in the background so cache writes cannot
        // throttle first display of large PDF runs.
        persistFullPagesInBackground: true,
        // When enabled, ODV checks the rendered-page cache before re-rendering. Disable in support
        // benchmarks to isolate first-load render throughput from IndexedDB cache-miss overhead.
        restoreBeforeRender: true,
        // Keep original single-page raster sources by default for stability.
        // Set to true in site config if you explicitly want the original source released after the
        // full-page blob has been persisted.
        releaseSinglePageRasterSourceAfterFullPersist: false
      },

      // Lazy page rendering and in-memory object URL cache limits.
      render: {
        // 'eager-all'     -> warm every page for each source as soon as it is discovered
        // 'eager-nearby'  -> warm an initial range only (default for auto)
        // 'lazy-viewport' -> render only what the viewport needs
        strategy: 'eager-nearby',

        // 'hybrid-by-format' routes raster + TIFF to workers whenever possible and PDF according to
        // pdfToImageMode below (default 'auto': PDF workers with main-thread fallback).
        backend: 'hybrid-by-format',

        // 0 = choose from navigator.hardwareConcurrency at runtime, using 4 as the minimum/fallback.
        workerCount: 0,
        useWorkersForRasterImages: true,
        useWorkersForTiff: true,
        // PDF-to-image rendering mode:
        //   'auto'        -> client-capacity based PDF workers with main-thread fallback
        //   'main-thread' -> proven pdf.js path used by earlier OpenDocViewer versions
        //   'worker'      -> force the OffscreenCanvas/pdf.js worker path with main-thread fallback
        pdfToImageMode: 'auto',
        // 0 = no static PDF-worker cap; ODV caps the automatic policy by the current client.
        // Positive values remain available as a site-specific safety cap.
        pdfWorkerMaxCount: 0,
        // Auto PDF worker policy. The default uses the same client worker recommendation as
        // raster/TIFF rendering, capped by the PDF page count and any explicit site max.
        pdfWorkerPagePolicy: {
          enabled: true,
          mainThreadBelowPageCount: 0,
          mainThreadBelowHardwareConcurrency: 0,
          smallWorkerBelowPageCount: 0,
          smallWorkerCount: 1,
          fixedWorkerBelowPageCount: 0,
          fixedWorkerCount: 1,
          pagesPerWorker: 1,
          maxWorkerCount: 0
        },
        // Experimental/off by default: use existing PDF worker batch rendering for background
        // warm-up. This is useful for support benchmarks because it mirrors the partitioned
        // render/decode benchmark path, but ordinary interactive renders still use per-page tasks.
        pdfWorkerWarmupBatchMode: 'off',
        pdfWorkerWarmupBatchSize: 0,
        pdfWorkerWarmupRendersPerWorker: 1,
        // Does not set maxConcurrentAssetRenders below; a site that needs fewer simultaneous
        // renders sets both.
        maxConcurrentMainThreadRenders: 3,
        // Keep this aligned with the normalized runtime defaults from
        // `src/utils/documentLoadingConfig.js`. There is no hidden ViewerProvider-only default of 6
        // for this setting in the current code path.
        // Independent from maxConcurrentMainThreadRenders in auto/performance modes (1..8).
        // Memory-pressure modes may still lower both limits to protect the client.
        maxConcurrentAssetRenders: 3,
        warmupBatchSize: 48,
        loadingOverlayDelayMs: 90,
        fullPageScale: 2.0,
        // PDF display resolution per page. Auto targets a physical resolution (targetDpi, default
        // 300 = print quality: A4 becomes 2480 x 3508 px) that does not depend on the screen or the
        // window; the same raster serves small screens, large screens and printing. fullPageScale
        // remains an alias for fixedScale and an auto floor. Only the safety caps (maxPixels, the
        // browser render surface) can lower the factor, for very large pages. The resolution boost
        // doubles the effective factor past maxScale (up to 12) within the same safety caps.
        // headroom and dprCap are accepted for compatibility but no longer used.
        pdfResolution: {
          mode: 'auto', // 'fixed' preserves the configured scale for ordinary, safely sized pages.
          targetDpi: 300,
          fixedScale: 2.0,
          minScale: 1.5,
          maxScale: 6.0,
          maxPixels: 40000000 // Halved on the low runtime memory tier.
        },
        // Full-page scale applies to PDF rendering in the current lazy page-asset pipeline.
        // Raster images and TIFF pages are not upscaled by this setting.
        // Real thumbnail raster size. The pane can still scale the image to fit the available width.
        thumbnailMaxWidth: 220,
        thumbnailMaxHeight: 310,

        // Deployment-tuned thumbnail scheduling: warm the pane in the background while the viewer
        // still prioritises full-size page assets.
        thumbnailLoadingStrategy: 'eager',

        // Reuse the full rendered page for the thumbnail pane by default. Auto/hard memory
        // protection can still switch to dedicated thumbnails later if the browser starts to run
        // low on memory.
        thumbnailSourceStrategy: 'prefer-full-images',

        // When strategy is "adaptive", documents at or below this page count queue the
        // entire thumbnail set in the background while still keeping a fixed-height pane.
        thumbnailEagerPageThreshold: 10000,
        lookAheadPageCount: 12,
        lookBehindPageCount: 8,
        visibleThumbnailOverscan: 24,
        // In-memory object-URL cache limits. The rendered blobs may still remain in the asset store
        // even if an older object URL is later revoked from RAM.
        fullPageCacheLimit: 500,
        thumbnailCacheLimit: 8192,
        // Limits for open decoded multi-page source objects kept by the lazy renderer.
        maxOpenPdfDocuments: 16,
        maxOpenTiffDocuments: 16
      },

      // Opt-in support tooling for benchmarking the page render/decode pipeline against the
      // current loaded source blobs. Results are available under About -> Diagnostics.
      renderBenchmark: {
        enabled: false,
        pageLimit: 120,
        iterations: 1,
        variants: ['full', 'thumbnail'],
        // PDF-only routing scenarios. "current" follows documentLoading.render.pdfToImageMode.
        // Use ['main-thread', 'worker'] when comparing PDF page rendering modes.
        pdfToImageModes: ['current'],
        // Prevent one stuck page decode/render from blocking the whole benchmark matrix.
        taskTimeoutMs: 90000,
        // "evenly-spaced" avoids benchmarking only the first pages when a session is large.
        sampleMode: 'evenly-spaced',
        // 0 means auto. Add explicit counts to benchmark worker-pool scaling.
        workerCounts: [0, 8, 16, 24],
        // Include the automatic worker-count scenario alongside explicit workerCounts.
        includeAutoWorkerCount: true,
        // Explicit main-thread render concurrency values tested for pdfToImageMode='main-thread'.
        // Main-thread PDF scenarios use these values instead of workerCounts.
        mainThreadConcurrencies: [1, 2, 3, 4, 5, 6, 8],
        // Add CPU-scaled probes to the explicit main-thread list. On a 24-core workstation,
        // these defaults add 12/18/24 without hardcoding those values for smaller clients.
        mainThreadCoreMultipliers: [0.5, 0.75, 1],
        // Add CPU-scaled worker-count probes to worker scenarios. Values are multiplied by
        // the runtime-recommended worker count, which normally leaves one core for the UI.
        workerCoreMultipliers: [0.25, 0.5, 1],
        // Add worker-count probes based on pages per PDF page worker, capped by the
        // runtime-recommended worker count. Useful for 300/600-page PDF stress tests.
        pdfWorkerPageTargets: [50, 100, 200],
        // PDF worker benchmark dispatch:
        //   "queue"       -> normal runtime path, one page render task is queued at a time.
        //   "partitioned" -> benchmark-only path that gives each PDF worker one contiguous
        //                    page partition and lets it run N concurrent render lanes locally.
        pdfWorkerBatchMode: 'queue',
        pdfWorkerRendersPerWorker: [1],
        maxRuns: 40,
        delayBetweenRunsMs: 150
      },

      // In 'auto' mode, documents of up to adaptiveMemory.performanceWindowPageCount pages stay on
      // the fast path: the soft/hard thresholds below do not apply to them, only a catastrophic
      // level (twice hardResidentMiB, at least 2048 MiB, or a heap ratio of at least 0.97).
      memoryPressure: {
        enabled: true,
        sampleIntervalMs: 2000,
        softHeapUsageRatio: 0.82,
        hardHeapUsageRatio: 0.92,
        softResidentMiB: 1200,
        hardResidentMiB: 1800,
        forceMemoryModeAbovePageCount: 10000,
        forceMemoryModeAboveSourceCount: 0
      }
    },

    // ---- SYSTEM LOG -----------------------------------------------------------
    systemLog: {
      enabled:  false,
      endpoint: "/ODVProxy/log",
      token:    "REPLACE_WITH_SYSTEM_LOG_TOKEN"
    }
  };

  // Merge site overrides on top of defaults, then freeze & publish.
  var merged = deepMerge(ACTIVE_CONFIG, siteOverrides);
  // [canonical path, older path], in the readers' priority order; see applySiteAliases and the
  // list in docs-src/runtime-configuration.md ("Older key names").
  var siteAliases = [
    ['viewer.customFitWidthFactorPercent', 'viewer.customFitWidthPercent'],
    ['viewer.customFitHeightFactorPercent', 'viewer.customFitHeightPercent'],
    ['viewer.customFitActualSizeFactorPercent', 'viewer.customFitActualPercent'],
    ['print.defaultPageMode', 'print.defaultPrintMode'],
    ['print.defaultPageMode', 'viewer.print.defaultPageMode'],
    ['print.selectionWorkspace', 'viewer.printSelectionWorkspace'],
    ['print.selectionWorkspace.documentHeaderTemplate', 'print.selectionWorkspace.headerTemplate'],
    ['print.selectionWorkspace.previewInfoTemplate', 'print.selectionWorkspace.lightboxInfoTemplate'],
    ['viewer.edgeScrollPageTurn', 'edgeScrollPageTurn'],
    ['documentLoading.render.pdfToImageMode', 'documentLoading.render.pdf-to-image-mode'],
    ['documentLoading.render.pdfWorkerMaxCount', 'documentLoading.render.maxPdfWorkerCount'],
    ['documentLoading.render.pdfWorkerPagePolicy', 'documentLoading.render.pdfWorkerAutoPolicy'],
    ['documentLoading.render.pdfWorkerPagePolicy.mainThreadBelowHardwareConcurrency', 'documentLoading.render.pdfWorkerPagePolicy.mainThreadBelowCores']
  ];
  applySiteAliases(merged, siteOverrides, siteAliases);
  // Defaults must not mask a legacy site-only fullPageScale override.
  var siteRender = siteOverrides.documentLoading && siteOverrides.documentLoading.render;
  // The value is written only into a merged pdfResolution object. When the site file replaced
  // that object with null or another non-object there is no default fixedScale left to mask
  // anything: the reader then takes fullPageScale itself, and writing here would throw and
  // leave the viewer without a configuration.
  var mergedRender = readConfigPath(merged, 'documentLoading.render');
  if (isObj(siteRender) && siteRender.fullPageScale !== undefined &&
      !(isObj(siteRender.pdfResolution) && siteRender.pdfResolution.fixedScale !== undefined) &&
      isObj(mergedRender) && isObj(mergedRender.pdfResolution)) {
    mergedRender.pdfResolution.fixedScale = siteRender.fullPageScale;
  }
  w.__ODV_SITE_CONFIG_KEYS__ = Object.freeze(Object.keys(siteOverrides));
  var cfg = Object.freeze(merged);
  w.__ODV_CONFIG__ = cfg;
  Object.defineProperty(w, "__ODV_GET_CONFIG__", {
    value: function () { return cfg; },
    writable: false, enumerable: false, configurable: false
  });
})(window, document);
