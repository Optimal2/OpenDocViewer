# OpenDocViewer Agent Context

Generated: committed\-docs
Source commit: not embedded

## Project

- Package: opendocviewer
- Version: 2.13.0
- Description: Fast, lightweight document viewer \(PDF, TIFF, images\) built with React \+ Vite, with a token\-gated log server and runtime configuration.

## Read Order

1. Read this file.
2. Open `MODULES.md` for top-level structure.
3. Open `FILE_MAP.md` only for the area you need.
4. Open `ENTRYPOINTS.md` when you need startup, package scripts, or import hubs.
5. Open `CROSS_CUTTING.md` for hooks, contexts, workers, and risky source patterns.
6. Open `DEPENDENCIES.md` when external package behavior matters.
7. Open `BUDGET.md` when you need output size and token estimates.
8. Use `SYMBOL_INDEX.md` for JSDoc-backed APIs.
9. Use `agent-map.json` for tool-driven navigation.

## Stats

- Source files: 232
- Source lines: 78611
- JSDoc symbols: 2296
- Files with JSDoc: 226
- Low-confidence summaries: 2
- Parse errors: 0

## High-Signal Files

- `src/ocr/index.js` - Entry point of the OCR module: the file the viewer imports while OCR is on, and only through \`src/utils/ocrLoader.js\` with \`import\(\)\` after \`isOcrEnabled\(\)\` returned true.
- `src/utils/runtimeConfig.js` - Runtime configuration helpers.
- `src/utils/documentLoadingConfig.js` - OpenDocViewer — runtime helpers for fetch/render/memory policies.
- `src/utils/viewerPreferences.js` - Lightweight persisted viewer preferences.
- `src/utils/compareTransform.js` - File: src/utils/compareTransform.js Free per\-page transform for the compare view: stepless scale, free pan and 0.1 degree rotation, one transform per compared page \( primary \= lef...
- `src/utils/imageAdjustments.js` - File: src/utils/imageAdjustments.js Per\-pane pixel adjustments \(brightness, contrast, grayscale, invert\) and the quarter turn the canvas draws.
- `src/utils/pageEdits.js` - File: src/utils/pageEdits.js A page's session edits as one value: its transform \(utils/compareTransform.js, whose rotation carries the 90\-degree turns\) and its image adjustment \(u...
- `src/logging/systemLogger.js` - src/logging/systemLogger.js OpenDocViewer — Frontend Logging Controller \(ESM\) \- Provide a small, dependency\-light logging facade for the browser app.
- `src/utils/pdfSignatureStatus.js` - Signature UI status helpers for browser integrity.
- `src/utils/compareOverlay.js` - File: src/utils/compareOverlay.js Overlay view of the compare mode: the two compared pages stacked in one coordinate space, the top page drawn semi\-transparent.
- `src/utils/pdfResolution.js` - Pure, per\-page PDF display resolution policy shared by browser and worker renderers.
- `src/utils/printPdf.js` - OpenDocViewer — Generated PDF print backend.

## Agent Notes

- 6 files have no JSDoc doclets; AgentDocMap uses source\-derived summaries for them.
- 2 files have low\-confidence summaries; inspect REPORT.md before relying on them for task planning.
- Use AGENT\_CONTEXT.md first, then SYMBOL\_INDEX.md by file path to avoid loading the whole symbol JSON.
