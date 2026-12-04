# Modules

## server

File count: 10. Line count: 1200. JSDoc symbol count: 39.

- `server/rollingLog.js` - Daily rotating log files for the log servers, with a write that reports its outcome.
- `server/logRetention.js` - Shared best\-effort retention for the optional standalone log servers.
- `server/headerText.js` - Text of an HTTP header value as the sender wrote it.
- `server/clientAddress.js` - The client's address without a port, for the rate limit key and the log records.
- `server/rateLimitConfig.js` - Settings and reporting for the per\-client rate limits of the log servers.
- `server/accessLog.js` - HTTP access log of the log servers: the "combined" line, with a clean address and one line.
- `server/userLogOrigin.js` - Evaluate the browser origin signals used by the user print\-log endpoint.
- `server/userLogPayload.js` - Compatibility reader for form posts and the viewer's JSON print envelope.

## src/app

File count: 3. Line count: 832. JSDoc symbol count: 21.

- `src/app/AppBootstrap.jsx` - Application bootstrap React component.
- `src/app/OpenDocViewer.jsx` - src/app/OpenDocViewer.jsx Main application shell for the viewer.
- `src/app/bootConfig.js` - Runtime boot loader that resolves configuration scripts before React starts.

## src/components

File count: 22. Line count: 8729. JSDoc symbol count: 121.

