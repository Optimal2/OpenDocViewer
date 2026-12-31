# OpenDocViewer / src/utils

File count: 83. Line count: 27740. JSDoc symbol count: 1176.

## src/utils/canvasBitmapSize.js

Resize the bitmap of a canvas only when the requested size differs from its current size.

Exports: `applyCanvasBitmapSize`

Symbols:

- `applyCanvasBitmapSize` (function) - Resize the bitmap of a canvas only when the requested size differs from its current size.

## src/utils/compareCurtain.js

File: src/utils/compareCurtain.js Curtain view of the compare mode: the two calibrated pages in one coordinate space, page A \(left/primary\) below and page B \(right/compare\) above,...

Exports: `COMPARE_CURTAIN_POSITION`, `COMPARE_CURTAIN_MODES`, `INITIAL_COMPARE_CURTAIN_STATE`, `clampCurtainPosition`, `selectCurtainPosition`, `buildCurtainClipPath`, `buildCurtainHandleStyle`, `curtainPositionFromPointer`, `resolveCurtainKeyAction`, `compareCurtainReducer`

Symbols:

- `module:compareCurtain` (module) - File: src/utils/compareCurtain.js Curtain view of the compare mode: the two calibrated pages in one coordinate space, page A \(left/primary\) below and page B \(right/compare\) above,...
- `module:compareCurtain~CurtainMode` (typedef) - No description.
- `module:compareCurtain~CompareCurtainState` (typedef) - No description.
- `module:compareCurtain.COMPARE_CURTAIN_POSITION` (constant) - Border position range and keyboard steps \(percent of the stage\).
- `module:compareCurtain~normalizeMode` (function) - No description.
- `module:compareCurtain.clampCurtainPosition` (function) - Clamp a border position to \[0, 100\] with two decimals; non\-numbers fall back to 50.
- `module:compareCurtain.selectCurtainPosition` (function) - The border position of the current mode.
- `module:compareCurtain.buildCurtainClipPath` (function) - CSS clip of the top page \(page B\): everything on the A side of the border is cut away.
- `module:compareCurtain.buildCurtainHandleStyle` (function) - Position of the grab bar on the border.
- `module:compareCurtain.curtainPositionFromPointer` (function) - Border position under a pointer: the share of the stage along the moving axis \(y for the horizontal border, x for the vertical one\).
- `module:compareCurtain.resolveCurtainKeyAction` (function) - Map a key press on the border to a reducer action: Left/Up −1 %, Right/Down \+1 %, Shift ×10.
- `module:compareCurtain~withPosition` (function) - No description.

## src/utils/compareOverlay.js

File: src/utils/compareOverlay.js Overlay view of the compare mode: the two compared pages stacked in one coordinate space, the top page drawn semi\-transparent.

Exports: `COMPARE_OVERLAY_OPACITY`, `COMPARE_SIDE_PANEL_WIDTH`, `COMPARE_LAYER_ROTATION_RANGE`, `INITIAL_COMPARE_OVERLAY_STATE`, `clampOverlayOpacity`, `hasCompareCalibration`, `compareOverlayReducer`, `resolveOverlayOpacityKeyAction`, `resolveOverlayNudgeKeyAction`

Local imports: `src/utils/compareTransform.js`

Symbols:

- `module:compareOverlay` (module) - File: src/utils/compareOverlay.js Overlay view of the compare mode: the two compared pages stacked in one coordinate space, the top page drawn semi\-transparent.
- `module:compareOverlay~CompareOverlayState` (typedef) - No description.
- `module:compareOverlay.COMPARE_OVERLAY_OPACITY` (constant) - Opacity range and steps of the overlay slider \(percent\).
- `module:compareOverlay.COMPARE_SIDE_PANEL_WIDTH` (constant) - Width of the overlay view's side panel, with the same rules as the thumbnail pane \(utils/thumbnailPaneWidth.js PaneWidthLimits\): narrower than min it stays at min until the drag p...
- `module:compareOverlay.COMPARE_LAYER_ROTATION_RANGE` (constant) - The rotation a layer's Basic tab shows \(components/DocumentViewer/CompareLayerPanel.jsx\), in degrees: signed, so that an untouched page is 0 and a small tilt either way a small nu...
- `module:compareOverlay.clampOverlayOpacity` (function) - Clamp an opacity to whole percents in \[0, 100\]; non\-numbers fall back to the default.
- `module:compareOverlay.hasCompareCalibration` (function) - True when a calibration exists in the viewer context: the overlay view has been opened since compare mode started.
- `module:compareOverlay.compareOverlayReducer` (function) - Reducer for the overlay settings.
- `module:compareOverlay.resolveOverlayOpacityKeyAction` (function) - Map a key press on the opacity slider to a reducer action: Left/Down −1 %, Right/Up \+1 %, Shift ×10, Home 0 %, End 100 %.
- `module:compareOverlay.resolveOverlayNudgeKeyAction` (function) - The arrow keys move the selected layer only \(1 px, Shift 10 px\), as on the move control.

## src/utils/compareTransform.js

