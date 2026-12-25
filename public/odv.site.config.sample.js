// File: public/odv.site.config.sample.js
/**
 * OpenDocViewer — Site-specific Overrides (SAMPLE)
 *
 * PURPOSE
 *   This file is the full site-local override surface for OpenDocViewer.
 *   Keep `public/odv.config.js` under application control. Copy this file, rename it to
 *   `odv.site.config.js`, and edit only the values that should differ for a specific site.
 *   This file is executable JavaScript in the viewer origin. Anyone who can modify it can run
 *   arbitrary code with the same trust as the deployed application bundle.
 *
 * UPGRADE STRATEGY
 *   - Keep `odv.config.js` unchanged when upgrading the application.
 *   - Keep `odv.site.config.js` under site/customer control.
 *   - Apply the same write-access controls and deployment review to this file as to app code.
 *   - During upgrades, replace the application files and keep the site-local config file.
 *   - When a new OpenDocViewer version adds settings, compare the local file with this sample.
 *
 * HOW TO USE
 *   1) Copy this file to the same folder as `odv.config.js` (usually `/public`).
 *   2) Rename the copy to: `odv.site.config.js`
 *   3) Edit only the values that should differ for this site.
 *
 * IMPORTANT MERGE RULES
 *   - This file is deep-merged on top of the built-in defaults from `odv.config.js`.
 *   - Plain values replace the defaults.
 *   - Nested objects merge by key.
 *   - Arrays replace the defaults completely. If you override an array, include the full final array.
 *
 * LOCALIZED VALUES
 *   Any user-facing string may be either:
 *     - a plain string
 *     - or a localized object map: { en: "Text", sv: "Text" }
 *
 * PRINT TEMPLATE TOKENS
 *   Header/footer templates support:
 *     - {{date}}, {{time}}, {{page}}, {{totalPages}}
 *     - {{UserId}}, {{session.userId}}, {{SessionId}}, {{session.sessionId}}
 *     - {{reason}}, {{reasonSelection.output}}, {{reasonSelection.label.sv}}, {{reasonSelection.printValue.sv}}
 *     - {{forWhom}}
 *     - {{isCopy}}, {{printFormat}}, {{printFormatSelection.output}}, {{printFormatSelection.printValue.sv}}
 *     - {{doc.documentId}}, {{doc.documentPageNumber}}, {{doc.documentPageCount}}
 *     - {{metadata.<alias>}}, {{metadataAlias.<alias>.value}}, {{metadata.<fieldId>}}
 *
 *   Conditional block syntax:
 *     [[{{UserId}}, "Utskriven av: {{UserId}}"]]
 *   The whole block is omitted when the condition value is null, undefined, empty or null-like.
 *   Newlines in template strings are rendered as print line breaks.
 *
 * STABLE IDENTIFIERS
 *   Values used for logging or integration identifiers should stay stable and non-localized.
 *   Use localized `label` for UI text and localized `printValue` for physical print output.
 *
 * THRESHOLD CONVENTION
 *   For the numeric count/threshold settings below:
 *     - use a positive number to enable the threshold
 *     - use 0 to disable that specific threshold
 *
 * INTENTIONALLY COMMENTED KEYS
 *   `basePath` and `baseHref` are shown as commented examples rather than active values
 *   because they are normally derived automatically from the deployed script URL.
 */
