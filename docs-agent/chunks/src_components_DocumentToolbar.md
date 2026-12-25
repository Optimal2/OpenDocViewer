# OpenDocViewer / src/components/DocumentToolbar

File count: 23. Line count: 9115. JSDoc symbol count: 134.

## src/components/DocumentToolbar/AboutOverlayDialog.jsx

Small About dialog for version/build/support information.

Exports: `AboutOverlayDialog`

Local imports: `src/utils/runtimeConfig.js`, `src/utils/supportDiagnostics.js`

Symbols:

- `resolveAboutInfo` (function) - No description.
- `currentLanguageOf` (function) - The language in use, or the one i18next is changing to while its texts are being fetched.
- `module.exports` (function) - No description.
- `AboutOverlayDialog~benchmarkControllerRef` (constant) - The benchmark that runs now; the buttons allow one at a time.
- `<anonymous>~handleEscape` (function) - No description.

## src/components/DocumentToolbar/CustomFitSizeFields.jsx

The limits of the "Custom size" fit \(the 1:X button\): the largest share of the window width, of the window height and of the page's actual size the page may take.

Exports: `CustomFitSizeFields`

Symbols:

- `BASIC_CUSTOM_SIZE_FIELDS` (constant) - Fields shown by default \(window width\) vs.
- `CustomFitSizeFields` (function) - No description.

## src/components/DocumentToolbar/DocumentToolbar.jsx

Main toolbar UI for page navigation, zoom, comparison, image adjustments, help, language, and print entry.

Exports: `DocumentToolbar`

Local imports: `src/logging/userLogger.js`, `src/logging/systemLogger.js`, `src/components/DocumentToolbar/PageNavigationButtons.jsx`, `src/components/DocumentToolbar/ZoomButtons.jsx`, `src/components/DocumentToolbar/PrintPipelineDialogs.jsx`, `src/components/DocumentToolbar/usePrintPipeline.js`, `src/components/DocumentToolbar/ToolbarEndActions.jsx`, `src/components/DocumentToolbar/OcrToolbarActions.jsx`, `src/utils/runtimeConfig.js`, `src/utils/imageAdjustments.js`, `src/utils/neutralSnap.js`, `src/utils/pdfResolutionBoost.js`

Symbols:

- `AnyRef` (typedef) - Mutable ref\-like object used by the toolbar.
- `ImageProperties` (typedef) - Editable image state shown by the toolbar.
- `PageNumberSetter` (typedef) - React\-like numeric page setter used by the toolbar.
- `ZoomState` (typedef) - Zoom display state used by the newer toolbar UX paths.
- `DocumentToolbarProps` (typedef) - Props for \{@link DocumentToolbar\}.
- `OCR_BENCHMARK_KEEP_AROUND_SHOWN_PAGE` (constant) - Pages on either side of the shown page whose renders the OCR benchmark leaves to the viewer.
- `liveOcrPauses` (constant) - Benchmarks that hold the live OCR queue paused, per setter of the viewer's pause flag.
- `pauseLiveOcr` (function) - Pause the live OCR queue until the returned function is called; it goes on when the last benchmark that paused it has ended.
- `ONE_TO_ONE_EPS` (constant) - Epsilon for considering zoom ≈ 100% \(0.5%\).
- `DocumentToolbar` (function) - Toolbar shell for page navigation, zoom, comparison, image adjustments, help, language, and print entry.
- `<anonymous>~handlePointerDown` (function) - No description.
- `<anonymous>~handleEscape` (function) - No description.

## src/components/DocumentToolbar/HelpMenuButton.jsx

Toolbar help menu with entries for the manual and About dialog.

Exports: `HelpMenuButton`

Local imports: `src/utils/runtimeConfig.js`, `src/utils/manualEnabled.js`, `src/components/common/StatusLed.jsx`

Symbols:

- `<anonymous>~handlePointerDown` (function) - No description.
- `<anonymous>~handleKeyDown` (function) - No description.