- `src/components/DocumentRender.jsx` - OpenDocViewer — Active page renderer.
- `src/components/DocumentThumbnailList.jsx` - OpenDocViewer — Deterministic thumbnail strip.
- `src/components/PrintSelectionWorkspace.jsx` - Full\-window print\-selection workspace.
- `src/components/OcrTextLayer.jsx` - Selectable, invisible text over a recognised page image.
- `src/components/SignatureDetailsDialog.jsx` - Signature details dialog \(browser integrity\).
- `src/components/Resizer.jsx` - OpenDocViewer — Resizer Small, focusable separator used to let users resize adjacent panels \(e.g., sidebar/content\) via mouse drag or keyboard interaction.
- `src/components/KeyTips.jsx` - Key tips: hold \`?\` and every toolbar button shows its name in a small label under it, so the icons can be learnt without hovering them one by one; release the key and the labels go.
- `src/components/LoadingSpinner.jsx` - OpenDocViewer — Loading Spinner Minimal, accessible loading indicator.

## src/components/common

File count: 1. Line count: 36. JSDoc symbol count: 1.

- `src/components/common/StatusLed.jsx` - Small reusable LED\-style status indicator.

## src/components/DocumentLoader

File count: 8. Line count: 4135. JSDoc symbol count: 106.

- `src/components/DocumentLoader/documentLoaderUtils.js` - OpenDocViewer — Loader Utilities Helper utilities used by the DocumentLoader pipeline: • Build document URL lists \(pattern mode and demo mode\) • Fetch as ArrayBuffer \(with optional AbortSignal\) • Page counting \(PDF / TIF
- `src/components/DocumentLoader/DocumentLoader.js` - OpenDocViewer — Document loader orchestrator.
- `src/components/DocumentLoader/mainThreadRenderer.js` - OpenDocViewer — Main\-thread renderers for PDF & TIFF Render multi\-page formats \(PDF/TIFF\) on the main thread when necessary \(e.g., worker fallback, low\-core devices, or when explicitly configured\).
- `src/components/DocumentLoader/workerHandler.js` - OpenDocViewer — Worker orchestration & message handling \- Create image workers for off\-main\-thread rasterization/conversion.
- `src/components/DocumentLoader/sources/explicitListSource.js` - OpenDocViewer — Explicit Source List Normalizer Convert a PortableDocumentBundle into a flat, ordered list of file entries that the loader can process deterministically.
- `src/components/DocumentLoader/batchHandler.js` - OpenDocViewer — Minimal, fair worker\-batch scheduler Distribute image\-decoding jobs across a pool of Web Workers without monopolizing the main thread.
- `src/components/DocumentLoader/LoadPressureDialog.jsx` - Large\-load warning dialog shown before / during very heavy loading runs.
- `src/components/DocumentLoader/DemoControls.jsx` - OpenDocViewer — Demo Controls for “one\-file\-per\-format” demo mode \- Provide a simple control bar: "Total pages/files" \+ JPG/PNG/TIF/PDF buttons \+ a new "Mix" button.

## src/components/DocumentToolbar

File count: 22. Line count: 8637. JSDoc symbol count: 126.

- `src/components/DocumentToolbar/printRangeDialogHelpers.js` - Pure helpers and shared constants for the print\-range dialog.
- `src/components/DocumentToolbar/usePrintPipeline.js` - File: src/components/DocumentToolbar/usePrintPipeline.js The ONE print pipeline of the viewer: print dialog target, print options, user print log, the direct\-versus\-generated\-PDF...
- `src/components/DocumentToolbar/usePrintRangeDialog.js` - Hook \+ helpers for PrintRangeDialog.
- `src/components/DocumentToolbar/DocumentToolbar.jsx` - Main toolbar UI for page navigation, zoom, comparison, image adjustments, help, language, and print entry.
- `src/components/DocumentToolbar/OcrSearchBar.jsx` - Search in the recognised text, from the toolbar: a search button \(the first control of the toolbar's end group; the placement is OcrToolbarActions.jsx's\) that doubles as the page's OCR status \(an LED on the button and th
- `src/components/DocumentToolbar/SettingsOverlayDialog.jsx` - The viewer's settings in one dialog, opened from the gear button at the end of the toolbar.
- `src/components/DocumentToolbar/usePdfPrebuildAllPages.js` - Background prebuild/cache for configured "all pages" generated\-PDF variants.
- `src/components/DocumentToolbar/ThemeMenuButton.jsx` - Compact theme selector for the toolbar.

## src/components/DocumentViewer

File count: 18. Line count: 8315. JSDoc symbol count: 169.

- `src/components/DocumentViewer/hooks/useViewerEffects.js` - File: src/components/DocumentViewer/hooks/useViewerEffects.js Cross\-cutting viewer effects.
- `src/components/DocumentViewer/CompareTransformControls.jsx` - Fine\-tuning panel for one page: everything the page can be adjusted with \- its free transform \(utils/compareTransform.js\) and its image adjustments \(utils/imageAdjustments.js\).
- `src/components/DocumentViewer/useDocumentViewer.js` - Primary viewer\-state hook.
- `src/components/DocumentViewer/DocumentViewerRender.jsx` - OpenDocViewer — Main Viewer Rendering Wrapper Render the primary document pane \(and optional comparison pane\) by delegating all heavy lifting to &lt;DocumentRender /&gt;.
- `src/components/DocumentViewer/compareViewKeys.js` - File: src/components/DocumentViewer/compareViewKeys.js Keyboard targets shared by the full\-surface compare views \(CompareOverlayView.jsx, CompareCurtainView.jsx\): which focused el...
- `src/components/DocumentViewer/hooks/usePaneImageAdjustments.js` - File: src/components/DocumentViewer/hooks/usePaneImageAdjustments.js Per\-pane image adjustments \(brightness, contrast, grayscale, invert\) and the resets that combine them with the...
- `src/components/DocumentViewer/hooks/useViewerKeyboardNavigation.js` - Global keyboard navigation, zoom, rotation, and selection shortcuts for DocumentViewer.
- `src/components/DocumentViewer/DocumentViewer.jsx` - OpenDocViewer — Document Viewer \(Container\) Tie together: • Toolbar \(actions, zoom, adjustments\) • Thumbnails \(navigation \+ selection reset\) • Main renderer \(canvas/img\) This component wires ViewerContext state into the

## src/components/Manual

File count: 4. Line count: 1790. JSDoc symbol count: 52.

- `src/components/Manual/manualSearch.js` - In\-manual text search: locale\-aware case folding, match collection over the rendered manual and highlighting through the CSS Custom Highlight API with a \`&lt;mark&gt;\` fallback.
- `src/components/Manual/manualNavigation.js` - Scrolling, focus and URL\-fragment helpers for navigating inside a rendered manual.
- `src/components/Manual/ManualView.jsx` - Shared manual body: loads the configured manual source for the current UI language, filters the standard manual by enabled features, renders a contents tree built from the h2/h3 headings, an in\-manual search with highlig
- `src/components/Manual/manualDocument.js` - Manual source loading and HTML preparation shared by every manual host \(the overlay dialog and a full\-page view\).

## src/contexts

File count: 5. Line count: 3681. JSDoc symbol count: 102.

- `src/contexts/viewerContext.js` - Per\-page compare transform \(utils/compareTransform.js\): scale multiplies the base zoom \(1 \= 100 %\), dx / dy are CSS px at transform scale 1, rotation is degrees in \[0, 360\).
- `src/contexts/ViewerProvider.jsx` - OpenDocViewer — Viewer state provider.
- `src/contexts/ThemeProvider.jsx` - src/contexts/ThemeProvider.jsx OpenDocViewer — Theme state context \(React\) Centralize theme handling with: \- explicit themes: normal / light / dark \- an implicit system\-following startup mode when the user has not chosen
- `src/contexts/themeContext.js` - Create the Theme context with a safe default to avoid undefined access if a consumer is mounted outside the provider by mistake.
- `src/contexts/readAloudContext.js` - The read\-aloud state shared by the page's context menu \("Read the selection aloud" / "Stop reading aloud", components/ReadAloudMenuItem.jsx\) and the settings dialog \(the "Reading language" row, DocumentToolbar/SettingsOv

## src/ErrorBoundary.jsx

File count: 1. Line count: 297. JSDoc symbol count: 12.

- `src/ErrorBoundary.jsx` - OpenDocViewer — React Error Boundary \- Catch unexpected render/runtime errors in descendant components.

## src/generated

File count: 2. Line count: 4. JSDoc symbol count: 0.

- `src/generated/standard-manual/manual.en.js` - Default export for manual.en.
- `src/generated/standard-manual/manual.sv.js` - Default export for manual.sv.

## src/hooks

File count: 12. Line count: 1918. JSDoc symbol count: 62.

- `src/hooks/useOcrTextLayers.js` - Runs OCR for the pages near the viewer's focus and exposes the outcomes per page.
- `src/hooks/useNavigationModifierState.js` - Shared modifier\-key state for navigation and compare\-aware viewer actions.
- `src/hooks/usePageTimer.js` - OpenDocViewer — Continuous Page Navigation Timer \(React hook\) Provide a tiny utility for press\-and\-hold page navigation: \- Invokes a caller\-supplied callback immediately \(leading edge\) and then repeatedly after an initia
- `src/hooks/useReadAloud.js` - Read the selected recognised text aloud: the state behind the page's context menu entry and the toolbar's "Reading language" section \(contexts/readAloudContext.js\).
- `src/hooks/useDocumentLoadSettled.js` - OpenDocViewer — has the document finished loading, as far as OCR is concerned?
- `src/hooks/useMinimumFontSize.js` - The smallest font size the browser lays text out at \(utils/ocrTextLayout.js, measureMinimumFontSize\), kept current for a component that has to size invisible text exactly: the OCR text layer.
- `src/hooks/useKeyTipsHeld.js` - Whether the key tips key \(\`?\`\) is held: the one piece of the key tips \(components/KeyTips.jsx\) that lives while the viewer runs.
- `src/hooks/usePageNavigation.js` - OpenDocViewer — Page Navigation Hook \(React\) Provide memoized handlers for page navigation \(first/prev/next/last\) and continuous navigation timers suitable for press\-and\-hold UI \(e.g., mousedown\).

## src/i18n.js

File count: 1. Line count: 567. JSDoc symbol count: 21.

- `src/i18n.js` - i18n bootstrap for OpenDocViewer.

## src/index.jsx

File count: 1. Line count: 73. JSDoc symbol count: 2.

- `src/index.jsx` - OpenDocViewer — Application Entry \- Load global styles \(CSS variables \+ layout\).

## src/integrations

File count: 8. Line count: 2360. JSDoc symbol count: 65.

- `src/integrations/integrationSettings.js` - Per\-integration settings carried by a Portable Document Bundle.
- `src/integrations/ompThemeBridge.js` - Opt\-in cross\-origin theme bridge for the shared OMP theme preference.
- `src/integrations/parentBridge.js` - Same\-origin parent\-window bootstrap adapter.
- `src/integrations/normalizePortableBundle.js` - Normalizes multiple host payload shapes into the project's neutral portable bundle shape.
- `src/integrations/bootstrapRuntime.js` - Startup mode detection and host\-integration entry point.
- `src/integrations/sessionToken.js` - OpenDocViewer — Session Token Reader \(Browser\-only\) Decode an optional Base64/URL\-safe Base64 JSON payload provided via the query string: ?sessiondata\=&lt;base64&gt; This enables hosts to pass a compact, self\-contained “portab
- `src/integrations/sessionUrl.js` - Fetch a host\-prepared Portable Document Bundle from a short URL query value.
- `src/integrations/urlParams.js` - OpenDocViewer — URL Parameter Reader \(Browser\-only\) Read a minimal set of query parameters to bootstrap the viewer in “pattern mode”, i.e.

## src/logging

File count: 2. Line count: 798. JSDoc symbol count: 49.

- `src/logging/systemLogger.js` - src/logging/systemLogger.js OpenDocViewer — Frontend Logging Controller \(ESM\) \- Provide a small, dependency\-light logging facade for the browser app.
- `src/logging/userLogger.js` - UserLogController — client\-side controller for \*\*user\*\* print logs \(backend\-agnostic\).

## src/manual\-page

File count: 3. Line count: 178. JSDoc symbol count: 4.

- `src/manual-page/main.jsx` - Entry of the stand\-alone manual page \(manual/index.html\).
- `src/manual-page/ManualPage.jsx` - The stand\-alone manual page \(served as \`&lt;ODV base&gt;/manual/\`\): a header with the page title and the viewer's own theme and language menus, and the shared manual view filling the rest.
- `src/manual-page/mountManualPage.jsx` - Mount the stand\-alone manual page into a container, the way src/index.jsx mounts the viewer: apply the shared theme and toolbar density to the document before the first render, then render the page inside the viewer's Th

## src/ocr

File count: 24. Line count: 5114. JSDoc symbol count: 213.

- `src/ocr/index.js` - Entry point of the OCR module: the file the viewer imports while OCR is on, and only through \`src/utils/ocrLoader.js\` with \`import\(\)\` after \`isOcrEnabled\(\)\` returned true.
- `src/ocr/prepareImageCore.js` - The image preparation itself, written for both threads: the dedicated worker \(src/ocr/prepareWorker.js\) runs it off the main thread, and prepareImage.js runs it on the main thread where the browser gives the worker no de
- `src/ocr/classify.js` - Decides, per page, whether OCR is worth running.
- `src/ocr/lineRemoval.js` - Ruling\-line removal before recognition: the pre\-processing step for ruled tables and forms.
- `src/ocr/boostBenchmark.js` - Opt\-in OCR \*boost\* benchmark \(\`ocr.boostBenchmark.enabled\`\): the same measurement as benchmark.js, but at and above the ceiling of the viewer's own worker policy.
- `src/ocr/engine.js` - Thin wrapper around a tesseract.js worker.
- `src/ocr/imagePreparer.js` - Hands page images to the preparation worker \(src/ocr/prepareWorker.js\) and falls back to the main thread where it cannot.
- `src/ocr/benchmark.js` - Opt\-in OCR benchmark \(\`ocr.benchmark.enabled\`\): recognises a sample of the loaded document's pages once per scenario and reports what each scenario cost, so a site can measure how many workers \(\`ocr.workerCount\`\), which

## src/PerformanceMonitor.jsx

File count: 1. Line count: 1421. JSDoc symbol count: 21.

- `src/PerformanceMonitor.jsx` - src/PerformanceMonitor.jsx OpenDocViewer — Lightweight Performance HUD \- Provide optional, low\-impact visibility into runtime performance and viewer state.

## src/schemas

File count: 1. Line count: 73. JSDoc symbol count: 5.

- `src/schemas/portableBundle.js` - OpenDocViewer — Portable Document Bundle Schema \(ESM\) Define the canonical shape \(JSDoc typedefs\) and the schema version for a portable, serializable set of documents.

## src/types

File count: 1. Line count: 102. JSDoc symbol count: 13.

- `src/types/jsdoc-types.js` - Centralized JSDoc\-only type and callback definitions.

## src/utils

File count: 74. Line count: 25630. JSDoc symbol count: 1075.

- `src/utils/runtimeConfig.js` - Runtime configuration helpers.
- `src/utils/documentLoadingConfig.js` - OpenDocViewer — runtime helpers for fetch/render/memory policies.
- `src/utils/viewerPreferences.js` - Lightweight persisted viewer preferences.
- `src/utils/compareTransform.js` - File: src/utils/compareTransform.js Free per\-page transform for the compare view: stepless scale, free pan and 0.1 degree rotation, one transform per compared page \( primary \= lef...
- `src/utils/imageAdjustments.js` - File: src/utils/imageAdjustments.js Per\-pane pixel adjustments \(brightness, contrast, grayscale, invert\) and the quarter turn the canvas draws.
- `src/utils/pageEdits.js` - File: src/utils/pageEdits.js A page's session edits as one value: its transform \(utils/compareTransform.js, whose rotation carries the 90\-degree turns\) and its image adjustment \(u...
- `src/utils/pdfSignatureStatus.js` - Signature UI status helpers for browser integrity.
- `src/utils/pdfResolution.js` - Pure, per\-page PDF display resolution policy shared by browser and worker renderers.

## src/workers

File count: 4. Line count: 1709. JSDoc symbol count: 4.

- `src/workers/imageWorker.js` - OpenDocViewer — image / TIFF worker.
- `src/workers/pdfPageWorker.js` - OpenDocViewer \- PDF page image worker.
- `src/workers/pdfSignatureWorker.js` - Web worker entry for PDF signature inspection.
- `src/workers/pdfWorker.js` - OpenDocViewer \- generated PDF worker.