(function (w) {
  w.__ODV_SITE_CONFIG__ = {
    // =========================================================================
    // UI & diagnostics
    // =========================================================================
    exposeStackTraces: false,
    // Set to true to make the performance overlay available by default.
    // Users can collapse it to a small button, and the browser remembers their choice.
    showPerfOverlay: false,
    theme: {
      // Theme used while the browser has no stored theme choice: "system" (default, follows the
      // OS), "light", "dark" or "normal". A user's own choice always outranks this default.
      // defaultMode: 'light',
      // Opt-in cross-origin theme bridge (postMessage). Leave empty to keep it disabled.
      // bridge: { allowedOrigins: ['https://portal.example'] },
    },
    metadata: {
      // Controls user-facing document metadata overlays and metadata context-menu actions.
      // Metadata may still be preserved internally for print templates, sorting, diagnostics, etc.
      enabled: true
    },
    pdfSignatures: {
      // Only the literal false turns inspection and every signature symbol off.
      // enabled: false,
      // 'firstPage' (default) starts after the first page; 'allPages' waits for the settled load.
      // inspectAfter: 'allPages',
      // false hides the per-page signature symbol on thumbnails; the document symbol and the
      // toolbar signature overview remain.
      thumbnailPageBadge: true,
      // 'ok' (default) or 'warning': colour of the symbol for a signature the viewer could not
      // check itself ("Not checked in the viewer"). Problems are never shown as less severe.
      uncheckedSeverity: 'ok'
    },
    pdfTextLayer: {
      // Show a PDF page's own text as a selectable, searchable text layer while OCR is off.
      // Off by default; only the literal value true turns it on. Nothing is recognised and no
      // OCR engine file is requested, so no Content-Security-Policy change is needed.
      // enabled: true
    },
    ocr: {
      // In-browser OCR for scanned pages. Off by default; only the literal value true turns it on.
      // Turning it on also needs 'wasm-unsafe-eval' in the script-src of this site's
      // Content-Security-Policy (web.config, and the ODVGateway CSP when the viewer is served
      // through it). See docs-src/runtime-configuration.md.
      enabled: false,
      // Ruling lines of tables and forms are removed from a copy of the page image before
      // recognition. Only the literal false turns the step off.
      // removeRulingLines: true,
      // Recognise the whole document in the background (after the shown page and its
      // neighbours), so the search covers every page in time. Only the literal true turns it on.
      // recognizeWholeDocument: false,
      // Pages recognised at the same time, one worker each (each worker holds its own copy of the
      // engine and the language models). 0 (default) chooses from the pages waiting, the cores
      // and the memory with the thresholds in workerPolicy; an integer 1 to 8 runs that many.
      // workerCount: 0,
      // Thresholds of the automatic choice; the defaults are measured (see
      // docs-src/runtime-configuration.md). Lower maxWorkerCount if the OCR benchmark on the
      // site's own clients shows that eight workers make page browsing stutter there.
      // workerPolicy: { reservedCores: 1, maxWorkerCount: 8, pagesPerWorker: 2, memoryPerWorkerMiB: 110, memoryPerLanguageMiB: 20, memoryBudgetFraction: 0.25, assumedDeviceMemoryGiB: 4 },
      // 'auto' (default): Swedish and English tried together on every text line; 'swedish' or
      // 'english': that model alone, the other is never downloaded. An array of Tesseract
      // language codes still works and replaces the default completely, so list every language
      // the site needs. Each extra language adds some recognition time per page. The viewer
      // ships the Swedish and English models; another language needs assetBaseUrl pointing at
      // a folder that has its <lang>.traineddata.gz.
      // languages: 'auto',
      // The toolbar's search in the text layers. Only the literal false turns it off; the button's
      // place then keeps a status-only indicator of the page's recognition. overridesCtrlF: true
      // lets Ctrl+F open this search instead of the browser's find (off by default).
      // search: { enabled: true, overridesCtrlF: false },
      // Read-aloud (context menu entry and reading language in the settings dialog; only the
      // literal false turns it off; local voices only), and its
      // language guess: each page's language among the OCR languages ("Auto" in the setting),
      // carried by the text layer as lang. Only the literal false turns the guess off.
      // speech: { enabled: true, autoDetectLanguage: true },
      // Support tooling: the OCR benchmark under About -> Diagnostics (only the literal true
      // offers it). It samples the open document and compares worker counts, one language against
      // the configured ones and a downscaled page image; see docs-src/runtime-configuration.md.
      // benchmark: { enabled: false, pageLimit: 40, sampleMode: 'evenly-spaced', workerCounts: [0], languageVariants: ['configured', 'single'], imageScales: [1, 0.75], iterations: 1, pageTimeoutMs: 180000, delayBetweenRunsMs: 500 },
      // Support tooling: the OCR boost benchmark under About -> Diagnostics (only the literal
      // true offers it). It samples the open document and measures maximum throughput, one run
      // per worker count; see docs-src/runtime-configuration.md.
      // boostBenchmark: { enabled: false, pageLimit: 120, workerCounts: [4, 8, 12, 16, 20, 24] },
      // More workers while the user is idle (no input for idleAfterMs, a hidden tab, or a search
      // over the whole document waiting for pages): the viewer climbs in three steps towards
      // maxWorkerCount (bounded by the threads and the memory budget) and stops where a
      // reference page recognises more than slowdownFraction slower than at the cautious count;
      // the first input brings the cautious count back. Only the literal true turns it on; made
      // for recognizeWholeDocument: true (the window alone rarely holds more pages than the
      // cautious count takes at once); see docs-src/runtime-configuration.md.
      // boost: { enabled: false, idleAfterMs: 4000, maxWorkerCount: 32, slowdownFraction: 0.25, pointerTravelPx: 16, triggers: { idle: true, hidden: true, search: true } },
      // Serve the engine, worker and language files from a copy of the viewer's ocr/ folder at
      // the site's own location (same layout; same origin, or CORS-enabled and allowed by the
      // site CSP). No query string or fragment, and only http(s) or relative values.
      // assetBaseUrl: 'https://host.example/odv-ocr/'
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
        // Site-configurable support notice for serious viewer-level load problems. This is useful
        // when source URLs are session-bound and users need host-specific recovery instructions.
        enabled: true,
        showForLoaderError: true,
        showForFailedPages: true,
        minFailedPages: 1,
        failedPageRatio: 0.5,
        requireLoadComplete: false,
        dismissible: true,
        showReloadButton: true,
        showResetSessionButton: true,
        // 'parent-or-current' reloads the embedding host page when ODV runs in a same-origin iframe.
        // Use 'current' for standalone deployments, 'parent' to avoid fallback reloads, or 'none'
        // when a host listens for the odv:session-reset-requested event and performs recovery itself.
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

    // =========================================================================
    // Base paths and runtime i18n
    // =========================================================================
    // These values are normally derived automatically. Override them only if the
    // hosting environment requires explicit control.

    // Example:
    // basePath: "/OpenDocViewer",
    // baseHref: "/OpenDocViewer/",

    i18n: {
      default: 'sv',
      supported: ['en', 'sv'],
      loadPath: 'locales/{{lng}}/{{ns}}.json?v={{ver}}',
      version: 'auto'
    },

    // =========================================================================
    // Keyboard shortcuts
    // =========================================================================
    shortcuts: {
      print: {
        // Ctrl/Cmd+P behavior:
        //   "browser" -> keep native browser print behavior
        //   "disable" -> intercept and cancel Ctrl/Cmd+P
        //   "dialog"  -> intercept and open the OpenDocViewer print dialog
        ctrlOrCmdP: 'dialog'
      }
    },

    // =========================================================================
    // Compare views
    // =========================================================================
    // Per-site switches for the two compare views and their printing. The built-in default is
    // true for every key; this sample shows them switched off. Only a literal false switches off.
    //   enabled: false       -> the view is removed entirely.
    //   print.enabled: false -> the view stays but its print action is removed.
    // Compare mode itself and the side-by-side compare print are not affected.
    // Master capability: false also removes overlay/curtain and their print surfaces.
    // Ordinary viewing, simple side-by-side comparison and normal printing stay available.
    fineTune: { enabled: true },
    compare: {
      overlay: {
        enabled: false,
        print: { enabled: false }
      },
      curtain: {
        enabled: false,
        print: { enabled: false }
      }
    },

    // =========================================================================
    // Print UI behavior
    // =========================================================================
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
        // Optional background cache for common "all pages" PDF prints. After the document has
        // loaded, ODV generates the planned variants so a later print can reuse them. Off by default.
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

      // Optional copy marker. The print dialog uses a checkbox, not a format dropdown.
      // When inactive, {{isCopy}}/{{printFormat}} are empty and no watermark/header marker is emitted.
      format: {
        enabled: true,

        // true  -> use option.value on physical print output when option.printValue is missing
        // false -> use the localized option.label on physical print output when option.printValue is missing
        useValueForOutput: true,

        // Usually keep this disabled and place {{copyMarkerText}} or {{isCopy}} explicitly in printHeader/printFooter.
        // Enable only if you want OpenDocViewer to inject a separate automatic header marker.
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
            copy: 'assets/watermarks/copy.png',
            kopia: 'assets/watermarks/kopia.png'
          },
          // Optional extra CSS appended inside the isolated print iframe for the watermark element.
          // Use this only for trusted, site-local visual tweaks.
          css: ''
        },

        // Only one non-empty option is used by the checkbox UI. Keep value stable for logging;
        // use localized printValue for the actual physical print text.
        options: [
          {
            value: 'copy',
            label: { en: 'Copy', sv: 'Kopia' },
            checkboxLabel: { en: 'Add copy watermark', sv: 'Lägg till KOPIA-vattenstämpel' },
            printValue: { en: 'COPY', sv: 'KOPIA' }
          }
        ]
      }
    },

    // =========================================================================
    // Integration adapters
    // =========================================================================
    integrations: {
      // Other origins ?sessionurl= may read a session from. Default: only the viewer's own origin.
      // See docs-src/integrations.md, "Session URL on another origin".
      // sessionUrl: { allowedOrigins: ['https://host.example'] },
      portableBundle: {
        // Optional mapping from semantic metadata aliases to metadata-record identifiers used by
        // an embedding host's object-document payload. Supported values per alias:
        //   - string:  one field id
        //   - array:   ordered fallback field ids
        //   - object:  { fieldId|fieldIds, prefer, label, type, contexts }
        //
        // Raw metadata records remain available even when this object is empty.
        // Use aliases when a deployment wants stable semantic names for UI/print logic.
        // Field ids below are illustrative examples and should be adjusted per installation.
        metadataAliases: {
          referenceId: {
            fieldId: 'reference-id',
            prefer: 'value',
            label: { en: 'Reference ID', sv: 'Referens-ID' },
            type: 'string',
            contexts: ['screen', 'print', 'sort', 'filter', 'selection']
          },
          subjectName: {
            fieldId: 'subject-name',
            prefer: 'value',
            label: { en: 'Subject', sv: 'Ämne' },
            type: 'string',
            contexts: ['screen', 'print', 'sort', 'filter', 'selection']
          },
          unitCode: {
            fieldId: 'unit-code',
            prefer: 'value',
            label: { en: 'Unit code', sv: 'Enhetskod' },
            type: 'string',
            contexts: ['screen', 'print', 'filter', 'debug']
          },
          unitName: {
            fieldId: 'unit-name',
            prefer: 'lookupValue',
            label: { en: 'Unit name', sv: 'Enhetsnamn' },
            type: 'string',
            contexts: ['screen', 'print', 'filter']
          },
          documentCategory: {
            fieldId: 'category',
            prefer: 'value',
            label: { en: 'Category', sv: 'Kategori' },
            type: 'string',
            contexts: ['screen', 'print', 'filter']
          },
          documentDate: {
            fieldId: 'document-date',
            prefer: 'value',
            label: { en: 'Document date', sv: 'Dokumentdatum' },
            type: 'datetime',
            contexts: ['screen', 'print', 'sort', 'filter', 'selection']
          },
          createdTimestamp: {
            fieldId: 'created-at',
            prefer: 'value',
            label: { en: 'Created timestamp', sv: 'Skapad' },
            type: 'datetime',
            contexts: ['debug', 'support', 'sort']
          },
          modifiedTimestamp: {
            fieldId: 'modified-at',
            prefer: 'value',
            label: { en: 'Modified timestamp', sv: 'Ändrad' },
            type: 'datetime',
            contexts: ['debug', 'support', 'sort']
          },
          numberOfPages: {
            fieldId: 'page-count',
            prefer: 'value',
            label: { en: 'Number of pages', sv: 'Antal sidor' },
            type: 'integer',
            contexts: ['screen', 'print', 'validation']
          },
          documentGuidPart: {
            fieldId: '15',
            prefer: 'value',
            label: { en: 'Document ID', sv: 'Dokument-id' },
            type: 'string',
            contexts: ['screen', 'print', 'debug', 'validation']
          }
        },
        // Optional per-session settings supplied by a bundle from this origin or a listed one. Off by default.
        // Only the named groups are accepted; currently 'userLog' is the only supported group.
        // See docs-src/integrations.md before enabling this boundary.
        // settingsFromBundle: { enabled: false, allow: ['userLog'] }
      }
    },

    // =========================================================================
    // Help / About
    // =========================================================================
    help: {
      manual: {
        // Only the literal false hides the Manual entry and disables the stand-alone manual page.
        // enabled: false,
        // "auto" prefers site HTML when it exists; "standard" ignores site HTML and uses the bundled
        // manual with runtime capability filtering. Unknown values warn and behave as "auto".
        source: 'auto',
        // Site-local HTML fragments can be added without rebuilding the React app.
        // Create `help/site/manual.sv.html` / `help/site/manual.en.html` locally to override.
        sitePathTemplate: 'help/site/manual.{{lng}}.html',
        fallbackPathTemplate: 'help/default/manual.{{lng}}.html',
        fallbackLanguage: 'en'
      },
      about: {
        githubUrl: 'https://github.com/Optimal2/OpenDocViewer',
        contactEmail: 'dev@optimal2.se'
      }
    },

    // =========================================================================
    // User log (proxied via /ODVProxy/)
    // =========================================================================
    userLog: {
      // Enable this in a local site config only when the host endpoint is available.
      enabled: false,
      endpoint: '/ODVProxy/userlog/record',
      transport: 'form',

      ui: {
        // Field visibility rules:
        //   "auto"   -> show when (userLog.enabled || printHeader.enabled)
        //   "always" -> always show the field
        //   "never"  -> never show the field
        showReasonWhen: 'auto',
        showForWhomWhen: 'auto',

        fields: {
          reason: {
            required: true,
            // true keeps stable option.value on print/logs when option.printValue is missing.
            // Prefer option.printValue for localized print output that differs from the UI label.
            useValueForOutput: true,
            maxLen: 255,
            regex: null,
            regexFlags: '',
            placeholder: { en: 'Select reason…', sv: 'Välj orsak…' },

            source: {
              // IMPORTANT: if you override this array, include the complete final list.
              options: [
                {
                  value: 'patient-copy',
                  label: {
                    en: 'Patient copy (verify recipient identity before printing)',
                    sv: 'Patientkopia (kontrollera mottagarens identitet före utskrift)'
                  },
                  printValue: { en: 'Patient copy', sv: 'Patientkopia' }
                },
                {
                  value: 'internal-review',
                  label: { en: 'Internal review', sv: 'Intern granskning' },
                  printValue: { en: 'Internal review', sv: 'Intern granskning' }
                },
                {
                  value: 'legal-request',
                  label: { en: 'Legal request', sv: 'Juridisk begäran' },
                  printValue: { en: 'Legal request', sv: 'Juridisk begäran' }
                },
                {
                  value: 'other',
                  label: { en: 'Other', sv: 'Annat' },
                  printValue: { en: 'Other', sv: 'Annat' },
                  allowFreeText: true,
                  input: {
                    required: true,
                    maxLen: 140,
                    regex: null,
                    regexFlags: '',
                    placeholder: { en: 'Type other reason…', sv: 'Ange annan orsak…' },
                    prefix: { en: 'Other: ', sv: 'Annan: ' },
                    suffix: { en: ' (specified)', sv: ' (angiven)' }
                  }
                }
              ]
            },

            default: null
          },

          forWhom: {
            required: false,
            maxLen: 120,
            regex: null,
            regexFlags: '',
            placeholder: { en: 'Who requested this?', sv: 'Vem begärde detta?' }
          }
        }
      }
    },

    // =========================================================================
    // Print header
    // =========================================================================
    printHeader: {
      enabled: true,
      position: 'top',
      // Default layout is "flow": the header reserves page space and does not cover the
      // source page image. Use layout: 'overlay' only when a deployment explicitly accepts
      // that the header/footer may be drawn on top of the printed page.
      layout: 'flow',
      heightPx: 22,
      applyTo: 'all',
      // Keep the default header compact: at most two short rows. The rendered page image is
      // scaled into the remaining page area, so large headers reduce image size instead of
      // covering source content.
      template: {
        en: '[[{{isCopy}}, "<strong>{{isCopy}}</strong> | "]]{{date}} {{time}} | Page {{page}}/{{totalPages}}[[{{metadata.referenceId}}, " | Reference: {{metadata.referenceId}}"]][[{{metadata.subjectName}}, " | Subject: {{metadata.subjectName}}"]]\n[[{{metadata.unitName}}, "Unit: {{metadata.unitName}} | "]][[{{reasonSelection.output}}, "Reason: {{reasonSelection.output}} | "]][[{{forWhom}}, "For: {{forWhom}} | "]][[{{UserId}}, "Printed by: {{UserId}}"]]',
        sv: '[[{{isCopy}}, "<strong>{{isCopy}}</strong> | "]]{{date}} {{time}} | Sida {{page}}/{{totalPages}}[[{{metadata.referenceId}}, " | Referens: {{metadata.referenceId}}"]][[{{metadata.subjectName}}, " | Ämne: {{metadata.subjectName}}"]]\n[[{{metadata.unitName}}, "Enhet: {{metadata.unitName}} | "]][[{{reasonSelection.output}}, "Orsak: {{reasonSelection.output}} | "]][[{{forWhom}}, "För: {{forWhom}} | "]][[{{UserId}}, "Utskriven av: {{UserId}}"]]'
      },
      css: `
.odv-print-header{ font:8.5px/1.15 Arial,Helvetica,sans-serif; color:#222;
  background:rgba(255,255,255,.35); padding:1.2mm 3mm; overflow:hidden; }
.odv-print-header strong{ color:#000; font-size:10px; letter-spacing:.06em; }
`.trim()
    },

    // =========================================================================
    // Print footer
    // =========================================================================
    printFooter: {
      enabled: true,
      position: 'bottom',
      layout: 'flow',
      heightPx: 14,
      applyTo: 'all',
      // Shows the source/original document id and the page number inside that original document.
      // This is different from {{page}}/{{totalPages}}, which refers to the whole print job.
      template: {
        en: '[[{{doc.documentId}}, "Document: {{doc.documentId}}"]][[{{doc.documentPageNumber}}, " (page: {{doc.documentPageNumber}}"]][[{{doc.documentPageCount}}, "/{{doc.documentPageCount}}"]][[{{doc.documentPageNumber}}, ")"]]',
        sv: '[[{{doc.documentId}}, "Dokument: {{doc.documentId}}"]][[{{doc.documentPageNumber}}, " (sida: {{doc.documentPageNumber}}"]][[{{doc.documentPageCount}}, "/{{doc.documentPageCount}}"]][[{{doc.documentPageNumber}}, ")"]]'
      },
      css: `
.odv-print-footer{ font:8px/1.1 Arial,Helvetica,sans-serif; color:#444;
  background:rgba(255,255,255,.25); padding:.9mm 3mm; overflow:hidden; }
`.trim()
    },

    // =========================================================================
    // Large-document loading, caching, and memory behavior
    // =========================================================================
    documentLoading: {
      // Choose one of: 'performance', 'memory', 'auto'.
      // 'auto' starts aggressively, then degrades one-way when page count or memory pressure grows.
      mode: 'auto',

      warning: {
        // Count-based warnings are disabled by default because many OpenDocViewer runs
        // consist of large numbers of single-page raster files.
        sourceCountThreshold: 0,

        // Warn only for clearly large page volumes by default.
        pageCountThreshold: 10000,

        // Start estimating total page volume after this many sources have been analyzed.
        probePageThresholdSources: 2,

        // Recommendation-only thresholds shown inside the warning dialog.
        minStopRecommendationSources: 0,
        minStopRecommendationPages: 10000
      },

      adaptiveMemory: {
        // Runtime heuristics remain enabled by default, but this SAMPLE intentionally
        // shows a more conservative profile than the built-in defaults in public/odv.config.js.
        // Copy whichever profile best matches the deployment's typical client hardware.
        enabled: true,
        preferPerformanceWhenDeviceMemoryAtLeastGb: 4,
        preferPerformanceWhenJsHeapLimitAtLeastMiB: 1024,

        // When every page is a single raster image and the run is not too large,
        // the viewer may reuse full images for thumbnails instead of generating a
        // separate thumbnail asset for each page.
        reuseFullImageThumbnailsBelowPageCount: 3000,
        // Auto mode stays on the fast eager path up to roughly this many pages unless the browser
        // enters a clearly catastrophic memory condition.
        performanceWindowPageCount: 3000
      },

      fetch: {
        // 'sequential' is safest for ticket links and proxy-backed document endpoints.
        // 'parallel-limited' is faster when the upstream can tolerate multiple in-flight fetches.
        strategy: 'sequential',

        // Number of concurrent network fetches used during the prefetch step.
        // Conservative by default so tokenized/proxied backends are less likely to stall.
        prefetchConcurrency: 4,

        // Retry a small number of transient failures such as browser/network timeouts or
        // gateway-style upstream errors. Permanent failures are not retried.
        prefetchRetryCount: 0,

        // Base backoff before retry attempts. Later retries scale linearly from this value.
        prefetchRetryBaseDelayMs: 750,
        // Abort a single prefetch attempt after this many milliseconds so one slow source does not
        // keep the viewer waiting on that spot in the sequence for too long.
        prefetchRequestTimeoutMs: 10000,

        // Refuse a source larger than this many MiB, using Content-Length when present and a
        // streamed byte cap otherwise. Normalization accepts 16 to 4096; the default is 512.
        // maxSourceSizeMiB: 512,

        // If this many initial source URLs all fail as unavailable and no source has loaded yet,
        // stop early and show the viewer-level problem notice. This catches expired host tickets
        // without logging hundreds of identical failed fetches.
        abortOnSourceUnavailableCount: 8
      },

      sourceStore: {
        // Original source-file bytes.
        //   "memory"    -> keep in memory only
        //   "indexeddb" -> keep in IndexedDB/browser disk cache
        //   "adaptive"  -> start in memory and switch to IndexedDB when thresholds are hit
        mode: 'adaptive',

        // Count-based switching is disabled by default. Size-based switching remains enabled.
        switchToIndexedDbAboveSourceCount: 0,

        // Switch to IndexedDB once the prefetched original source bytes grow beyond this size.
        switchToIndexedDbAboveTotalMiB: 2048,

        //   "none"            -> plain temporary storage
        //   "aes-gcm-session" -> encrypted with an in-memory per-session key
        protection: 'aes-gcm-session',

        staleSessionTtlMs: 24 * 60 * 60 * 1000,

        // Optional document-version reload cache. 0 disables it. When enabled, source blobs survive
        // reloads/reopens for this many milliseconds and are encrypted with a key kept in
        // localStorage (sessionStorage as fallback), so a new host session in the same browser can
        // reuse them. Host ticket URLs are not part of document-version cache keys.
        reloadCacheTtlMs: 0,

        // Small in-memory read cache for recently reused source blobs.
        blobCacheEntries: 12
      },

      assetStore: {
        // Persist already-rendered page blobs so a page normally needs to be rasterized only once.
        enabled: true,
        mode: 'adaptive',

        // Count-based switching is disabled by default. Size-based switching remains enabled.
        switchToIndexedDbAboveAssetCount: 0,

        // Switch to IndexedDB once the rendered asset store grows beyond this size.
        switchToIndexedDbAboveTotalMiB: 4096,

        protection: 'aes-gcm-session',
        staleSessionTtlMs: 24 * 60 * 60 * 1000,
        // Optional document-version reload cache for rendered page blobs. 0 disables it.
        reloadCacheTtlMs: 0,
        blobCacheEntries: 16,

        // Dedicated thumbnails are off by default because the preferred runtime profile reuses the
        // full rendered page for both the main view and the thumbnail pane until memory pressure
        // forces a downgrade.
        persistThumbnails: false,
        // Full pages become visible as soon as their rendered Blob is available. Persisting the
        // rendered Blob to memory/IndexedDB continues in the background so cache writes cannot
        // throttle first display of large PDF runs.
        persistFullPagesInBackground: true,
        // When enabled, ODV checks the rendered-page cache before re-rendering. Disable in support
        // benchmarks to isolate first-load render throughput from IndexedDB cache-miss overhead.
        restoreBeforeRender: true,

        // Keep original single-page raster sources by default for stability. Change this
        // to true only if you explicitly want the original source released after the full
        // page blob has been persisted.
        releaseSinglePageRasterSourceAfterFullPersist: false
      },

      render: {
        // Rendering strategy:
        //   "eager-all"     -> render every page as soon as the source is known
        //   "eager-nearby"  -> render a warm window around the active page
        //   "lazy-viewport" -> render only what the viewport currently needs
        strategy: 'eager-all',

        // Rendering backend:
        //   "hybrid-by-format" -> prefer worker-backed raster/TIFF paths when possible
        //   "main-only"        -> keep rendering on the main thread only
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
          // 0 disables this hardware rule. A value such as 8 keeps low-core clients on the
          // main-thread PDF route while allowing stronger clients to use PDF workers.
          mainThreadBelowHardwareConcurrency: 0,
          smallWorkerBelowPageCount: 0,
          smallWorkerCount: 1,
          fixedWorkerBelowPageCount: 0,
          fixedWorkerCount: 1,
          pagesPerWorker: 1,
          maxWorkerCount: 0
        },

        // Experimental/off by default: use existing PDF worker batch rendering for background
        // warm-up. This mirrors the partitioned render/decode benchmark path for support testing.
        pdfWorkerWarmupBatchMode: 'off',
        pdfWorkerWarmupBatchSize: 0,
        pdfWorkerWarmupRendersPerWorker: 1,

        // Maximum number of main-thread renders allowed when the worker path is unavailable.
        // This value does not set maxConcurrentAssetRenders below: a site that needs fewer
        // simultaneous renders sets both.
        maxConcurrentMainThreadRenders: 3,

        // Maximum number of concurrent page-asset renders allowed in the lazy renderer; the
        // thumbnail list also renders in batches of this size.
        // This pipeline renders page assets in the main thread, so keep this value moderate.
        // Keep this aligned with the normalized runtime defaults from
        // `src/utils/documentLoadingConfig.js`. There is no hidden ViewerProvider-only default of 6
        // for this setting in the current code path.
        // Independent from maxConcurrentMainThreadRenders in auto/performance modes (1..8): a
        // site file that sets only maxConcurrentMainThreadRenders keeps the default here.
        // Memory-pressure modes may still lower both limits to protect the client.
        maxConcurrentAssetRenders: 3,

        // How many page assets to queue per warm-up batch, and how long to wait before the
        // large-pane loading overlay appears for an individual page.
        warmupBatchSize: 48,
        loadingOverlayDelayMs: 90,

        // Full-page scale applies to PDF rendering in the current lazy page-asset pipeline.
        // Raster images and TIFF pages are not upscaled by this setting.
        fullPageScale: 2.0,
        // Legacy alias: auto honors the higher floor; in fixed mode pdfResolution.fixedScale wins.
        // Auto targets a physical resolution (targetDpi) independent of screen and window, so the
        // raster is good for printing too. Raise targetDpi for sharper zooming and printing; the
        // safety caps still apply. headroom/dprCap are accepted but no longer used.
        pdfResolution: {
          mode: 'auto',
          targetDpi: 300,
          fixedScale: 2.0,
          minScale: 1.5,
          maxScale: 6.0,
          maxPixels: 40000000 // Halved on the low memory tier; safety caps override the floor.
        },
        // Resizing does not rerasterize existing assets. Use the one-shot resolution boost.
        // These settings do not upscale TIFF/raster sources or change print/dedicated thumbnail rules.

        // Real thumbnail raster size. The thumbnail pane may still scale the image to fit
        // the currently available width.
        thumbnailMaxWidth: 220,
        thumbnailMaxHeight: 310,

        // Thumbnail asset scheduling strategy:
        //   "adaptive" -> eager for smaller runs, current/visible-first for larger runs
        //   "eager"    -> build all thumbnails in the background
        //   "viewport" -> only build current/visible thumbnails and nearby neighbors
        thumbnailLoadingStrategy: 'eager',

        // Thumbnail source strategy:
        //   "auto"               -> reuse full raster-image assets when appropriate,
        //                           otherwise generate dedicated thumbnail rasters
        //   "dedicated"          -> always generate dedicated thumbnail rasters
        //   "prefer-full-images" -> always reuse the rendered full page for thumbnails
        thumbnailSourceStrategy: 'prefer-full-images',

        // In "adaptive" mode, runs at or below this page count will queue the entire
        // thumbnail set in the background while still keeping a deterministic thumbnail pane.
        thumbnailEagerPageThreshold: 10000,

        // Neighbor prefetch around the active page.
        lookAheadPageCount: 12,
        lookBehindPageCount: 8,

        // How many rows beyond the visible thumbnail range should be considered for work.
        visibleThumbnailOverscan: 24,

        // In-memory object-URL cache limits.
        // The underlying rendered blobs may still remain in the asset store even if an older
        // browser object URL is revoked from RAM.
        fullPageCacheLimit: 2048,
        thumbnailCacheLimit: 4096,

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

    // =========================================================================
    // System log (proxied via /ODVProxy/)
    // =========================================================================
    systemLog: {
      enabled: false,
      endpoint: '/ODVProxy/log',
      token: 'REPLACE_WITH_SYSTEM_LOG_TOKEN'
    }
  };
})(window);
