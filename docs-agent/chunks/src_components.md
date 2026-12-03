# OpenDocViewer / src/components

File count: 22. Line count: 8729. JSDoc symbol count: 121.

## src/components/CanvasRenderer.jsx

OpenDocViewer — Absolute\-positioned Canvas Renderer Render a &lt;canvas&gt; element for a single page at a specified zoom factor.

Exports: `CanvasRenderer`

Local imports: `src/utils/canvasBitmapSize.js`

Symbols:

- `CanvasRenderer` (constant) - CanvasRenderer component.

## src/components/DocumentConsumerWrapper.jsx

OpenDocViewer — Consumer Wrapper for Loader \+ Viewer Orchestrates the document loading pipeline and the main viewer UI: • Pattern mode: \{ folder, extension, endNumber \} • Explicit\-list: \{ sourceList: \[\{ url, ext?, fileIn

Exports: `DocumentConsumerWrapper`

Local imports: `src/contexts/viewerContext.js`, `src/logging/systemLogger.js`, `src/components/DocumentViewer/DocumentViewer.jsx`, `src/components/DocumentLoader/DocumentLoader.js`, `src/components/DocumentThumbnailList.jsx`

Symbols:

- `SourceItem` (typedef) - An item for explicit\-list mode.
- `DocumentConsumerWrapper` (function) - DocumentConsumerWrapper Wraps DocumentLoader \+ DocumentViewer and switches between full viewer and a thumbnail\-only presentation on small/mobile layouts.

## src/components/DocumentMetadataMatrixOverlayDialog.jsx

Session\-wide document metadata matrix overlay.

Exports: `DocumentMetadataMatrixOverlayDialog`

Symbols:

- `module.exports` (function) - No description.
- `<anonymous>~handleEscape` (function) - No description.

## src/components/DocumentMetadataOverlayDialog.jsx

Document metadata overlay shown from viewer\-owned context menus.

Exports: `DocumentMetadataOverlayDialog`

Symbols:

- `module.exports` (function) - No description.
- `<anonymous>~handleEscape` (function) - No description.

## src/components/DocumentRender.jsx

OpenDocViewer — Active page renderer.

Exports: `DocumentRender`

Local imports: `src/contexts/viewerContext.js`, `src/logging/systemLogger.js`, `src/components/ImageRenderer.jsx`, `src/components/CanvasRenderer.jsx`, `src/components/LoadingMessage.jsx`, `src/components/OcrTextLayer.jsx`, `src/utils/ocrPageKey.js`, `src/utils/zoomUtils.js`, `src/utils/documentLoadingConfig.js`, `src/utils/renderSurfaceBounds.js`, `src/utils/pageEditRaster.js`, `src/utils/printCore.js`

Symbols:

- `NOOP` (function) - Shared default for the optional callbacks.
- `getCurrentPage` (function) - No description.
- `normalizeSize` (function) - No description.
- `hasUsableSize` (function) - No description.
- `isBlobAssetUrl` (function) - No description.
- `DisplayedAsset` (typedef) - No description.
- `DocumentRender` (constant) - No description.
- `<anonymous>~lastNaturalSizeRef` (constant) - Natural size of the last finalized asset, per page index, for boost zoom compensation.
- `<anonymous>~resetAssetRetry` (constant) - Reset the per\-page blob\-URL retry tracker after a successful load or when the target page changes.
- `<anonymous>~clearLoadingOverlayTimer` (constant) - No description.
- `<anonymous>~claimAssetRetry` (constant) - No description.
- `<anonymous>~resolveCustomFitOptions` (constant) - No description.

## src/components/DocumentSelectionPanel.jsx

Hierarchical page\-selection editor shown inside the thumbnail pane.

Exports: `DocumentSelectionPanel`

Symbols:

- `SelectionCheckboxRow` (function) - No description.
- `module.exports` (function) - No description.

## src/components/DocumentThumbnailList.jsx

OpenDocViewer — Deterministic thumbnail strip.

Exports: `resolveRowHeaderAndShell`, `DocumentThumbnailList`

Local imports: `src/contexts/viewerContext.js`, `src/logging/systemLogger.js`, `src/components/LoadingSpinner.jsx`, `src/utils/documentLoadingConfig.js`, `src/utils/publicAssetUrl.js`, `src/utils/documentMetadata.js`, `src/utils/pdfSignatureStatus.js`, `src/utils/pdfSignatureDocuments.js`, `src/utils/runtimeConfig.js`, `src/utils/pageEdits.js`, `src/components/SignatureStatusBadge.jsx`

Symbols:

- `ThumbnailRowProps` (typedef) - No description.
- `clamp` (function) - No description.
- `shouldWarmAllThumbnails` (function) - No description.
- `getThumbnailLayout` (function) - No description.
- `formatMetricFraction` (function) - No description.
- `formatMetricValue` (function) - No description.
- `getSessionPageIndex` (function) - No description.
- `isIndexInRange` (function) - No description.
- `buildCenterOutQueue` (function) - Build a center\-out thumbnail warm\-up order so the pane feels responsive around the user's current scroll target instead of always starting from page 1.
- `getPageDocumentKey` (function) - No description.
- `getPageDocumentContext` (function) - No description.
- `getMetricTitles` (function) - No description.

## src/components/ImageRenderer.jsx

OpenDocViewer — Absolute\-positioned Image Renderer Render a single page image at a specified zoom factor.

Exports: `ImageRenderer`

Symbols:

- `ImgEventHandler` (typedef) - Image load/error handler.
- `ImageRenderer` (constant) - ImageRenderer component.

## src/components/KeyTips.jsx

Key tips: hold \`?\` and every toolbar button shows its name in a small label under it, so the icons can be learnt without hovering them one by one; release the key and the labels go.

Exports: `KeyTips`

Local imports: `src/hooks/useKeyTipsHeld.js`, `src/utils/keyTipLayout.js`

Symbols:

- `BUTTON_SELECTOR` (constant) - Buttons the tips name: every button in a toolbar.
- `buttonName` (function) - The accessible name of a button, as the tip shows it.
- `measureKeyTips` (function) - Measure the visible toolbar buttons and lay their tips out.
- `KeyTipLayer` (function) - The overlay with one label per toolbar button; mounted only while the key is held.
- `module.exports` (function) - No description.

## src/components/LoadingMessage.jsx

OpenDocViewer — Loading / Error Message Simple, accessible message block that reflects the current page load status.

Exports: `LoadingMessage`

Local imports: `src/utils/publicAssetUrl.js`

Symbols:

- `LoadingMessage` (function) - LoadingMessage component.

## src/components/LoadingSpinner.jsx

OpenDocViewer — Loading Spinner Minimal, accessible loading indicator.

Exports: `LoadingSpinner`

Symbols:

- `srOnlyStyle` (constant) - Inline “visually hidden” style for screen\-reader\-only text \(no CSS dependency\).
- `LoadingSpinner` (function) - LoadingSpinner component.
- `LoadingSpinner.propTypes.size` (member) - Optional width/height; if omitted, CSS controls dimensions.
- `LoadingSpinner.propTypes.label` (member) - Accessible label announced by assistive technologies.
- `LoadingSpinner.propTypes.className` (member) - Extra classes to append to the root element.

## src/components/OcrTextLayer.jsx

Selectable, invisible text over a recognised page image.

Exports: `OCR_WORD_SELECTED_CLASS`, `OCR_WORD_MATCH_CLASS`, `OCR_WORD_CURRENT_MATCH_CLASS`, `OcrTextLayer`

Local imports: `src/utils/ocrTextLayout.js`, `src/utils/ocrSearch.js`, `src/hooks/useMinimumFontSize.js`

Symbols:

- `OCR_WORD_SELECTED_CLASS` (constant) - Class of a word that the current selection touches.
- `OCR_WORD_MATCH_CLASS` (constant) - Class of a word inside a match of the toolbar's OCR search.
- `OCR_WORD_CURRENT_MATCH_CLASS` (constant) - Class of a word inside the current match of the toolbar's OCR search.
- `OcrTextLayer` (function) - No description.

## src/components/PrintSelectionWorkspace.jsx

Full\-window print\-selection workspace.

Exports: `PrintSelectionWorkspace`

Local imports: `src/utils/publicAssetUrl.js`, `src/utils/localizedValue.js`, `src/utils/printSanitize.js`, `src/utils/pageEdits.js`

Symbols:

- `getBestIncreasingDocumentEntryIndexes` (function) - Find the document\-run entries that best preserve natural page order.
- `<anonymous>~handleKeyDown` (function) - No description.
- `<anonymous>~handleKeyDown` (function) - No description.
- `<anonymous>~handleMove` (function) - No description.
- `<anonymous>~handleDone` (function) - No description.

## src/components/ReadAloudMenuItem.jsx

The page context menu's read\-aloud entry \(DocumentViewer/DocumentViewerRender.jsx\): "Read the selection aloud" while nothing is being read, greyed with the reason in its tooltip when nothing can be read \(no selection in

Exports: `ReadAloudMenuItem`

Local imports: `src/contexts/readAloudContext.js`

Symbols:

- `module.exports` (function) - No description.

## src/components/ReadAloudProvider.jsx

Provides the read\-aloud state \(hooks/useReadAloud.js\) to the page's context menu and the settings dialog \(contexts/readAloudContext.js\).

Exports: `ReadAloudProvider`

Local imports: `src/contexts/readAloudContext.js`, `src/hooks/useReadAloud.js`

Symbols:

- `module.exports` (function) - No description.

## src/components/Resizer.jsx

OpenDocViewer — Resizer Small, focusable separator used to let users resize adjacent panels \(e.g., sidebar/content\) via mouse drag or keyboard interaction.

Exports: `Resizer`

Symbols:

- `ResizeStartHandler` (typedef) - Handler invoked when a resize interaction is initiated.
- `ResizerProps` (typedef) - Props for .
- `Resizer` (constant) - Resizer component.
- `<anonymous>~handleKeyDown` (constant) - Keyboard handler \(Enter/Space\) to initiate the same flow as mouse down.
- `Resizer.propTypes.onMouseDown` (member) - Initiates resize in the parent \(mouse or keyboard\-initiated\).
- `Resizer.propTypes.orientation` (member) - Visual/semantic orientation of the separator.
- `Resizer.propTypes.ariaLabel` (member) - Accessible name for assistive technologies.
- `Resizer.propTypes.className` (member) - Extra class names to append to the root element.

## src/components/SignatureDetailsDialog.jsx

Signature details dialog \(browser integrity\).

Exports: `SignatureDetailsDialog`

Local imports: `src/utils/pdfSignatureStatus.js`, `src/utils/pdfSignatureDocuments.js`, `src/components/SignatureTime.jsx`

Symbols:

- `getKindLabel` (function) - No description.
- `getSigningTimeSourceLabel` (function) - No description.
- `getSignerSourceNote` (function) - Note for a signer name that is not backed by a verified signature: a name from the self\-declared PDF /Name, or a certificate name on a signature that did not verify.
- `getPassedChecks` (function) - What was checked and passed for one signature, in display order.
- `getInformationLines` (function) - Information lines after the always\-on line: the integrity code of an intact or not\-checked signature \(problems are explained next to the status instead\) and a signing\-time check t...
- `getProblemLines` (function) - Problem explanation shown next to the status: the integrity code of a warning or error, then a signing\-time warning.
- `ICON_BY_SEVERITY` (constant) - Material Icons ligature per severity \(same as SignatureStatusBadge\).
- `measureCommonDialogHeight` (function) - The dialog height that suits every file tab: the natural height of the tallest file group that fits under the dialog's CSS max\-height.
- `module.exports` (function) - No description.
- `<anonymous>~handleEscape` (function) - No description.
- `SignatureDetailsDialog~handleTabKeyDown` (function) - Arrow keys, Home and End move between file tabs \(automatic activation\).
- `SignatureDetailsDialog~handleTabTrap` (function) - Keep Tab navigation inside the dialog while it is open.

## src/components/SignatureOverviewButton.jsx

Toolbar signature overview button.

Exports: `SignatureOverviewButton`

Symbols:

- `ICON_BY_SEVERITY` (constant) - Material Icons ligature per severity \(same as SignatureStatusBadge\).
- `module.exports` (function) - No description.

## src/components/SignatureOverviewDialog.jsx

Signature overview dialog, opened from the toolbar overview button.

Exports: `SignatureOverviewDialog`

Local imports: `src/utils/pdfSignatureStatus.js`, `src/utils/pdfSignatureDocuments.js`, `src/components/SignatureTime.jsx`

Symbols:

- `module.exports` (function) - No description.
- `<anonymous>~handleEscape` (function) - No description.
- `SignatureOverviewDialog~handleKeyDown` (function) - Keep Tab navigation inside the dialog while it is open.

## src/components/SignatureStatusBadge.jsx

Small signature symbol shown next to a document's "Dok \{document\}" label \(variant \`document\`, aggregated over all files of the document\) and on every page thumbnail of a signed file \(variant \`thumbnail\`\).

Exports: `SignatureStatusBadge`

Local imports: `src/utils/pdfSignatureStatus.js`

Symbols:

- `ICON_BY_SEVERITY` (constant) - Material Icons ligature per severity.
- `module.exports` (function) - No description.

## src/components/SignatureTime.jsx

Local\-time rendering of a signature\-related ISO time \(signing, validation, certificate validity\) for the signature dialogs: "2022\-04\-27 19:55" as text, the exact UTC ISO value in the title attribute and \`dateTime\`.

Exports: `SignatureTime`

Local imports: `src/utils/pdfSignatureStatus.js`

Symbols:

- `module.exports` (function) - No description.

## src/components/ViewerProblemNotice.jsx

OpenDocViewer — configurable viewer\-level problem notice.

Exports: `ViewerProblemNotice`

Local imports: `src/utils/runtimeConfig.js`, `src/utils/localizedValue.js`

Symbols:

- `toCount` (function) - No description.
- `ProblemNoticeTrigger` (typedef) - No description.
- `resolveProblemTrigger` (function) - No description.
- `module.exports` (function) - No description.