File: src/utils/compareTransform.js Free per\-page transform for the compare view: stepless scale, free pan and 0.1 degree rotation, one transform per compared page \( primary \= lef...

Exports: `COMPARE_TRANSFORM_LIMITS`, `IDENTITY_COMPARE_TRANSFORM`, `INITIAL_COMPARE_TRANSFORM_STATE`, `normalizeTransformRotation`, `normalizeCompareTransform`, `selectPaneScale`, `selectPaneRotation`, `selectViewTransform`, `selectPageEditTransform`, `isIdentityCompareTransform`, `selectCompareTransform`, `splitTransformRotation`, `buildCompareTransformCss`, `compareTransformReducer`, `toSignedRotation`, `parseLocaleNumber`, `formatTransformNumber`, `resolveTransformKeyAction`

Symbols:

- `module:compareTransform` (module) - File: src/utils/compareTransform.js Free per\-page transform for the compare view: stepless scale, free pan and 0.1 degree rotation, one transform per compared page \( primary \= lef...
- `module:compareTransform~CompareTransform` (typedef) - Per\-page transform.
- `module:compareTransform~CompareTransformView` (typedef) - Which part of a page's transform a view shows and changes: 'standard' : the ordinary viewer.
- `module:compareTransform~CompareTransformTarget` (typedef) - No description.
- `module:compareTransform~CompareTransformState` (typedef) - No description.
- `module:compareTransform.COMPARE_TRANSFORM_LIMITS` (constant) - Supported range.
- `module:compareTransform~roundTo` (function) - No description.
- `module:compareTransform~finiteOr` (function) - No description.
- `module:compareTransform~normalizeScale` (function) - No description.
- `module:compareTransform~normalizeOffset` (function) - No description.
- `module:compareTransform.normalizeTransformRotation` (function) - Normalize an angle to \[0, 360\) with 0.1 degree resolution.
- `module:compareTransform.normalizeCompareTransform` (function) - No description.

## src/utils/documentLoadingConfig.js

OpenDocViewer — runtime helpers for fetch/render/memory policies.

Exports: `MAX_RELOAD_CACHE_TTL_MS`, `resolveRecommendedWorkerCount`, `DOCUMENT_LOADING_DEFAULTS`, `normalizeProtection`, `cloneDocumentLoadingConfig`, `countPdfPages`, `resolvePdfWorkerPlanForPageCount`, `resolvePdfRenderConfigForPageCount`, `applyDocumentLoadingMode`, `applyMemoryPressureStage`, `getPerformanceWindowPageCount`, `getDocumentLoadingConfig`, `isRasterImageExtension`, `shouldUseFullImagesForThumbnails`, `shouldKeepAllFullImageAssets`, `formatBytes`, `formatCount`, `shouldRecommendStopping`

Local imports: `src/utils/runtimeConfig.js`, `src/utils/memoryProfile.js`, `src/utils/pdfResolution.js`

Symbols:

- `SourceStoreMode` (typedef) - No description.
- `SourceStoreProtection` (typedef) - No description.
- `ThumbnailLoadingStrategy` (typedef) - No description.
- `ThumbnailSourceStrategy` (typedef) - No description.
- `RuntimeMemoryTier` (typedef) - No description.
- `DocumentLoadingMode` (typedef) - No description.
- `DocumentLoadingFetchStrategy` (typedef) - No description.
- `DocumentLoadingRenderStrategy` (typedef) - No description.
- `DocumentLoadingRenderBackend` (typedef) - No description.
- `PdfToImageMode` (typedef) - No description.
- `DocumentLoadingMemoryPressureStage` (typedef) - No description.
- `DocumentLoadingAdaptiveMemoryConfig` (typedef) - No description.

## src/utils/documentMetadata.js

Helpers for resolving document\-level metadata from the normalized portable bundle.

Exports: `getBundleDocumentById`, `documentHasMetadata`, `bundleDocumentHasMetadata`, `buildDocumentMetadataView`, `getPageCountsByDocumentId`, `buildDocumentMetadataMatrixView`

Symbols:

- `isObject` (function) - No description.
- `toOptionalText` (function) - No description.
- `normalizeStringArray` (function) - No description.
- `getBundleDocumentById` (function) - No description.
- `documentHasMetadata` (function) - No description.
- `bundleDocumentHasMetadata` (function) - No description.
- `buildFieldPresentationHints` (function) - No description.
- `buildFieldPresentationHints~pushEntry` (function) - No description.
- `resolveMetadataLabel` (function) - Resolve the label shown for one metadata row.
- `resolveMetadataValue` (function) - No description.
- `buildAliasDetailRow` (function) - No description.
- `buildAliasLabelsByFieldId` (function) - No description.

## src/utils/i18nVersion.js

Cache\-busting version token for the locale files \( locales/&lt;lng&gt;/common.json?v\=&lt;token&gt; \).

Exports: `normalizeVersionToken`, `getBuildLocaleToken`, `resolveI18nVersion`

Symbols:

- `module:utils/i18nVersion` (module) - Cache\-busting version token for the locale files \( locales/&lt;lng&gt;/common.json?v\=&lt;token&gt; \).
- `module:utils/i18nVersion.normalizeVersionToken` (function) - Normalize optional version tokens; &quot;auto&quot; and blank values mean &quot;not set&quot;.
- `module:utils/i18nVersion.getBuildLocaleToken` (function) - Join the build id and the locale content hash into one token.
- `module:utils/i18nVersion.resolveI18nVersion` (function) - No description.

## src/utils/idUtils.js

OpenDocViewer — small opaque identifier helpers.

Exports: `createOpaqueIdFragment`, `createOpaqueId`

Symbols:

- `fallbackCounter` (member) - OpenDocViewer — small opaque identifier helpers.
- `bytesToHex` (function) - No description.
- `createOpaqueIdFragment` (function) - Create an opaque identifier fragment suitable for synthetic keys and document ids.
- `createOpaqueId` (function) - Create a prefixed opaque identifier.

## src/utils/imageAdjustments.js

File: src/utils/imageAdjustments.js Per\-pane pixel adjustments \(brightness, contrast, grayscale, invert\) and the quarter turn the canvas draws.

Exports: `NEUTRAL_IMAGE_FILTER`, `normalizeGrayscale`, `normalizeInvert`, `hasImageAdjustment`, `pickStoredImageAdjustments`, `needsCanvas`, `buildImageFilter`

Symbols:

- `module:imageAdjustments` (module) - File: src/utils/imageAdjustments.js Per\-pane pixel adjustments \(brightness, contrast, grayscale, invert\) and the quarter turn the canvas draws.
- `module:imageAdjustments.NEUTRAL_IMAGE_FILTER` (constant) - The canvas filter for neutral values \(brightness and contrast at 100 %, nothing else\).
- `module:imageAdjustments~finiteOr` (function) - No description.
- `module:imageAdjustments.normalizeGrayscale` (function) - Grayscale amount in percent, clamped to 0..100.
- `module:imageAdjustments.normalizeInvert` (function) - Invert as a real boolean.
- `module:imageAdjustments.hasImageAdjustment` (function) - Whether any colour adjustment \(brightness, contrast, grayscale, invert\) is off its neutral value.
- `module:imageAdjustments.pickStoredImageAdjustments` (function) - The stored image adjustment of one page, normalized: brightness, contrast, grayscale and invert.
- `module:imageAdjustments.needsCanvas` (function) - Whether the page must be drawn on the canvas instead of the plain &lt;img&gt; .
- `module:imageAdjustments.buildImageFilter` (function) - The canvas 2d filter for the adjustments, composed as brightness, contrast, grayscale, invert.

## src/utils/imageOrientation.js

The EXIF orientation of a JPEG file, read from the file's own bytes.

Exports: `ORIENTATION_PROBE_BYTES`, `readJpegOrientation`, `readImageOrientation`

Symbols:

- `ORIENTATION_PROBE_BYTES` (constant) - How much of the file is read.
- `orientationFromTiff` (function) - The orientation tag of the first image directory of a TIFF block, or 0 when it has none.
- `readJpegOrientation` (function) - The EXIF orientation of a JPEG, from the start of its bytes.
- `readImageOrientation` (function) - The EXIF orientation of an image file.

## src/utils/jxlDecode.js

Decode frame 1 in our Rust/WASM codec.

Exports: `MAX_JXL_PIXELS`, `decodeJxl`

Local imports: `src/utils/modernImageSignatures.js`

Symbols:

- `MAX_JXL_PIXELS` (constant) - Decode\-time input bound: 100 megapixels, checked before any rendered frame is allocated.
- `decodeJxl` (function) - Decode frame 1 in our Rust/WASM codec.

## src/utils/keyTipLayout.js

Where the key tips go \(components/KeyTips.jsx\): one label under each toolbar button, centred on the button, packed into rows so that the labels of neighbouring buttons do not cover each other.

Exports: `KEY_TIP_GAP`, `KEY_TIP_MAX_ROWS`, `packKeyTips`

Symbols:

- `KEY_TIP_GAP` (constant) - Gap between two labels in a row and between the rows \(CSS px\).
- `KEY_TIP_MAX_ROWS` (constant) - Rows the labels may spread over before they are allowed to overlap.
- `KeyTipInput` (typedef) - No description.
- `KeyTipPlacement` (typedef) - No description.
- `packKeyTips` (function) - No description.
- `packKeyTips~rowEnds` (constant) - Right edge of the last label in each row.

## src/utils/localizedValue.js

Localized string resolver for admin\-supplied config values.

Exports: `resolveLocalizedValue`, `resolveOptionLabel`

Symbols:

- `LocalizedString` (typedef) - Localized string resolver for admin\-supplied config values.
- `I18nOptionsLike` (typedef) - A subset of the i18next options object we care about.
- `I18nLike` (typedef) - Minimal shape of an i18n instance used by this module.
- `OptionLike` (typedef) - Option\-like shape used by the print reason selector.
- `resolveLocalizedValue` (function) - Return the best string for the active language.
- `resolveOptionLabel` (function) - Resolve a label for a reason option.

## src/utils/manualContentsTree.js

Runtime contents tree for the manual overlay.

Exports: `slugifyManualHeading`, `buildManualContentsTree`, `findManualSectionId`, `countManualMatchesPerSection`

Symbols:

- `ManualContentsEntry` (typedef) - No description.
- `ManualContentsGroup` (typedef) - No description.
- `FALLBACK_SLUG` (constant) - Slug used when a heading text has no ASCII letters or digits left.
- `POSITION_FOLLOWING` (constant) - Node.compareDocumentPosition flags \(numeric so this also runs without a global Node\).
- `collapseWhitespace` (function) - No description.
- `slugifyManualHeading` (function) - Derive a heading id from its text.
- `buildManualContentsTree` (function) - Build the contents tree from the rendered manual and give every listed heading a unique id.
- `headingStartsAtOrBefore` (function) - No description.
- `findManualSectionId` (function) - Id of the section that contains the node: the last listed heading at or before it in document order, or '' when the node comes before the first heading.
- `countManualMatchesPerSection` (function) - Count search hits per section in a single merge pass.

## src/utils/manualEnabled.js

The single switch that turns the user manual off for an installation.

Exports: `isManualEnabled`, `isManualEnabled`

Symbols:

- `isManualEnabled` (function) - No description.

## src/utils/manualSources.js

Resolves which manual HTML file the help dialog shows.

Exports: `DEFAULT_SITE_MANUAL_TEMPLATE`, `DEFAULT_FALLBACK_MANUAL_TEMPLATE`, `interpolateManualTemplate`, `resolveManualSourceMode`, `buildManualLanguageCandidates`, `buildManualCandidates`, `isApplicationShellHtml`, `resolveManualSource`

Symbols:

- `DEFAULT_SITE_MANUAL_TEMPLATE` (constant) - Resolves which manual HTML file the help dialog shows.
- `toText` (function) - No description.
- `interpolateManualTemplate` (function) - No description.
- `invalidSourceDescription` (function) - Formats an invalid value for diagnostics without invoking a host object's string coercion.
- `resolveManualSourceMode` (function) - Resolve help.manual.source.
- `buildManualLanguageCandidates` (function) - Language preference shared by fetched and generated manuals.
- `buildManualCandidates` (function) - Candidate manual URLs in priority order: UI language before fallback language.
- `isApplicationShellHtml` (function) - True when the HTML is OpenDocViewer's own application shell rather than a manual.
- `ManualCandidateResponse` (typedef) - No description.
- `resolveManualSource` (function) - Fetch candidates in order and return the first one the server delivers as a manual.

## src/utils/memoryProfile.js

OpenDocViewer — Runtime memory profile helpers.

Exports: `getRuntimeMemoryProfile`

Symbols:

- `RuntimeMemoryTier` (typedef) - No description.
- `RuntimeMemoryProfile` (typedef) - No description.
- `readDeviceMemoryGb` (function) - No description.
- `readJsHeapLimitMiB` (function) - No description.
- `resolveTier` (function) - No description.
- `getRuntimeMemoryProfile` (function) - No description.

## src/utils/modernImageSignatures.js

Identify modern raster formats by bytes, independently of names and MIME hints.

Exports: `hasJxlSignature`, `hasAvifSignature`

Symbols:

- `hasJxlSignature` (function) - Identify modern raster formats by bytes, independently of names and MIME hints.
- `hasAvifSignature` (function) - Accept AVIF major or compatible brands only within the first ISO BMFF ftyp box.

## src/utils/navigationUtils.js

OpenDocViewer — Navigation Utilities Centralized helpers for page navigation in the document viewer.

Exports: `handlePrevPage`, `handleNextPage`, `handleFirstPage`, `handleLastPage`

Local imports: `src/logging/systemLogger.js`

Symbols:

- `toPositiveInt` (function) - Coerce a value to a positive integer \(minimum 1\).
- `isValidTotalPages` (function) - Check whether totalPages looks valid \(&gt;\= 1\).
- `clampPage` (function) - Clamp a page number into \[1, totalPages\].
- `handlePrevPage` (constant) - Navigate to the previous page \(no\-op if already at page 1\).
- `handleNextPage` (constant) - Navigate to the next page \(no\-op if already at the last page\).
- `handleFirstPage` (constant) - Navigate to the first page \(always sets page to 1\).
- `handleLastPage` (constant) - Navigate to the last page \(no\-op if totalPages invalid\).

## src/utils/neutralSnap.js

The pull of a slider's neutral value: a value dragged to within a few pixels of the neutral one becomes the neutral one, so that "unchanged" is found again without letting go of the slider.

Exports: `NEUTRAL_SNAP_PX`, `SLIDER_THUMB_PX`, `hasInnerNeutral`, `neutralFraction`, `snapToNeutral`

Symbols:

- `NEUTRAL_SNAP_PX` (constant) - How near the neutral value, in pixels of the thumb's travel, a dragged value is pulled to it.
- `SLIDER_THUMB_PX` (constant) - The width of a native slider's thumb in Chromium.
- `hasInnerNeutral` (function) - True when the neutral value lies inside the range and not at one of its ends.
- `neutralFraction` (function) - Where the neutral value lies along the thumb's travel, 0 to 1.
- `snapToNeutral` (function) - The value a drag ends on: the neutral one when the dragged value lies within the pull, the dragged value otherwise.

## src/utils/objectUrlRegistry.js

Centralized helpers for object/blob URL lifecycle management.

Exports: `createTrackedObjectUrl`, `revokeTrackedObjectUrl`, `getTrackedObjectUrlSourceFormat`, `revokeTrackedObjectUrls`, `isTrackedObjectUrl`, `getTrackedObjectUrlCount`, `revokeAllTrackedObjectUrls`

Symbols:

- `TRACKED_URL_SOURCE_FORMATS` (constant) - Original formats that must remain lossless when their displayed asset is printed.
- `createTrackedObjectUrl` (function) - No description.
- `revokeTrackedObjectUrl` (function) - No description.
- `getTrackedObjectUrlSourceFormat` (function) - Return the original JXL/AVIF MIME type for a tracked URL, or an empty string for other assets.
- `revokeTrackedObjectUrls` (function) - No description.
- `isTrackedObjectUrl` (function) - Check whether a blob/object URL is still tracked as live by the viewer.
- `getTrackedObjectUrlCount` (function) - No description.
- `revokeAllTrackedObjectUrls` (function) - Revoke every tracked object URL.

## src/utils/ocrBoostStatus.js

What the toolbar says about the OCR boost \(components/DocumentToolbar/OcrSearchBar.jsx\): one key per situation with its English fallback text \(public/locales/&lt;lng&gt;/common.json, \`ocr.boost\`\), the number of engines to name

Exports: `OCR_BOOST_FALLBACK`, `describeOcrBoost`

Symbols:

- `OCR_BOOST_FALLBACK` (constant) - Keys of ocr.boost and their English fallbacks.
- `OcrBoostDescription` (typedef) - No description.
- `describeOcrBoost` (function) - No description.

## src/utils/ocrLanguageCodes.js

Tesseract language codes \(\`ocr.languages\`\) and the ISO 639\-1 language each one reads: what the read\-aloud menu offers and the language guess chooses among.

Exports: `OCR_TO_SPEECH_LANGUAGE`, `speechLanguagesForOcr`

Symbols:

- `speechLanguagesForOcr` (function) - The ISO 639\-1 languages of a list of Tesseract codes, each once, in order; codes without a known language are left out.

## src/utils/ocrLoader.js

The only door into the OCR module.

Exports: `loadOcrModule`, `isOcrModuleRequested`, `isPdfTextModuleRequested`, `resetOcrModuleForTests`

Local imports: `src/utils/runtimeConfig.js`, `src/ocr/index.js`, `src/ocr/pdfText.js`

Symbols:

- `modulePromise` (member) - The full module \(OCR on\).
- `textModulePromise` (member) - The text\-only entry \(only a PDF page's own text\).
- `loadOcrModule` (function) - No description.
- `isOcrModuleRequested` (function) - True once the full module's import has been requested in this session.
- `isPdfTextModuleRequested` (function) - True once the text\-only entry's import has been requested in this session.
- `resetOcrModuleForTests` (function) - Test hook: forget the cached imports so the next call imports again.

## src/utils/ocrPageKey.js

Key of one document page in the OCR result map \(\`ocrPages\` on the viewer context\).

Exports: `makeOcrPageKey`, `ocrPageKeyOf`

Symbols:

- `SEPARATOR` (constant) - Key of one document page in the OCR result map \( ocrPages on the viewer context\).
- `makeOcrPageKey` (function) - No description.
- `ocrPageKeyOf` (function) - No description.

## src/utils/ocrProgress.js

How long the pages still waiting for OCR will take, for the toolbar's OCR button \(components/DocumentToolbar/OcrSearchBar.jsx\): an estimate from the pace of the pages that were finished lately, and the text that says it

Exports: `OCR_PROGRESS_WINDOW_MS`, `OCR_PROGRESS_MIN_PAGES`, `OCR_PROGRESS_FALLBACK`, `createOcrProgressEstimator`, `describeOcrTimeLeft`, `describeOcrTimeLeftShort`

Symbols:

- `OCR_PROGRESS_WINDOW_MS` (constant) - Finished pages older than this say nothing about the pace now.
- `OCR_PROGRESS_MIN_PAGES` (constant) - Pages that must have been finished since the starting point before a pace is trusted.
- `MIN_SAMPLES` (constant) - Measurements kept however old they are, so a slow client still gets a pace.
- `OCR_PROGRESS_FALLBACK` (constant) - Keys of ocr.progress and their English fallbacks.
- `SHORT_SECONDS_STEP` (constant) - Under a minute the short form counts seconds in steps of this many.
- `createOcrProgressEstimator` (function) - No description.
- `record` (function) - Tell the estimator how many pages are finished now.
- `remainingMs` (function) - No description.
- `expiresInMs` (function) - No description.
- `describeOcrTimeLeft` (function) - The words for an estimate: which ocr.progress key, and its figures.
- `describeOcrTimeLeftShort` (function) - The short words for an estimate, for the details the button unfolds: which ocr.progress key, and its figures.

## src/utils/ocrSearch.js

Search in recognised text: the toolbar's OCR search \(components/DocumentToolbar/OcrSearchBar.jsx\) and the text layer's match marks \(components/OcrTextLayer.jsx\) both go through these functions, on the same outcomes, so t

Exports: `normalizeOcrSearchTerm`, `ocrSearchIndexOf`, `findOcrMatches`, `findOcrMatchesInOutcome`, `searchOcrPages`

Local imports: `src/utils/ocrTextLayout.js`

Symbols:

- `OcrSearchIndex` (typedef) - No description.
- `OcrSearchMatch` (typedef) - No description.
- `indexes` (constant) - Index per outcome; outcomes are immutable objects from the result cache.
- `normalizeOcrSearchTerm` (function) - The form a term is matched in: whitespace collapsed to single spaces, trimmed, lower\-cased.
- `ocrSearchIndexOf` (function) - Build \(or reuse\) the search index of a done outcome.
- `findOcrMatches` (function) - All matches of a term in an index, in reading order, without overlaps.
- `findOcrMatchesInOutcome` (function) - Matches of a term in one outcome \(the index is built on first use\).
- `OcrDocumentMatch` (typedef) - No description.
- `searchOcrPages` (function) - Matches of a term across the recognised pages of a document, in page order, each page's matches in reading order.

## src/utils/ocrSearchPlacement.js

Where the toolbar's OCR search field goes and how wide it is \(components/DocumentToolbar/OcrSearchBar.jsx\): inline in the toolbar, grown out of the button to the right into the room the toolbar's spacer leaves, or, when

Exports: `OCR_SEARCH_PANEL_WIDTH`, `OCR_SEARCH_PANEL_MIN_INLINE_WIDTH`, `OCR_SEARCH_INPUT_MIN_WIDTH`, `OCR_SEARCH_INPUT_PREFERRED_WIDTH`, `OCR_SEARCH_PANEL_HANG_INSET`, `OCR_SEARCH_PANEL_MARGIN`, `OCR_SEARCH_PANEL_HANG_GAP`, `resolveOcrSearchPlacement`, `measureOcrSearchInputMinWidth`, `measureOcrSearchContentWidth`, `measureOcrSearchPlacement`, `OCR_DETAILS_UNFOLDED_MARGIN_EM`, `resolveOcrDetailsRoom`, `resolveOcrDetailsWidth`, `measureOcrDetailsWidth`

Symbols:

- `OCR_SEARCH_PANEL_WIDTH` (constant) - Full width of the field \(CSS px\).
- `OCR_SEARCH_PANEL_MIN_INLINE_WIDTH` (constant) - Below this inline width the field hangs under the toolbar instead.
- `OCR_SEARCH_INPUT_MIN_WIDTH` (constant) - The input's least width \(CSS px\), as .toolbar\-ocr\-search\-input has it.
- `OCR_SEARCH_INPUT_PREFERRED_WIDTH` (constant) - The input's width the field asks for \(CSS px, laid out\) when it has been measured: room for a few words of a term.
- `OCR_SEARCH_PANEL_HANG_INSET` (constant) - Padding and border a hanging field adds around its contents \(CSS px, both sides\).
- `OCR_SEARCH_PANEL_MARGIN` (constant) - Air kept between the field and the rest of the toolbar; half of it to the viewport edge when hanging.
- `OCR_SEARCH_PANEL_HANG_GAP` (constant) - Air between the toolbar's lower edge and a hanging field.
- `OcrSearchPlacement` (typedef) - No description.
- `resolveOcrSearchPlacement` (function) - No description.
- `measureOcrSearchInputMinWidth` (function) - The input's least width as laid out \(CSS px\): its min\-width , plus its padding and border when they lie outside it \(the input is content\-box: 48 px of content and 14 px around it\).
- `measureOcrSearchContentWidth` (function) - CSS px the field's contents need with the input at its minimum: every child but the input at its width \(the status is not shrunk, so its width is its text's\), the gaps between the...
- `measureOcrSearchPlacement` (function) - Gather the measures for resolveOcrSearchPlacement from the DOM around the search's root.

## src/utils/ocrStatus.js

The per\-page OCR status the toolbar's search button shows \(components/DocumentToolbar/OcrSearchBar.jsx\): one key per outcome state, its English fallback text \(public/locales/&lt;lng&gt;/common.json, \`ocr.status\`\) and the LED s

Exports: `OCR_STATUS_FALLBACK`, `OCR_STATUS_LED`, `ocrStatusKeyOf`, `hasSearchableOcrText`

Symbols:

- `OCR_STATUS_FALLBACK` (constant) - Status keys and their English fallbacks.
- `OCR_STATUS_LED` (constant) - LED state \(components/common/StatusLed.jsx\) per status key; '' \(no outcome yet\) is off.
- `ocrStatusKeyOf` (function) - Status key of a page's OCR outcome.
- `hasSearchableOcrText` (function) - Whether a page's recognised text can be searched: the outcome is final and holds words.

## src/utils/ocrTextLayout.js

Geometry of the OCR text layer \(components/OcrTextLayer.jsx\): the recognised words grouped into lines, where each line and word goes inside the page frame, and how the invisible text is fitted to the recognised boxes.

Exports: `OCR_LAYER_FONT_FAMILY`, `OCR_WORD_JOINER`, `countCharacters`, `measureWordWidth`, `ocrReadingOrder`, `layoutOcrLines`, `OCR_LAYOUT_SCALE_MAX`, `measureMinimumFontSize`, `ocrLayoutScale`, `isOcrLayerSelection`, `ocrSelectionText`

Symbols:

- `OCR_LAYER_FONT_FAMILY` (constant) - Font used for the invisible words; width is fitted per word so the family only affects fallback estimates.
- `FALLBACK_ADVANCE` (constant) - Average advance per character relative to the font size, used when text cannot be measured.
- `OCR_WORD_JOINER` (constant) - The character that joins the words of a line without offering a wrap opportunity.
- `MIN_LETTER_SPACING_EM` (constant) - Tightest letter\-spacing, relative to the font size.
- `countCharacters` (function) - The number of typographic characters in text : letter\-spacing is added after each grapheme cluster, not after each code point \(a letter and its combining accent are one\).
- `measureWordWidth` (function) - Width of text at fontSize px, measured with a canvas context when one exists \(jsdom and print have none, then an estimate keeps the layout consistent\).
- `OcrWordPlacement` (typedef) - No description.
- `OcrLinePlacement` (typedef) - No description.
- `OcrLayout` (typedef) - No description.
- `ocrReadingOrder` (function) - The words of an outcome in reading order, grouped into lines by the rule the text layer lays them out with: a word whose box starts below the vertical middle of the previous word'...
- `layoutOcrLines` (function) - Place the words of an outcome inside an unrotated frame of frameWidth × frameHeight CSS px, grouped into lines.
- `OCR_LAYOUT_SCALE_MAX` (constant) - The largest factor the layer is laid out enlarged by \(ocrLayoutScale\).

## src/utils/olderConfigNameWarnings.js

Console warnings for the older configuration names that still take precedence over the documented key.

Exports: `findOlderConfigNamesInUse`, `formatOlderConfigNameWarning`, `warnAboutOlderConfigNames`, `resetOlderConfigNameWarnings`

Symbols:

- `OlderConfigName` (typedef) - No description.
- `OLDER_NAMES` (constant) - Each entry answers whether its older name is set to a value that the reader accepts, which is exactly when the older name decides the result.
- `findOlderConfigNamesInUse` (function) - The older names that are in use in a runtime configuration.
- `formatOlderConfigNameWarning` (function) - No description.
- `reported` (constant) - Older names already reported during this page load.
- `warnAboutOlderConfigNames` (function) - Warn in the browser console about each older name in use, once per page load and per name.
- `resetOlderConfigNameWarnings` (function) - For tests: forget what has been reported, as a new page load would.

## src/utils/ompThemePreference.js

Shared OMP theme preference adapter \(OMP\_THEME\_PREFERENCE\).

Exports: `OMP_THEME_STORAGE_KEY`, `sharedThemeRevisionTime`, `parseSharedThemeValue`, `mirrorSharedThemePreference`, `getSharedThemePreference`, `createSharedThemeRevision`, `setSharedThemePreference`, `detectSystemTheme`, `resolveConcreteTheme`, `applyOdvThemeToDocument`, `getEffectiveOdvThemeMode`, `setOdvThemeMode`

Local imports: `src/utils/viewerPreferences.js`

Symbols:

- `SharedThemeMode` (typedef) - Shared OMP theme mode.
- `OdvThemeMode` (typedef) - ODV theme mode \(the shared modes plus the viewer\-specific Normal variant\).
- `OdvThemeName` (typedef) - Concrete ODV palette.
- `SharedThemePreference` (typedef) - Parsed shared preference value.
- `getSession` (function) - Keep denied\-storage choices scoped to the current browsing context.
- `sharedThemeRevisionTime` (function) - Read the base\-36 creation time, matching the OMP preference ordering contract.
- `isSharedThemeMode` (function) - No description.
- `parseSharedThemeValue` (function) - Parse a raw stored shared\-preference value.
- `readSharedRawFromCookie` (function) - Read the raw shared value from the cookie \(URI\-encoded JSON per the contract\).
- `readSharedRawFromStorage` (function) - Read the raw shared value from the localStorage mirror.
- `writeSharedToCookie` (function) - No description.
- `writeSharedToStorage` (function) - No description.

## src/utils/pageAssetRenderer.js

OpenDocViewer — hybrid page\-asset renderer.

Exports: `createPageAssetRenderer`, `PageAssetRenderer`

Local imports: `src/utils/documentLoadingConfig.js`, `src/utils/pageAssetWorkerPool.js`, `src/utils/pdfPageWorkerPool.js`, `src/utils/pdfjsDocumentOptions.js`, `src/utils/pdfjsWorkerScript.js`, `src/utils/pdfResolution.js`, `src/utils/pdfResolutionRuntime.js`, `src/utils/jxlDecode.js`

Symbols:

- `PageAssetRendererOptions` (typedef) - No description.
- `PageAssetDescriptor` (typedef) - No description.
- `RenderPageAssetOptions` (typedef) - No description.
- `createRenderLimiter` (function) - Run tasks in the order they arrive, at most getLimit\(\) of them at a time.
- `PageAssetRenderer#pdfReaders` (member) - Readers per source key; an evicted PDF document is closed when its last reader is done.
- `PageAssetRenderer#evictedPdfEntries` (member) - Evicted PDF entries that still have readers, or are still being closed.
- `PageAssetRenderer#runWorkerFallback` (member) - A worker pool that stops hands back all its queued renders at once.
- `PageAssetRenderer#rebuildWorkerPool` (function) - Build the worker pools from the effective config.
- `PageAssetRenderer#assertNotDisposed` (function) - No description.
- `PageAssetRenderer#getPdfDocument` (function) - Return the open PDF.js document of a source, opening it on first use.
- `PageAssetRenderer#closePdfEntry` (function) - No description.
- `PageAssetRenderer#withPdfDocument` (function) - Read from a PDF document that stays open until read has settled, also when other sources push it out of the cache in the meantime.

## src/utils/pageAssetStore.js

OpenDocViewer — Browser\-side rendered page\-asset storage.

Exports: `createPageAssetStore`, `PageAssetStore`

Local imports: `src/logging/systemLogger.js`, `src/utils/documentLoadingConfig.js`, `src/utils/reloadCacheCrypto.js`

Symbols:

- `makeStorageKey` (function) - No description.
- `hasIndexedDb` (function) - No description.
- `hasWebCrypto` (function) - No description.
- `createSessionId` (function) - No description.
- `requestToPromise` (function) - No description.
- `transactionDone` (function) - No description.
- `openAssetStoreDb` (function) - No description.
- `PageAssetStoreStats` (typedef) - No description.
- `StoredPageAssetMeta` (typedef) - No description.
- `PutPageAssetOptions` (typedef) - No description.
- `BlobLruCache` (class) - No description.
- `BlobLruCache#get` (function) - No description.

## src/utils/pageAssetWorkerPool.js

OpenDocViewer — Page\-asset worker pool.

Exports: `createPageAssetWorkerPool`, `PageAssetWorkerPool`

Local imports: `src/logging/systemLogger.js`, `../workers/imageWorker.js?worker`

Symbols:

- `PageAssetWorkerPoolOptions` (typedef) - No description.
- `PageAssetWorkerEntry` (typedef) - No description.
- `PendingWorkerTask` (typedef) - No description.
- `WorkerTaskInput` (typedef) - No description.
- `createPageAssetWorkerPool` (function) - No description.
- `isRasterExt` (function) - No description.
- `PageAssetWorkerPool#PageAssetWorkerPool` (class) - No description.
- `PageAssetWorkerPool#getWorkerCount` (function) - No description.
- `PageAssetWorkerPool#canRender` (function) - No description.
- `PageAssetWorkerPool#renderAsset` (function) - No description.
- `PageAssetWorkerPool#allocateTaskId` (function) - No description.
- `PageAssetWorkerPool#rejectQueuedWithFallback` (function) - Settle every queued task so that its caller renders the page on the main thread instead.

## src/utils/pageEditRaster.js

File: src/utils/pageEditRaster.js Draws a page with its session edits \(utils/pageEdits.js\).

Exports: `drawPageSurface`, `renderEditedPageBlob`

Local imports: `src/utils/compareTransform.js`, `src/utils/imageAdjustments.js`, `src/utils/printCore.js`, `src/utils/printSanitize.js`, `src/utils/renderSurfaceBounds.js`

Symbols:

- `module:pageEditRaster` (module) - File: src/utils/pageEditRaster.js Draws a page with its session edits \(utils/pageEdits.js\).
- `module:pageEditRaster.drawPageSurface` (function) - Size the canvas for the turned page and draw the page into it with its image filter.
- `module:pageEditRaster~loadPageImage` (function) - No description.
- `module:pageEditRaster~canvasToPngBlob` (function) - No description.
- `module:pageEditRaster~releaseCanvas` (function) - Free a canvas' backing store without waiting for garbage collection.
- `module:pageEditRaster.renderEditedPageBlob` (function) - Raster a page with its edits, as the active\-page print does for the page on screen: the quarter turn and the image filter drawn into the page surface, then the rest of the transfo...

## src/utils/pageEdits.js

File: src/utils/pageEdits.js A page's session edits as one value: its transform \(utils/compareTransform.js, whose rotation carries the 90\-degree turns\) and its image adjustment \(u...

Exports: `EMPTY_PAGE_EDITS`, `buildPageEdits`, `pageEditKey`, `pageEditsDependOnZoom`, `pageEditsSignature`, `formatPageNumberList`, `samePageEdits`, `describePageEdit`

Local imports: `src/utils/compareTransform.js`, `src/utils/imageAdjustments.js`

Symbols:

- `module:pageEdits` (module) - File: src/utils/pageEdits.js A page's session edits as one value: its transform \(utils/compareTransform.js, whose rotation carries the 90\-degree turns\) and its image adjustment \(u...
- `module:pageEdits~PageEdit` (typedef) - No description.
- `module:pageEdits~PageEdits` (typedef) - Edited pages by original page number.
- `module:pageEdits.EMPTY_PAGE_EDITS` (constant) - The page\-edit map of a session without edits.
- `module:pageEdits~toPageNumber` (function) - No description.
- `module:pageEdits.buildPageEdits` (function) - Join the two per\-page stores into one map of edited pages.
- `module:pageEdits.pageEditKey` (function) - One edit as a stable string: equal strings mean the same printed and shown page.
- `module:pageEdits~editHasOffset` (function) - Whether the edit moves the page.
- `module:pageEdits.pageEditsDependOnZoom` (function) - No description.
- `module:pageEdits.pageEditsSignature` (function) - The edits of a set of pages as one string, for cache keys and effect dependencies.
- `module:pageEdits.formatPageNumberList` (function) - Page numbers as a short sorted list for a label: a run of three or more is joined with an en dash \(&quot;5–7&quot;\), and a list of more than maxParts parts ends in &quot;\+N&quot;...
- `module:pageEdits.samePageEdits` (function) - No description.

## src/utils/pdfBenchmark.js

Opt\-in generated\-PDF benchmark tooling.

Exports: `isPdfBenchmarkEnabled`, `runPdfGenerationBenchmark`

Local imports: `src/logging/systemLogger.js`, `src/utils/documentLoadingConfig.js`, `src/utils/printPdf.js`, `src/utils/pdfWorkerDispatcher.js`, `src/utils/runtimeConfig.js`, `src/utils/supportDiagnostics.js`

Symbols:

- `normalizeInteger` (function) - No description.
- `normalizeBatchSizes` (function) - No description.
- `normalizeBatchCounts` (function) - No description.
- `normalizeIntegerList` (function) - No description.
- `normalizeStrategies` (function) - No description.
- `normalizeMergeModes` (function) - No description.
- `normalizeProfile` (function) - No description.
- `addBatchSizeCandidate` (function) - Keep a batch\-size list ordered and unique.
- `resolveBenchmarkWorkerPolicy` (function) - Resolve the PDF worker count with the same policy as generated\-PDF output.
- `describeBenchmarkBatchPlan` (function) - Describe the actual batch plan for one benchmark run.
- `createScenarioLabel` (function) - No description.
- `createScenarioKey` (function) - No description.

## src/utils/pdfjsDocumentOptions.js

Shared pdf.js document\-loading options.

Exports: `withPdfJsDocumentOptions`, `PDFJS_WASM_BASE_URL`

Symbols:

- `PDFJS_WASM_BASE_URL` (constant) - Shared pdf.js document\-loading options.
- `FETCH_RETRY_DELAYS_MS` (constant) - Waits before the second and the third attempt to fetch a pdf.js resource.
- `isTransientStatus` (function) - A status that a later attempt can change.
- `fetchBytesWithRetry` (function) - No description.
- `RetryingBinaryDataFactory` (class) - Fetches the resources pdf.js asks for \(its BinaryDataFactory option\).
- `RetryingBinaryDataFactory#fetch` (function) - No description.
- `withPdfJsDocumentOptions` (function) - No description.

## src/utils/pdfjsWorkerScript.js

Fetches the pdf.js worker script before pdf.js asks for it.

Exports: `ensurePdfWorkerScript`

Symbols:

- `PDF_WORKER_SCRIPT_RETRY_DELAYS_MS` (constant) - Waits before the second and the third attempt to fetch the pdf.js worker script.
- `pdfWorkerScriptReady` (member) - The fetch of the pdf.js worker script: running or successful, never a failed one.
- `fetchPdfWorkerScript` (function) - No description.
- `ensurePdfWorkerScript` (function) - Make sure that the pdf.js worker script can be fetched before pdf.js asks for it.

## src/utils/pdfLayout.js

Normalize a non\-negative PDF layout setting without treating numeric zero as missing.

Exports: `normalizePdfLayoutValue`

Symbols:

- `normalizePdfLayoutValue` (function) - Normalize a non\-negative PDF layout setting without treating numeric zero as missing.

## src/utils/pdfPageWorkerPool.js

OpenDocViewer \- PDF page\-image worker pool.

Exports: `createPdfPageWorkerPool`, `PdfPageWorkerPool`

Local imports: `src/logging/systemLogger.js`, `../workers/pdfPageWorker.js?worker`

Symbols:

- `PdfPageWorkerPoolOptions` (typedef) - No description.
- `PdfPageWorkerEntry` (typedef) - No description.
- `PdfPageWorkerPool#PdfPageWorkerPool` (class) - No description.

## src/utils/pdfPrebuildPlan.js

OpenDocViewer \- generated\-PDF prebuild planning.

Exports: `normalizePdfPrebuildAllPagesConfig`, `getPdfPrebuildAllPagesLanguageDependency`, `createPdfPrebuildAllPagesVariants`, `createPdfPrebuildVariantKey`

Local imports: `src/utils/localizedValue.js`, `src/utils/pdfPrintCacheKey.js`, `src/utils/printDateTime.js`, `src/integrations/integrationSettings.js`

Symbols:

- `clampInteger` (function) - No description.
- `isNonEmptyObject` (function) - No description.
- `normalizeLanguageList` (function) - No description.
- `normalizeCopyMarkerStates` (function) - No description.
- `normalizePdfOrientationMode` (function) - No description.
- `resolvePrebuildPdfOrientation` (function) - No description.
- `resolveOptionPrintText` (function) - Resolve the string that should be used on physical print output for an option.
- `buildSelectedOptionDetails` (function) - No description.
- `normalizePdfPrebuildAllPagesConfig` (function) - No description.
- `getReasonOptions` (function) - No description.
- `isReasonFieldShown` (function) - Whether the print dialog shows the reason field; mirrors usePrintRangeConfig .
- `createReasonVariants` (function) - No description.

## src/utils/pdfPrintCacheKey.js

Generated\-PDF cache key helpers.

Exports: `normalizePdfPrintCacheLanguageMode`, `getPdfPrintCacheKeyOptions`, `isPdfPrintCacheLanguageIgnored`, `normalizePdfPrintCachePageNumbers`, `getPdfPrintCacheKey`, `canReuseGeneratedPdfPrint`, `isFullSessionPageSequence`

Local imports: `src/utils/pageEdits.js`

Symbols:

- `stablePrintText` (function) - No description.
- `normalizePdfPrintCacheLanguageMode` (function) - No description.
- `getPdfPrintCacheKeyOptions` (function) - No description.
- `isPdfPrintCacheLanguageIgnored` (function) - No description.
- `normalizePdfPrintCachePageNumbers` (function) - No description.
- `getPdfPrintCacheKey` (function) - Compare the content\-affecting print settings that determine whether an existing generated PDF can be reused.
- `canReuseGeneratedPdfPrint` (function) - Active\-page PDF output is a capture of the surface on screen.
- `isFullSessionPageSequence` (function) - No description.

## src/utils/pdfResolution.js

Pure, per\-page PDF display resolution policy shared by browser and worker renderers.

Exports: `PDF_RESOLUTION_DEFAULTS`, `PDF_POINTS_PER_INCH`, `PDF_RESOLUTION_SCALE_LIMIT`, `normalizePdfResolution`, `resolvePdfRenderScale`, `resolvePdfResolutionBoost`, `applyPdfScaleOverride`, `resolvePdfViewportResolution`

Local imports: `src/utils/renderSurfaceBounds.js`

Symbols:

- `PDF_POINTS_PER_INCH` (constant) - PDF user space is 72 points per inch; a scale factor is therefore dpi / 72.
- `PDF_RESOLUTION_SCALE_LIMIT` (constant) - Upper bound for configured scale factors.
- `normalizePdfResolution` (function) - Normalize a render config, including the legacy fullPageScale alias.
- `resolvePdfRenderScale` (function) - Resolve an effective scale without reading browser globals.
- `resolvePdfResolutionBoost` (function) - Double the current effective scale for a one\-shot boost.
- `applyPdfScaleOverride` (function) - Apply an explicit per\-render scale override to a normalized policy, the same way getPdfResolutionInputs does on the main thread: the override becomes a fixed scale and raises maxS...
- `resolvePdfViewportResolution` (function) - Resolve a scale\-one, already rotated PDF.js viewport and retain inputs for cache/boost checks.

## src/utils/pdfResolutionBoost.js

What a control needs to know about the PDF resolution boost of one page: whether the page is a PDF page at all, and where its boost stands.

Exports: `makePdfResolutionPageKey`, `isPdfPage`, `readPdfResolutionBoostStatus`

Symbols:

- `PdfResolutionBoostStatus` (typedef) - available : the page can be rendered once more at a higher resolution.
- `makePdfResolutionPageKey` (function) - The key the viewer context files a page's boost under.
- `isPdfPage` (function) - No description.
- `readPdfResolutionBoostStatus` (function) - Where the boost of one page stands.

## src/utils/pdfResolutionRuntime.js

Browser measurements and diagnostic state kept outside the pure PDF resolution policy.

Exports: `registerPdfViewerWidth`, `getPdfResolutionInputs`, `recordPdfResolution`, `getPdfResolutionDiagnostics`

Local imports: `src/utils/pdfResolution.js`, `src/utils/memoryProfile.js`

Symbols:

- `registerPdfViewerWidth` (function) - Register a live content\-width measurement without triggering renders on resize.
- `getPdfResolutionInputs` (function) - Capture serializable browser inputs before sending a render request to a window\-less worker.
- `recordPdfResolution` (function) - Record successful rendering/restoration only; never collect document identifiers.
- `getPdfResolutionDiagnostics` (function) - Effective PDF display diagnostics, with null scale until a page has been rendered.

## src/utils/pdfSignatureDocuments.js

Per\-document aggregation of PDF signature reports.

Exports: `getPageSignatureDocumentKey`, `getSourceFileNameFromUrl`, `buildSignatureDocuments`, `summarizeSignatureDocuments`, `findSignatureDocumentBySourceKey`, `getSignatureFileHeading`, `getSignatureFilePages`

Local imports: `src/utils/pdfSignatureStatus.js`

Symbols:

- `module:utils/pdfSignatureDocuments` (module) - Per\-document aggregation of PDF signature reports.
- `module:utils/pdfSignatureDocuments~SignatureFileEntry` (typedef) - No description.
- `module:utils/pdfSignatureDocuments~SignatureDocumentEntry` (typedef) - No description.
- `module:utils/pdfSignatureDocuments.getPageSignatureDocumentKey` (function) - Document key of a page.
- `module:utils/pdfSignatureDocuments.getSourceFileNameFromUrl` (function) - Display file name from a source URL: the last path segment, only when it looks like a file name \(has an extension\).
- `module:utils/pdfSignatureDocuments~pickNewestSignature` (function) - No description.
- `module:utils/pdfSignatureDocuments.buildSignatureDocuments` (function) - Fold per\-file signature reports into per\-document entries.
- `module:utils/pdfSignatureDocuments.summarizeSignatureDocuments` (function) - Totals for the toolbar overview button, or null when nothing is signed \(the button is then not rendered\).
- `module:utils/pdfSignatureDocuments.findSignatureDocumentBySourceKey` (function) - No description.
- `module:utils/pdfSignatureDocuments.getSignatureFileHeading` (function) - Heading for one file of a multi\-file document: &quot;File k of m: name&quot;, or &quot;File k of m&quot; when no file name is available.
- `module:utils/pdfSignatureDocuments.getSignatureFilePages` (function) - Page range of a file inside its document, &quot;Pages 19–24&quot; or &quot;Page 3&quot;; '' when unknown.

## src/utils/pdfSignatureInspector.js

PDF signature inspection \- the single entry point for application code.

Exports: `getDocumentSignatures`, `disposePdfSignatureWorker`, `getDocumentSignatures`

Local imports: `../workers/pdfSignatureWorker.js?worker`, `src/utils/pdfSignatures.js`, `src/utils/pdfSignatureRenderCheck.js`

Symbols:

- `module:utils/pdfSignatureInspector` (module) - PDF signature inspection \- the single entry point for application code.
- `module:utils/pdfSignatureInspector~InspectionError` (class) - Rejection reason that carries the integrity code for the placeholder report.
- `module:utils/pdfSignatureInspector~workerHandle` (member) - Lazily created worker handle: \{ worker, broken, pending \} where pending maps requestId to its resolve/reject callbacks.
- `module:utils/pdfSignatureInspector.getDocumentSignatures` (function) - Inspect the signatures of one document.
- `module:utils/pdfSignatureInspector.disposePdfSignatureWorker` (function) - Terminate the signature worker \(e.g.

## src/utils/pdfSignatureRenderCheck.js

pdf.js differential confirmation for appended revisions.

Exports: `RENDER_CHECK_STARTUP_MS`, `RENDER_CHECK_PER_PAGE_MS`, `RENDER_CHECK_MAX_TOTAL_MS`, `RENDER_CHECK_PAGE_WATCHDOG_MS`, `RENDER_CHECK_MAX_PAGES`, `renderCheckLimits`, `renderCheckBudgetMs`, `renderCheckVerdict`, `createRenderComparator`, `resolveResource`

Symbols:

- `module:utils/pdfSignatureRenderCheck` (module) - pdf.js differential confirmation for appended revisions.
- `module:utils/pdfSignatureRenderCheck.RENDER_CHECK_STARTUP_MS` (constant) - Allowance for loading pdf.js and opening both revisions, in ms.
- `module:utils/pdfSignatureRenderCheck.RENDER_CHECK_PER_PAGE_MS` (constant) - Allowance per page \(both revisions\), in ms.
- `module:utils/pdfSignatureRenderCheck.RENDER_CHECK_MAX_TOTAL_MS` (constant) - Absolute cap for all comparisons of one comparator \(one file\), in ms.
- `module:utils/pdfSignatureRenderCheck.RENDER_CHECK_PAGE_WATCHDOG_MS` (constant) - Longest one page, or the document\-level sections, may take, in ms.
- `module:utils/pdfSignatureRenderCheck.RENDER_CHECK_MAX_PAGES` (constant) - Page budget: larger documents are not compared \(fail closed\).
- `module:utils/pdfSignatureRenderCheck~RenderCheckLimits` (typedef) - No description.
- `module:utils/pdfSignatureRenderCheck.renderCheckLimits` (function) - The time limits, with optional overrides \(positive numbers only\).
- `module:utils/pdfSignatureRenderCheck.renderCheckBudgetMs` (function) - Wall\-clock budget for comparing a document of pageCount pages: startup \+ pageCount x per page, never more than the total cap.
- `module:utils/pdfSignatureRenderCheck~RenderCheckError` (class) - Raised for anything that prevents a complete comparison.
- `module:utils/pdfSignatureRenderCheck~RenderCheckResult` (typedef) - No description.
- `module:utils/pdfSignatureRenderCheck.renderCheckVerdict` (function) - Map a comparison result to a signature verdict.

## src/utils/pdfSignatureRevisions.js

Appended\-revision classifier for PDF signatures.

Exports: `createRevisionLog`, `installRevisionLogHooks`, `allDicts`, `classifyAppendedRevisions`, `hasEscapedSecurityKey`, `decodeXrefStream`

Symbols:

- `module:utils/pdfSignatureRevisions` (module) - Appended\-revision classifier for PDF signatures.
- `module:utils/pdfSignatureRevisions~RevisionVerdict` (typedef) - No description.
- `module:utils/pdfSignatureRevisions~EXEMPT_CATALOG_KEYS` (constant) - Catalog entries an unsigned update may add or change without touching content.
- `module:utils/pdfSignatureRevisions~DTS_FIELD_KEYS` (constant) - Keys a new document\-timestamp field \(merged with its widget\) may carry.
- `module:utils/pdfSignatureRevisions~DTS_WIDGET_KEYS` (constant) - Keys a separate widget of a new document\-timestamp field may carry.
- `module:utils/pdfSignatureRevisions~SECURITY_KEYS` (constant) - Keys whose spelling must agree between pdf\-lib and pdf.js \(see hasEscapedSecurityKey\).
- `module:utils/pdfSignatureRevisions.createRevisionLog` (function) - Create an empty revision log.
- `module:utils/pdfSignatureRevisions~noteStream` (function) - Called by the structural\-stream decoder for a top\-level ObjStm/XRef stream.
- `module:utils/pdfSignatureRevisions.installRevisionLogHooks` (function) - Install the revision\-log hooks on a pdf\-lib PDFParser INSTANCE \(never on a prototype\).
- `module:utils/pdfSignatureRevisions.allDicts` (function) - The single enumeration point for revision rules.
- `module:utils/pdfSignatureRevisions~Verdict` (class) - No description.
- `module:utils/pdfSignatureRevisions.classifyAppendedRevisions` (function) - Classify the unsigned data appended after a signature's covered range.

## src/utils/pdfSignatures.js

PDF signature collection \- level 1 integrity inspection.

Exports: `SUPPORTED_SUBFILTERS`, `parsePdfDateString`, `notCheckedSignatureReport`, `indeterminateSignatureReport`, `installIndirectObjectHeaderProbe`, `collectPdfSignatures`

Local imports: `src/utils/pdfSignatureRevisions.js`, `src/utils/pdfSignatureRenderCheck.js`

Symbols:

- `module:utils/pdfSignatures` (module) - PDF signature collection \- level 1 integrity inspection.
- `module:utils/pdfSignatures~PdfSignatureInfo` (typedef) - One inspected PDF signature \(level\-1 integrity view\).
- `module:utils/pdfSignatures~PdfSignatureIntegrity` (typedef) - Produced integrity values.
- `module:utils/pdfSignatures~PdfSignatureIntegrityCode` (typedef) - Closed set of integrity codes \(see INTEGRITY\_CODES in utils/pdfSignatureStatus.js\).
- `module:utils/pdfSignatures~PdfSignatureReport` (typedef) - No description.
- `module:utils/pdfSignatures.SUPPORTED_SUBFILTERS` (constant) - SubFilters with level\-1 handling.
- `module:utils/pdfSignatures~WEBCRYPTO_HASHES` (constant) - Hash names WebCrypto implements.
- `module:utils/pdfSignatures~DECODABLE_STREAM_FILTERS` (constant) - Structural stream filters pdf\-lib's decodePDFRawStream can decode.
- `module:utils/pdfSignatures~ViewerLimitError` (class) - A check the viewer could not perform because of its own limits \(budget, missing algorithm, failing machinery\), with no evidence of a defect.
- `module:utils/pdfSignatures~pdfText` (function) - Decode a PDF text string object \(literal string or hex string\) to a JS string, honouring the UTF\-16BE byte\-order mark.
- `module:utils/pdfSignatures.parsePdfDateString` (function) - Parse a PDF date string \(&quot;D:YYYYMMDDHHmmSS\+02'30'&quot;, also without the D: prefix, with partial fields, or without a timezone \- a missing timezone is treated as UTC\).
- `module:utils/pdfSignatures~discoverSignatures` (function) - Walk every indirect object; collect signature dictionaries together with the field dictionary that references them \(for /T\).

## src/utils/pdfSignatureStatus.js

Signature UI status helpers for browser integrity.

Exports: `INTEGRITY_CODES`, `SIGNING_TIME_CODES`, `normalizeSignatureIntegrity`, `normalizeUncheckedSeverity`, `normalizeSigningTimeCheck`, `getSignatureSeverity`, `getReportSignatureSeverity`, `getIntegrityLabel`, `getIntegrityCodeText`, `getSigningTimeCheckLabel`, `getSigningTimeWarningSignature`, `getWorstSignatureIntegrity`, `getSignatureCount`, `reportHasSignatures`, `formatSignatureTime`

Symbols:

- `module:utils/pdfSignatureStatus` (module) - Signature UI status helpers for browser integrity.
- `module:utils/pdfSignatureStatus~SEVERITY_BY_INTEGRITY` (constant) - Severity class per integrity status.
- `module:utils/pdfSignatureStatus~INTEGRITY_ALIASES` (constant) - Legacy values accepted from older caches.
- `module:utils/pdfSignatureStatus~INTEGRITY_WORST_FIRST` (constant) - Integrity statuses ordered worst\-first.
- `module:utils/pdfSignatureStatus.INTEGRITY_CODES` (constant) - Closed set of integrityCode values produced by utils/pdfSignatures.js and utils/pdfSignatureInspector.js.
- `module:utils/pdfSignatureStatus~SEVERITY_BY_SIGNING_TIME_CHECK` (constant) - Severity per signing\-time check.
- `module:utils/pdfSignatureStatus.SIGNING_TIME_CODES` (constant) - Closed set of signingTimeCode values; texts under signatures.signingTimeCode.&lt;code&gt; .
- `module:utils/pdfSignatureStatus.normalizeSignatureIntegrity` (function) - Fail closed for missing, unexpected and inherited property names: anything outside the known set \(after resolving legacy aliases\) is unreadable .
- `module:utils/pdfSignatureStatus.normalizeUncheckedSeverity` (function) - The site switch pdfSignatures.uncheckedSeverity : exactly 'warning' shows not\-checked signatures as warnings; anything else keeps them 'ok'.
- `module:utils/pdfSignatureStatus.normalizeSigningTimeCheck` (function) - Missing values mean the check was not performed; an unknown string fails closed to outside\-validity \(a warning\).
- `module:utils/pdfSignatureStatus.getSignatureSeverity` (function) - Severity of one signature: the worse of its integrity and its signing\-time check.
- `module:utils/pdfSignatureStatus.getReportSignatureSeverity` (function) - Worst severity across all signatures.

## src/utils/pdfTextEncoding.js

OpenDocViewer — Text in generated PDFs.

Exports: `fitsBuiltInPdfFont`, `measurePdfText`, `drawPdfText`, `drawPdfHeaderMarker`, `drawUnavailablePdfPage`

Symbols:

- `WINDOWS_1252_EXTRA` (constant) - Characters of Windows\-1252 in 0x80\-0x9F.
- `TEXT_IMAGE_SCALE` (constant) - Pixels per point: about 290 dpi.
- `PdfTextState` (typedef) - No description.
- `getState` (function) - No description.
- `isBuiltInCharacter` (function) - No description.
- `fitsBuiltInPdfFont` (function) - No description.
- `splitTextRuns` (function) - Split text into runs of whole words that fit the built\-in fonts, and runs that do not.
- `replaceMissingCharacters` (function) - No description.
- `createCanvas` (function) - No description.
- `getMeasuringContext` (function) - No description.
- `canvasFont` (function) - No description.
- `measureBuiltInText` (function) - No description.

## src/utils/pdfWorkerDispatcher.js

OpenDocViewer \- generated PDF worker dispatcher.

Exports: `resolveAutoPdfWorkerBatchSize`, `planPdfWorkerBatches`, `createPdfWithWorkerDispatcher`

Local imports: `../workers/pdfWorker.js?worker`

Symbols:

- `PdfWorkerBatch` (typedef) - No description.
- `PdfWorkerPlan` (typedef) - No description.
- `clampInteger` (function) - No description.
- `resolveAutoPdfWorkerBatchSize` (function) - Pick a conservative future batch size from a pages\-per\-worker target.
- `planPdfWorkerBatches` (function) - Split pages into worker tasks.
- `throwIfAborted` (function) - No description.
- `clampNumber` (function) - No description.
- `countBatchJobUnits` (function) - No description.
- `createPdfProgressPlan` (function) - No description.
- `batchProgressUnitsFromEvent` (function) - Convert worker phases to deterministic job units: 1 unit for loading the PDF engine per batch 1 unit per loaded page image 1 unit per generated page 1 unit for finalizing each par...
- `runLimitedTasks` (function) - Run async work with a small in\-process dispatcher.
- `runPdfWorkerTask` (function) - No description.

## src/utils/performanceOverlayFlag.js

Shared runtime toggle helpers for optional diagnostics UI.

Exports: `readRuntimeBooleanFlag`, `isPerformanceOverlayEnabled`, `default`

Symbols:

- `escapeMetaName` (function) - No description.
- `readRuntimeBooleanFlag` (function) - Resolve a boolean flag from \(precedence order\): window.
- `isPerformanceOverlayEnabled` (function) - Determine whether the diagnostics/performance overlay is enabled.

## src/utils/perfOverlayCollapsedPreference.js

Browser\-local preference for the optional performance overlay.

Exports: `PERF_OVERLAY_COLLAPSED_STORAGE_KEY`, `readPerfOverlayCollapsed`, `storePerfOverlayCollapsed`

Symbols:

- `PERF_OVERLAY_COLLAPSED_STORAGE_KEY` (constant) - Browser\-local preference for the optional performance overlay.
- `readPerfOverlayCollapsed` (function) - Read the saved preference, defaulting to expanded if storage is unavailable.
- `storePerfOverlayCollapsed` (function) - Save the preference and return the collapsed state to use.

## src/utils/printCore.js

Core print coordinator for the frontend.

Exports: `handlePrint`, `handlePrintCurrentComparison`, `composePagePrintCanvas`, `isPageUnavailable`, `resolvePrintableSurface`, `composeCompareOverlayCanvas`, `composeCompareCurtainCanvas`, `handlePrintCompareOverlay`, `handlePrintCompareCurtain`, `handlePrintAll`, `handlePrintSequence`, `handlePrintRange`

Local imports: `src/utils/runtimeConfig.js`, `src/logging/systemLogger.js`, `src/utils/printDom.js`, `src/utils/printTemplate.js`, `src/utils/printSanitize.js`, `src/utils/compareTransform.js`, `src/utils/compareOverlay.js`, `src/utils/compareCurtain.js`

Symbols:

- `createPrintError` (function) - Report a print that cannot be carried out.
- `PrintOptions` (typedef) - Options for single\-page printing.
- `PageRange` (typedef) - A 1\-based inclusive page range.
- `PrintAllOptions` (typedef) - Options for printing multiple pages \(all/range/sequence\).
- `PrintCandidate` (typedef) - Internal: candidate node for &quot;largest visible&quot; heuristics.
- `PrintHeaderCfg` (typedef) - Print header config \(runtime\) consumed by the print overlay logic.
- `HiddenIframe` (typedef) - Return type for the hidden\-iframe factory.
- `HiddenPrintJob` (typedef) - One print through the hidden iframe.
- `isVisiblyMeasurable` (function) - Check whether a candidate element is both present in layout and not hidden by basic CSS visibility.
- `pickLargestVisibleElement` (function) - Best\-effort: pick the largest visible or inside a container \(or document\).
- `getPrintableDataUrl` (function) - Safely derive a printable data URL from an element that is either a or an .
- `resolveOrientation` (function) - Compute page orientation from dimensions when options.orientation \=\=\= 'auto'.

## src/utils/printDateTime.js

On\-demand PDFs are reused only while their printed date and time still match.

Exports: `getPrintedDateTimeTokens`, `getPrintedDateTimeText`

Local imports: `src/utils/printTemplate.js`

Symbols:

- `DATE_TIME_TOKEN_RE` (constant) - \{\{now\}\} , $\{date\} , \{\{time\|\|'\-'\}\} : the built\-in tokens, not a path such as \{\{metadata.date\}\} .
- `getPrintedDateTimeTokens` (function) - The built\-in date and time tokens of the header and footer.
- `getPrintedDateTimeText` (function) - The date and time text a PDF made at date prints.

## src/utils/printDom.js

OpenDocViewer — Print DOM Builder Safely construct the print iframe’s DOM using DOM APIs \(no doc.write\), wait until images reach a terminal state, then trigger window.print\(\).

Exports: `renderSingleDocument`, `renderMultiDocument`

Local imports: `src/logging/systemLogger.js`, `src/utils/printTemplate.js`, `src/utils/printSanitize.js`, `src/utils/localizedValue.js`, `src/utils/printWatermark.js`, `src/utils/printUnavailablePage.js`

Symbols:

- `PrintOverlayCfg` (typedef) - Print overlay config \(runtime\) consumed by the print overlay logic.
- `TokenContext` (typedef) - Token context used by templates.
- `tr` (function) - Tiny helper to translate with safe fallback.
- `normalizeNonNegativeNumber` (function) - Normalize an unknown configuration value to a non\-negative number.
- `normalizeApplyTo` (function) - Normalize runtime overlay application mode.
- `shouldApplyOverlay` (function) - No description.
- `normalizePageOrientation` (function) - No description.
- `normalizeTrustedExtraCss` (function) - No description.
- `enabled` (function) - No description.
- `buildPrintCss` (function) - Build the print\-only CSS string \(inlined within the print iframe\).
- `ensureHead` (function) - No description.
- `ensureBody` (function) - No description.

## src/utils/printParse.js

OpenDocViewer — Print Sequence Parser Parse a user\-entered "Custom pages" string into a sequence of page indices.

Exports: `parsePrintSequence`

Symbols:

- `ParseResult` (typedef) - Result of parsing a custom pages string.
- `tr` (function) - Tiny helper to translate with safe fallback.
- `parsePrintSequence` (function) - Parse &quot;Custom pages&quot; into a sequence.

## src/utils/printPdf.js

OpenDocViewer — Generated PDF print backend.

Exports: `createPrintPdfBlob`, `downloadPdfBlob`, `printPdfBlob`, `collectPrintablePdfSources`, `releasePrintablePdfSources`, `createPdfFromDocumentHandle`, `handlePdfOutput`, `handlePdfCurrent`, `handlePdfCurrentComparison`, `handlePdfCompareOverlay`, `handlePdfCompareCurtain`

Local imports: `src/logging/systemLogger.js`, `src/utils/printTemplate.js`, `src/utils/localizedValue.js`, `src/utils/printSanitize.js`, `src/utils/printWatermark.js`, `src/utils/documentLoadingConfig.js`, `src/utils/pdfWorkerDispatcher.js`, `src/utils/printCore.js`, `src/utils/objectUrlRegistry.js`, `src/utils/pdfLayout.js`, `src/utils/pdfTextEncoding.js`, `src/utils/printUnavailablePage.js`

Symbols:

- `escapeRegExp` (function) - Escape regular\-expression metacharacters in literal text.
- `PDF_LIBRARY_LOAD_FAILED` (constant) - code of the error when the PDF library itself could not be fetched \(usePrintPipeline.js\).
- `PdfPrintOptions` (typedef) - No description.
- `PdfPrintLanguage` (typedef) - The language of one PDF job, in the shape resolveLocalizedValue and resolveWatermarkAssetSrc read.
- `PdfTextStyleHints` (typedef) - No description.
- `PdfTemplateCssStyleRule` (typedef) - No description.
- `PdfRichSegment` (typedef) - No description.
- `PdfRichColumn` (typedef) - No description.
- `PdfRichLine` (typedef) - No description.
- `asNumber` (function) - Convert a value to a finite number for PDF layout calculations.
- `normalizeQuality` (function) - Normalize canvas/PDF image quality to the browser\-supported 0..1 range.
- `clamp01` (function) - Clamp a numeric value to the inclusive 0..1 range.

## src/utils/printSanitize.js

OpenDocViewer — Print Sanitization Helpers Small helpers for URL and HTML value safety used by printing modules.

Exports: `isSafeImageSrc`

Symbols:

- `isSafeImageSrc` (function) - Allow\-list image sources used for printing.

## src/utils/printTemplate.js

OpenDocViewer — Print Templating & Tokens Provide token context generation and safe token substitution where values are HTML\-escaped before insertion into admin\-authored print header/footer templates.

Exports: `escapeHtml`, `formatDateTokens`, `resolveCopyMarkerText`, `getByPath`, `makeBaseTokenContext`, `makePageTokenContext`, `applyTemplateTokensEscaped`

Symbols:

- `escapeHtmlSegment` (function) - Escape raw text characters for HTML text context.
- `zeroPad2` (function) - Format a non\-negative date/time component as at least two digits.
- `formatDateTokens` (function) - Format the built\-in print date tokens.
- `isPlainObject` (function) - No description.
- `normalizePositiveInteger` (function) - Normalize page/document counters to a non\-negative integer.
- `hasPrintableValue` (function) - Treat null\-like host values as absent so conditional blocks suppress their whole label/value pair.
- `resolvePriorityObjectValueText` (function) - Resolve the first printable display value from a host\-supplied metadata object.
- `valueToText` (function) - No description.
- `optionalText` (function) - No description.
- `isPresentText` (function) - Test whether optionalText returned a usable string.
- `findFirstPresentText` (function) - Return the first present text value from an iterable collection.
- `findCaseInsensitiveKey` (function) - No description.

## src/utils/printUnavailablePage.js

OpenDocViewer — Stand\-in sheet for a page that could not be loaded.

Exports: `resolvePrintedPageNumber`, `getUnavailablePageText`

Symbols:

- `resolvePrintedPageNumber` (function) - Number the user knows the page by: its place in the session.
- `getUnavailablePageText` (function) - No description.

## src/utils/printUtils.js

OpenDocViewer — Print Utilities Facade Re\-export the stable print API and parser from the internal modules.

Exports: `handlePrint`, `handlePrintAll`, `handlePrintCurrentComparison`, `handlePrintCompareOverlay`, `handlePrintCompareCurtain`, `handlePrintRange`, `handlePrintSequence`, `parsePrintSequence`, `handlePdfOutput`, `handlePdfCurrent`, `handlePdfCurrentComparison`, `handlePdfCompareOverlay`, `handlePdfCompareCurtain`, `createPrintPdfBlob`, `printPdfBlob`, `downloadPdfBlob`, `default`

Local imports: `src/utils/printCore.js`, `src/utils/printParse.js`, `src/utils/printPdf.js`

Symbols:

- `module:printUtils` (module) - OpenDocViewer — Print Utilities Facade Re\-export the stable print API and parser from the internal modules.
- `module:handlePrint` (module) - Print the current selection/range through the HTML path.
- `module:handlePrintAll` (module) - Print all pages through the HTML path.
- `module:handlePrintCurrentComparison` (module) - Print the current comparison pane through the HTML path.
- `module:handlePrintCompareOverlay` (module) - Print the overlay view of the compare mode as one composed page through the HTML path.
- `module:handlePrintCompareCurtain` (module) - Print the curtain view of the compare mode as one composed page through the HTML path.
- `module:handlePrintRange` (module) - Print a specific page range through the HTML path.
- `module:handlePrintSequence` (module) - Print a parsed custom page sequence through the HTML path.
- `module:parsePrintSequence` (module) - Parse a user\-entered &quot;Custom pages&quot; string into a page sequence.
- `module:handlePdfOutput` (module) - Generate a PDF for the current selection/range and open the print dialog.
- `module:handlePdfCurrent` (module) - Generate a PDF for the current page and open the print dialog.
- `module:handlePdfCurrentComparison` (module) - Generate a PDF for the current comparison pane and open the print dialog.

## src/utils/printWatermark.js

OpenDocViewer — Print watermark mode helpers.

Exports: `normalizeWatermarkMode`, `resolveWatermarkMode`, `resolveWatermarkAssetSrc`, `default`

Symbols:

- `currentLanguage` (function) - No description.
- `toAbsoluteUrl` (function) - No description.
- `normalizeWatermarkMode` (function) - No description.
- `resolveWatermarkMode` (function) - No description.
- `resolveWatermarkAssetSrc` (function) - Resolve the image asset for COPY/KOPIA watermark modes.

## src/utils/publicAssetUrl.js

Resolve a public asset path against the viewer base URL.

Exports: `getPublicAssetUrl`, `default`

Symbols:

- `getPublicAssetUrl` (function) - No description.

## src/utils/reloadCacheCrypto.js

Short\-lived reload\-cache key helpers.

Exports: `removeExpiredReloadCacheKeys`, `getReloadCacheAesKeyStorageState`, `getReloadCacheAesKey`, `reloadRecordTime`, `reloadKeyDeadline`

Symbols:

- `STORAGE_PREFIX` (constant) - Short\-lived reload\-cache key helpers.
- `removeExpiredKeyRecords` (function) - Remove expired and unreadable key records of every session; they are no longer used.
- `readStoredKey` (function) - Read the session's valid key and copy its record to every storage.
- `removeExpiredReloadCacheKeys` (function) - Remove expired and unreadable reload\-cache keys of every session from the browser storage.
- `getReloadCacheAesKeyStorageState` (function) - No description.
- `getReloadCacheAesKey` (function) - No description.
- `reloadRecordTime` (function) - Keep the indexed eviction timestamp within the key's original lifetime.
- `reloadKeyDeadline` (function) - Non\-persistent keys have no reload deadline.

## src/utils/reloadCacheIdentity.js

Stable identities for the opt\-in reload/document cache.

Exports: `stableHash`, `createReloadCacheSessionId`, `describeDocumentSourceKey`, `createDocumentSourceKey`, `createRenderAssetSignature`, `createPersistedPageAssetKey`

Symbols:

- `stableHash` (function) - No description.
- `part` (function) - No description.
- `createReloadCacheSessionId` (function) - No description.
- `describeDocumentSourceKey` (function) - No description.
- `createDocumentSourceKey` (function) - No description.
- `createRenderAssetSignature` (function) - No description.
- `createPersistedPageAssetKey` (function) - No description.

## src/utils/renderDecodeBenchmark.js

Opt\-in render/decode benchmark tooling for the already loaded document session.

Exports: `isRenderDecodeBenchmarkEnabled`, `runRenderDecodeBenchmark`

Local imports: `src/logging/systemLogger.js`, `src/utils/pageAssetRenderer.js`, `src/utils/pdfPageWorkerPool.js`, `src/utils/pdfResolutionRuntime.js`, `src/utils/documentLoadingConfig.js`, `src/utils/supportDiagnostics.js`

Symbols:

- `normalizeInteger` (function) - No description.
- `normalizeWorkerCounts` (function) - No description.
- `normalizePositiveNumberList` (function) - No description.
- `normalizeMultiplierList` (function) - No description.
- `normalizeMainThreadConcurrencies` (function) - No description.
- `normalizeVariants` (function) - No description.
- `normalizePdfToImageModes` (function) - No description.
- `normalizePdfWorkerBatchMode` (function) - No description.
- `normalizeSampleMode` (function) - No description.
- `getHardwareConcurrency` (function) - No description.
- `mergePositiveCounts` (function) - No description.
- `deriveCountsFromMultipliers` (function) - No description.

## src/utils/renderSurfaceBounds.js

OpenDocViewer — conservative raster surface bounds.

Exports: `MAX_RENDER_SURFACE_DIMENSION`, `MAX_RENDER_SURFACE_PIXELS`, `clampRenderSurfaceSize`

Symbols:

- `MAX_RENDER_SURFACE_DIMENSION` (constant) - OpenDocViewer — conservative raster surface bounds.
- `clampRenderSurfaceSize` (function) - Clamp a requested raster surface into a conservative browser\-safe envelope while preserving its aspect ratio.

## src/utils/runtimeConfig.js

Runtime configuration helpers.

Exports: `PDF_SIGNATURE_UNCHECKED_SEVERITIES`, `getRuntimeConfig`, `getKeyboardPrintShortcutBehavior`, `isDocumentMetadataUiEnabled`, `isFineTuneEnabled`, `isCompareOverlayEnabled`, `isCompareOverlayPrintEnabled`, `isCompareCurtainEnabled`, `isCompareCurtainPrintEnabled`, `isSignatureThumbnailPageBadgeEnabled`, `isPdfSignatureInspectionEnabled`, `getPdfSignatureInspectionStart`, `getPdfSignatureUncheckedSeverity`, `DEFAULT_OCR_LANGUAGES`, `OCR_LANGUAGE_PRESETS`, `isOcrEnabled`, `isPdfTextLayerEnabled`, `isPageTextEnabled`, `isOcrLineRemovalEnabled`, `isOcrWholeDocumentEnabled`, `isOcrBenchmarkEnabled`, `isOcrBoostBenchmarkEnabled`, `OCR_BOOST_HARD_MAX_WORKER_COUNT`, `OCR_BOOST_DEFAULTS`, `isOcrBoostEnabled`, `normalizeOcrBoostConfig`, `DEFAULT_OCR_WORKER_COUNT`, `MAX_OCR_WORKER_COUNT`, `OCR_WORKER_POLICY_DEFAULTS`, `describeOcrWorkerCount`, `normalizeOcrWorkerPolicy`, `resolveOcrWorkerPlan`, `resolveOcrWorkerCount`, `isSpeechLanguageAutoDetectEnabled`, `isOcrSearchEnabled`, `isOcrSearchCtrlFOverrideEnabled`, `isReadAloudEnabled`, `describeOcrLanguages`, `getOcrLanguages`, `OCR_ASSET_BASE_URL_REJECTIONS`, `describeOcrAssetBaseUrl`, `getOcrAssetBaseUrl`, `getToolbarLargeButtonsDefault`, `normalizePrintDefaultMode`, `normalizeCustomFitWidthFactorPercent`, `normalizeOptionalCustomFitFactorPercent`, `normalizeCustomFitSizeLimitPreference`, `getViewerDefaultZoomMode`, `getViewerCustomFitWidthFactorPercent`, `getViewerCustomFitSizeLimits`, `getPrintDefaultMode`, `getPrintSelectionWorkspaceConfig`, `getViewerEdgeScrollPageTurnConfig`, `getViewerProblemNoticeConfig`, `getThemeDefaultMode`, `getSessionUrlAllowedOrigins`, `getPrintFormatConfig`, `getOmpThemeBridgeAllowedOrigins`

Symbols:

- `KeyboardPrintShortcutBehavior` (typedef) - No description.
- `ViewerDefaultZoomMode` (typedef) - No description.
- `PrintDefaultMode` (typedef) - No description.
- `PdfSignatureUncheckedSeverity` (typedef) - No description.
- `ResetSessionTarget` (typedef) - Session\-reset target for the support/problem notice.
- `KEYBOARD_PRINT_SHORTCUT_BEHAVIORS` (constant) - Runtime validation values for KeyboardPrintShortcutBehavior; the typedef documents the public contract.
- `PDF_SIGNATURE_UNCHECKED_SEVERITIES` (constant) - Runtime validation values for PdfSignatureUncheckedSeverity; the first one is the default.
- `RESET_SESSION_TARGETS` (constant) - Runtime validation values for ResetSessionTarget; the typedef documents the public contract.
- `PRINT_DEFAULT_MODE_ALIASES` (constant) - User\-facing print default mode aliases mapped to persisted PrintDefaultMode values.
- `DEFAULT_ZOOM_MODE_ALIAS_ENTRIES` (constant) - User\-facing zoom\-mode aliases mapped to ViewerDefaultZoomMode values.
- `ViewerCustomFitSizeLimits` (typedef) - No description.
- `PrintSelectionWorkspaceConfig` (typedef) - No description.

## src/utils/sourceTempStore.js

OpenDocViewer — Browser\-side temporary source storage.

Exports: `createSourceTempStore`, `SourceTempStore`

Local imports: `src/logging/systemLogger.js`, `src/utils/documentLoadingConfig.js`, `src/utils/reloadCacheCrypto.js`

Symbols:

- `makeStorageKey` (function) - No description.
- `hasIndexedDb` (function) - No description.
- `hasWebCrypto` (function) - No description.
- `createSessionId` (function) - No description.
- `normalizeTtlMs` (function) - No description.
- `normalizePositiveInteger` (function) - No description.
- `requestToPromise` (function) - No description.
- `transactionDone` (function) - No description.
- `openTempStoreDb` (function) - No description.
- `SourceStoreStats` (typedef) - No description.
- `SourceMeta` (typedef) - No description.
- `PutSourceOptions` (typedef) - No description.

## src/utils/speech.js

Reading text aloud with the browser's speech synthesis \(Web Speech API, \`window.speechSynthesis\`\).

Exports: `SPEECH_MAX_CHUNK_LENGTH`, `isSpeechSynthesisAvailable`, `resolveSpeechLanguage`, `splitSpeechChunks`, `isLocalSpeechVoice`, `speechLocaleLabel`, `pickSpeechVoice`, `speakText`

Symbols:

- `SPEECH_MAX_CHUNK_LENGTH` (constant) - Longest chunk handed to the synthesiser \(characters\).
- `isSpeechSynthesisAvailable` (function) - No description.
- `resolveSpeechLanguage` (function) - The speech locale for a viewer UI language \('sv' → 'sv\-SE'\); other codes pass through.
- `splitSpeechChunks` (function) - Split text into chunks the synthesiser reads through: lines first, then sentences, then at word boundaries when a sentence is still too long.
- `canonicalLocale` (function) - A voice's locale in canonical form \('sv\_se' → 'sv\-SE'\), or '' for none.
- `isLocalSpeechVoice` (function) - Whether a voice runs on the machine.
- `speechLocaleLabel` (function) - The name of a locale in the UI language \('sv\-SE' in Swedish: &quot;svenska \(Sverige\)&quot;\), through Intl.DisplayNames where the browser has it, else the code itself.
- `pickSpeechVoice` (function) - The local voice to use for a locale: exact locale first, then the same base language \(the browser's default voice first among equals\), else null.
- `SpeechController` (typedef) - No description.
- `speakText` (function) - Speak text aloud with a local voice.

## src/utils/standardManual.js

Filter and sanitize the bundled standard manual for a supplied runtime config.

Exports: `filterStandardManual`

Local imports: `src/utils/standardManualRules.js`

Symbols:

- `sanitizeManualHtml` (function) - No description.
- `headingLevel` (function) - No description.
- `guideContainerFor` (function) - The embedded guide is a hard boundary.
- `findHeadingSegment` (function) - No description.
- `headingSegmentRange` (function) - No description.
- `localFragmentId` (function) - Decode a same\-document fragment.
- `recordRemovedSubtree` (function) - Remember ids and lightbox references before a subtree leaves the document.
- `removeHeadingSegment` (function) - No description.
- `matchesOcrRule` (function) - No description.
- `filterHeadingRules` (function) - Apply exact\-id and OCR heading rules to a parsed manual.
- `isInsideRange` (function) - No description.
- `normalizedText` (function) - No description.

## src/utils/standardManualRules.js

Resolve every site switch that can hide standard\-manual content.

Exports: `standardManualLogicalRules`, `standardManualSectionRules`, `standardManualSelectionPartialRules`, `standardManualOcrSectionRules`, `standardManualRuleIds`, `resolveStandardManualRuleStates`

Local imports: `src/utils/runtimeConfig.js`

Symbols:

- `requiredDocument` (function) - No description.
- `localizedGuideRule` (function) - Declare the actual authored aliases for one logical section.
- `standardManualLogicalRules` (constant) - Generator\-validated logical rules.
- `standardManualSectionRules` (constant) - Exact\-id heading rules.
- `standardManualSelectionPartialRules` (constant) - Structural cleanup for selection sections that also contain ordinary Delete/printing help.
- `standardManualOcrSectionRules` (constant) - OCR headings use the same id in standalone and embedded guides.
- `standardManualRuleIds` (constant) - A flat compatibility list of every real element id referenced by the logical manifest.
- `failOpen` (function) - Read a UI predicate without letting a host\-owned Proxy/getter hide manual content.
- `resolveStandardManualRuleStates` (function) - Resolve every site switch that can hide standard\-manual content.

## src/utils/supportDiagnostics.js

Support diagnostics helpers for opt\-in troubleshooting tools.

Exports: `loadLatestPdfBenchmarkResult`, `saveLatestPdfBenchmarkResult`, `loadLatestRenderDecodeBenchmarkResult`, `saveLatestRenderDecodeBenchmarkResult`, `loadLatestOcrBenchmarkResult`, `saveLatestOcrBenchmarkResult`, `loadLatestOcrBoostBenchmarkResult`, `saveLatestOcrBoostBenchmarkResult`, `collectSupportDiagnostics`, `downloadJsonFile`

Local imports: `src/utils/runtimeConfig.js`, `src/utils/documentLoadingConfig.js`, `src/utils/pdfResolutionRuntime.js`, `src/utils/pdfPrebuildPlan.js`, `src/utils/pdfPrintCacheKey.js`

Symbols:

- `getAppVersionFromWindowGlobals` (function) - No description.
- `resolveImportMetaEnvValue` (function) - No description.
- `hasOwn` (function) - No description.
- `createDefaultDiagnosticsFilename` (function) - No description.
- `normalizeDownloadFilename` (function) - No description.
- `logDiagnosticsDownloadFailure` (function) - No description.
- `resolveAppVersion` (function) - No description.
- `resolveBuildId` (function) - No description.
- `collectNavigatorDiagnostics` (function) - No description.
- `collectLocationDiagnostics` (function) - No description.
- `collectConfigDiagnostics` (function) - No description.
- `loadLatestBenchmarkResult` (function) - No description.

## src/utils/thumbnailHeaderLookup.js

Lookup of a thumbnail row's document\-boundary header in the thumbnail list's DOM.

Exports: `resolveRowHeaderAndShell`

Symbols:

- `resolveRowHeaderAndShell` (function) - Locate a row's inline document\-boundary header and its row shell for the sticky\-header measurement.

## src/utils/thumbnailPaneWidth.js

File: src/utils/thumbnailPaneWidth.js The width of the thumbnail pane as its edge decides it \(components/DocumentViewer/ ThumbnailPaneEdge.jsx\).

Exports: `THUMBNAIL_PANE_WIDTH`, `clampPaneWidth`, `resolveDraggedPaneWidth`, `isPaneCollapseHint`, `resolvePaneKeyWidth`

Symbols:

- `module:thumbnailPaneWidth` (module) - File: src/utils/thumbnailPaneWidth.js The width of the thumbnail pane as its edge decides it \(components/DocumentViewer/ ThumbnailPaneEdge.jsx\).
- `module:thumbnailPaneWidth~PaneWidthLimits` (typedef) - No description.
- `module:thumbnailPaneWidth.clampPaneWidth` (function) - No description.
- `module:thumbnailPaneWidth.resolveDraggedPaneWidth` (function) - The width a drag to raw gives.
- `module:thumbnailPaneWidth.isPaneCollapseHint` (function) - Whether a drag to raw is in the stretch where the pane still shows at min but will snap away if the drag goes on: the pane is dimmed there, so the snap is no surprise.
- `module:thumbnailPaneWidth.resolvePaneKeyWidth` (function) - The width a key on the edge gives.

## src/utils/toolbarDensity.js

Toolbar density on the document root.

Exports: `toolbarDensityFor`, `applyToolbarDensityToDocument`

Symbols:

- `toolbarDensityFor` (function) - No description.
- `applyToolbarDensityToDocument` (function) - Apply the toolbar density to the document root \(SSR\-safe\).

## src/utils/viewerPreferences.js

Lightweight persisted viewer preferences.

Exports: `getViewerPreferences`, `setViewerPreferences`, `getThemePreference`, `setThemePreference`, `getThemeModePreference`, `setThemeModePreference`, `clearThemeSharedRevision`, `getLanguagePreference`, `setLanguagePreference`, `getSpeechLanguagePreference`, `setSpeechLanguagePreference`, `getPrintDefaultModePreference`, `setPrintDefaultModePreference`, `clearPrintDefaultModePreference`, `getDefaultZoomModePreference`, `setDefaultZoomModePreference`, `clearDefaultZoomModePreference`, `getCustomFitWidthFactorPreference`, `setCustomFitWidthFactorPreference`, `clearCustomFitWidthFactorPreference`, `getCustomFitSizeLimitPreference`, `setCustomFitSizeLimitPreference`, `clearCustomFitSizeLimitPreference`, `getToolbarLargeButtonsPreference`, `setToolbarLargeButtonsPreference`, `getEffectiveToolbarLargeButtons`

Local imports: `src/utils/runtimeConfig.js`

Symbols:

- `CustomFitSizeLimitPreference` (typedef) - No description.
- `ViewerPreferences` (typedef) - No description.
- `isExplicitTheme` (function) - No description.
- `isThemeMode` (function) - No description.
- `normalizeThemeModeValue` (function) - Normalize legacy theme\-mode values.
- `normalizeDefaultZoomModePreference` (function) - No description.
- `normalizePreferences` (function) - No description.
- `parsePreferences` (function) - No description.
- `readPreferencesFromCookie` (function) - No description.
- `readPreferencesFromStorage` (function) - No description.
- `writePreferencesToCookie` (function) - No description.
- `writePreferencesToStorage` (function) - No description.

## src/utils/zoomUtils.js

OpenDocViewer — Zoom utilities.

Exports: `calculateFitToScreenZoom`, `calculateFitToWidthZoom`, `handleZoomIn`, `handleZoomOut`

Local imports: `src/logging/systemLogger.js`

Symbols:

- `MIN_ZOOM` (constant) - Minimum allowed zoom factor \(5%\).
- `MAX_ZOOM` (constant) - Maximum allowed zoom factor \(800%\).
- `ZOOM_IN_MULTIPLIER` (constant) - Zoom\-in multiplier: each click increases zoom by 10% of the current zoom level \(1.1x\).
- `ZOOM_OUT_MULTIPLIER` (constant) - Zoom\-out multiplier: inverse of \+10%, approximately a 9.09% decrease.
- `ZOOM_CHANGE_THRESHOLD` (constant) - Treat zoom deltas smaller than this as unchanged to avoid redundant React updates.
- `ZoomCalcOptions` (typedef) - Optional calculation overrides.
- `clamp` (function) - Clamp a numeric value into the inclusive range \[min, max\].
- `isPositiveFiniteNumber` (function) - No description.
- `hasValidDimensions` (function) - No description.
- `normalizeOptionalFactor` (function) - No description.
- `getViewport` (function) - Resolve an exact viewport element from either a DOM node or a React\-like ref.
- `getRenderableSize` (function) - Read the intrinsic size of the active render surface.