## src/components/DocumentToolbar/HelpOverlayDialog.jsx

Full\-screen help overlay for OpenDocViewer.

Exports: `HelpOverlayDialog`

Symbols:

- `module.exports` (function) - No description.
- `<anonymous>~handleEscape` (function) - No description.

## src/components/DocumentToolbar/hooks/usePrintRangeConfig.js

Runtime\-configuration derivation for PrintRangeDialog.

Exports: `usePrintRangeConfig`

Local imports: `src/utils/localizedValue.js`, `src/utils/runtimeConfig.js`, `src/integrations/integrationSettings.js`, `src/utils/viewerPreferences.js`, `src/components/DocumentToolbar/printRangeDialogHelpers.js`

Symbols:

- `module:usePrintRangeConfig` (module) - Runtime\-configuration derivation for PrintRangeDialog.
- `module:usePrintRangeConfig.usePrintRangeConfig` (function) - No description.

## src/components/DocumentToolbar/LanguageMenuButton.jsx

Compact language selector: a button with a menu of the interface languages.

Exports: `LanguageMenuButton`

Symbols:

- `resolveLanguageLabel` (function) - No description.
- `<anonymous>~handlePointerDown` (function) - No description.
- `<anonymous>~handleKeyDown` (function) - No description.
- `LanguageMenuButton~handleSelectLanguage` (function) - No description.
- `LanguageMenuButton~closeMenu` (function) - Close the menu and give the focus back to the button \(a choice unmounts the focused item\).

## src/components/DocumentToolbar/ManualOverlayDialog.jsx

Manual overlay: modal dialog chrome \(title bar, reload, open\-in\-new\-tab and close buttons, focus trap, Escape and backdrop handling\) around the shared \{@link ManualView\}, which loads, filters, searches and navigates the

Exports: `ManualOverlayDialog`

Local imports: `src/components/Manual/ManualView.jsx`, `src/components/Manual/manualDocument.js`, `src/utils/runtimeConfig.js`

Symbols:

- `MANUAL_TITLE_ID` (constant) - Id of the dialog title.
- `MANUAL_DIALOG_IDS` (constant) - Ids the dialog renders around the manual view.
- `module.exports` (function) - No description.
- `ManualOverlayDialog~handleManualTabTrap` (function) - Keep forward and reverse Tab navigation inside the open modal dialog.

## src/components/DocumentToolbar/OcrSearchBar.jsx

Search in the recognised text, from the toolbar: a search button \(the first control of the toolbar's end group; the placement is OcrToolbarActions.jsx's\) that doubles as the page's OCR status \(an LED on the button and th

Exports: `OcrSearchBar`

Local imports: `src/contexts/viewerContext.js`, `src/components/common/StatusLed.jsx`, `src/utils/ocrPageKey.js`, `src/utils/ocrStatus.js`, `src/utils/ocrSearch.js`, `src/utils/ocrSearchPlacement.js`, `src/components/DocumentViewer/hooks/useViewerEffects.js`, `src/utils/ocrBoostStatus.js`, `src/utils/ocrProgress.js`, `src/utils/runtimeConfig.js`

Symbols:

- `OCR_PENDING_STATUSES` (constant) - Statuses \(src/ocr/queue.js OCR\_PAGE\_STATUS\) of a page still waiting for OCR.
- `OCR_ACTIVE_STATUSES` (constant) - Statuses of a page being worked on right now: one for each of the queue's pages in flight.
- `OCR_FINAL_STATUSES` (constant) - Statuses of a page whose outcome is final: nothing more will be done about it.
- `OCR_TOOLTIP_STATUS_KEYS` (constant) - Status keys \(utils/ocrStatus.js\) of a displayed page without text to search, for a reason that stands still: said in the search button's tooltip, which otherwise only names the bu...
- `matchIdOf` (function) - The bar's own name of a match.
- `module.exports` (function) - No description.
- `OcrSearchBar~goToMatch` (constant) - No description.
- `OcrSearchBar~step` (constant) - Enter / the arrows: a current match on another page is shown first \(the position does not move\), unless its page was already asked for \(a hidden page lands on the nearest shown on...
- `OcrSearchBar~handleInputKeyDown` (function) - No description.
- `OcrSearchBar~handlePanelKeyDown` (function) - Escape closes the field from any of its controls.

## src/components/DocumentToolbar/OcrToolbarActions.jsx

The toolbar's OCR group: the search in the text layers \(OcrSearchBar.jsx\), behind its runtime switches.

Exports: `OcrToolbarActions`

Local imports: `src/components/DocumentToolbar/OcrSearchBar.jsx`, `src/components/common/StatusLed.jsx`, `src/utils/runtimeConfig.js`

Symbols:

- `module.exports` (function) - No description.

## src/components/DocumentToolbar/PageNavigationButtons.jsx

Page navigation controls with support for single\-step clicks and continuous stepping on press\-and\-hold.

Exports: `PageNavigationButtons`

Local imports: `src/hooks/useAcceleratingHoldRepeat.js`

Symbols:

- `clampPage` (function) - Page navigation button group.

## src/components/DocumentToolbar/printFieldLabels.js

Visible label for an optional/required print\-dialog field.

Exports: `resolvePrintFieldLabel`

Symbols:

- `resolvePrintFieldLabel` (function) - No description.

## src/components/DocumentToolbar/PrintPipelineDialogs.jsx

The dialogs of the ONE print pipeline \(usePrintPipeline.js\): the print dialog and the generated\-PDF progress \(modal, or a dock while working in the background\).

Exports: `PrintPipelineDialogs`

Local imports: `src/utils/pageEdits.js`, `src/components/DocumentToolbar/PrintRangeDialog.jsx`

Symbols:

- `formatPdfProgressBody` (function) - No description.
- `getPdfProgressPercent` (function) - No description.
- `module.exports` (function) - No description.

## src/components/DocumentToolbar/PrintRangeDialog.jsx

Unified print dialog with a single print\-method selector and shared print\-details section.

Exports: `PrintRangeDialog`

Local imports: `src/components/DocumentToolbar/usePrintRangeDialog.js`, `src/components/DocumentToolbar/printFieldLabels.js`, `src/utils/pageEdits.js`

Symbols:

- `PrintSubmitDetail` (typedef) - Structured payload returned to the caller on submit.
- `resolveExtraHint` (function) - Hint under the extra text of a reason option.

## src/components/DocumentToolbar/printRangeDialogHelpers.js

Pure helpers and shared constants for the print\-range dialog.

Exports: `getCfg`, `safeRegex`, `hasTextValue`, `resolveOptionPrintText`, `resolvePrintAction`, `normalizePdfOrientationMode`, `buildSelectedOptionDetails`, `ensureODVPrintCSS`

Local imports: `src/utils/localizedValue.js`

Symbols:

- `module:printRangeDialogHelpers` (module) - Pure helpers and shared constants for the print\-range dialog.
- `module:printRangeDialogHelpers.getCfg` (function) - Read the runtime configuration \(merged defaults \+ site overrides\).
- `module:printRangeDialogHelpers.safeRegex` (function) - Build a safe RegExp from optional pattern/flags.
- `module:printRangeDialogHelpers.hasTextValue` (function) - No description.
- `module:printRangeDialogHelpers.resolveOptionPrintText` (function) - Resolve the string that should be used on physical print/log output for an option.
- `module:printRangeDialogHelpers.resolvePrintAction` (function) - Resolve a configurable print dialog action.
- `module:printRangeDialogHelpers.normalizePdfOrientationMode` (function) - No description.
- `module:printRangeDialogHelpers.buildSelectedOptionDetails` (function) - Build token\-friendly details for the selected option without forcing templates to use list indexes.
- `module:printRangeDialogHelpers.ensureODVPrintCSS` (function) - Ensure base print CSS is injected once per document.

## src/components/DocumentToolbar/SettingsOverlayDialog.jsx

The viewer's settings in one dialog, opened from the gear button at the end of the toolbar.

Exports: `SettingsOverlayDialog`

Local imports: `src/contexts/themeContext.js`, `src/contexts/readAloudContext.js`, `src/components/DocumentToolbar/CustomFitSizeFields.jsx`

Symbols:

- `languageLabel` (function) - No description.
- `themeLabel` (function) - No description.
- `printModeLabel` (function) - No description.
- `zoomModeLabel` (function) - No description.
- `SegmentedChoice` (function) - A row of mutually exclusive choices drawn as one segmented control.
- `module.exports` (function) - No description.
- `SettingsOverlayDialog~handleTabTrap` (function) - Keep Tab and Shift\+Tab inside the open modal dialog.
- `SettingsOverlayDialog~handleTabListKeyDown` (function) - Arrow keys, Home and End move between the categories, as in any tab list.

## src/components/DocumentToolbar/ThemeMenuButton.jsx

Compact theme selector for the toolbar.

Exports: `ThemeMenuButton`

Local imports: `src/contexts/themeContext.js`

Symbols:

- `resolveThemeModeLabel` (function) - No description.
- `resolveThemeModeIcon` (function) - No description.
- `resolveSelectedMode` (function) - No description.
- `<anonymous>~handlePointerDown` (function) - No description.
- `<anonymous>~handleKeyDown` (function) - No description.
- `ThemeMenuButton~handleSelect` (function) - No description.

## src/components/DocumentToolbar/ThemeToggleButton.jsx

Small button that toggles between light/dark themes using the ThemeContext.

Exports: `ThemeToggleButton`

Local imports: `src/contexts/themeContext.js`

Symbols:

- `module.exports` (member) - Exported ThemeToggleButton component.

## src/components/DocumentToolbar/ToolbarEndActions.jsx

The end group of a toolbar: the settings button \(gear\) and the help menu \(manual, About\), with the three dialogs they open.

Exports: `ToolbarEndActions`

Local imports: `src/components/DocumentToolbar/SettingsOverlayDialog.jsx`, `src/components/DocumentToolbar/ManualOverlayDialog.jsx`, `src/components/DocumentToolbar/AboutOverlayDialog.jsx`, `src/components/DocumentToolbar/HelpMenuButton.jsx`, `src/utils/runtimeConfig.js`, `src/utils/viewerPreferences.js`

Symbols:

- `ToolbarEndActions` (function) - No description.

## src/components/DocumentToolbar/usePdfPrebuildAllPages.js

Background prebuild/cache for configured "all pages" generated\-PDF variants.

Exports: `usePdfPrebuildAllPages`

Local imports: `src/logging/systemLogger.js`, `src/utils/runtimeConfig.js`, `src/utils/printPdf.js`, `src/utils/pdfPrebuildPlan.js`, `src/utils/pdfPrintCacheKey.js`, `src/utils/pageEdits.js`, `src/utils/printDateTime.js`

Symbols:

- `throwIfAborted` (function) - No description.
- `isAbortError` (function) - No description.
- `normalizePdfOrientation` (function) - No description.
- `isCacheableAllPagesRequest` (function) - No description.
- `createVariantDetail` (function) - No description.
- `runLimited` (function) - Run async work with bounded concurrency.
- `createSessionPageNumbers` (function) - No description.
- `module.exports` (function) - No description.

## src/components/DocumentToolbar/usePrintPipeline.js

File: src/components/DocumentToolbar/usePrintPipeline.js The ONE print pipeline of the viewer: print dialog target, print options, user print log, the direct\-versus\-generated\-PDF...

Exports: `EMPTY_PDF_PROGRESS`, `isComposedCompareDetail`, `normalizeToolbarPageNumber`, `usePrintPipeline`

Local imports: `src/logging/userLogger.js`, `src/logging/systemLogger.js`, `src/utils/printUtils.js`, `src/components/DocumentToolbar/usePdfPrebuildAllPages.js`, `src/utils/pageEdits.js`, `src/utils/runtimeConfig.js`, `src/utils/pdfPrintCacheKey.js`, `src/utils/printDateTime.js`

Symbols:

- `module:usePrintPipeline` (module) - File: src/components/DocumentToolbar/usePrintPipeline.js The ONE print pipeline of the viewer: print dialog target, print options, user print log, the direct\-versus\-generated\-PDF...
- `module:usePrintPipeline~COMPOSED_VIEW_PRINTERS` (constant) - Compare views that print as one composed page, with their print helpers.
- `module:usePrintPipeline~canPrintComposedView` (function) - Read capability at use time, including delayed submits from a stale dialog.
- `module:usePrintPipeline~isPdfAbortError` (function) - No description.
- `module:usePrintPipeline~getPdfErrorText` (function) - The text a failed PDF shows.
- `module:usePrintPipeline~sortPageNumbers` (function) - No description.
- `module:usePrintPipeline~getSessionPdfCacheKey` (function) - Key of a kept PDF.
- `module:usePrintPipeline.isComposedCompareDetail` (function) - True for the dialog detail of a compare\-view print \( activeScope compare\-overlay / compare\-curtain \): both compared pages composed onto one page.
- `module:usePrintPipeline.normalizeToolbarPageNumber` (function) - Clamp a page number to the visible page range.
- `module:usePrintPipeline~PrintSubmitDetail` (typedef) - Detail payload emitted by the print dialog.
- `module:usePrintPipeline~ComposedPrintTarget` (typedef) - A compare view asking the shared dialog to print it as one page.
- `module:usePrintPipeline~PrintPipelineParams` (typedef) - No description.

## src/components/DocumentToolbar/usePrintRangeDialog.js

Hook \+ helpers for PrintRangeDialog.

Exports: `ensureODVPrintCSS`, `getCfg`, `safeRegex`, `usePrintRangeController`

Local imports: `src/utils/printUtils.js`, `src/utils/localizedValue.js`, `src/components/DocumentToolbar/printRangeDialogHelpers.js`, `src/components/DocumentToolbar/hooks/usePrintRangeConfig.js`

Symbols:

- `NO_ADJUSTED_PAGES` (constant) - No adjusted pages; one array so that the dialog's memo keeps its identity.
- `PrintSubmitDetail` (typedef) - Structured payload returned to the caller on submit.
- `usePrintRangeController` (function) - Hook that encapsulates state, derived values, effects and handlers for PrintRangeDialog.
- `usePrintRangeController~onDialogKeyDown` (constant) - No description.
- `usePrintRangeController~makeDescendingSequence` (constant) - No description.
- `usePrintRangeController~validateRange` (constant) - No description.
- `usePrintRangeController~validateUserFields` (constant) - Check the reason and recipient fields.
- `usePrintRangeController~composePrintFormat` (constant) - No description.
- `usePrintRangeController~composeReason` (constant) - No description.
- `usePrintRangeController~extras` (constant) - No description.
- `usePrintRangeController~composeSubmitDetail` (constant) - Compose and validate the print payload for the current dialog state.
- `usePrintRangeController~submitWithBackend` (constant) - No description.

## src/components/DocumentToolbar/ZoomButtons.jsx

Zoom control cluster: \[ \- \] \[ % editable \] \[ \+ \] \| \[ 1:1 \] \[ Fit Page \] \[ Fit Width \] \[ Custom Fit \] The limits of the custom fit and the default zoom mode are settings of the viewer and are edited in the settings dialog

Exports: `ZoomButtons`

Local imports: `src/hooks/useAcceleratingHoldRepeat.js`

Symbols:

- `parsePercentInput` (function) - Parse a percent\-like string safely.
