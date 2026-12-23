# Dependencies

This file combines package.json declarations with observed source imports.
Import counts include static `import` declarations and constant-specifier dynamic `import()` calls;
the Used In column lists at most 5 files and states the file total whenever it cannot be read off the cell
(more files than listed, or an import count that differs from the file count);
— means no import of the package was observed at all.

## Runtime Dependencies

| Package | Version | Imports | Used In |
| --- | --- | ---: | --- |
| <code>@noble/hashes</code> | <code>2.5.0</code> | 1 | <code>src/utils/jxlDecode.js</code> |
| <code>asn1js</code> | <code>^4.1.0</code> | 1 (dynamic) | <code>src/utils/pdfSignatures.js</code> |
| <code>axios</code> | <code>^1.21.1</code> | 1 | <code>src/logging/systemLogger.js</code> |
| <code>cors</code> | <code>^2.8.6</code> | 1 | <code>server/system-log-server.js</code> |
| <code>dompurify</code> | <code>^3.5.0</code> | 4 | <code>src/components/Manual/manualDocument.js</code><br><code>src/utils/printDom.js</code><br><code>src/utils/printPdf.js</code><br><code>src/utils/standardManual.js</code> |
| <code>dotenv</code> | <code>^18.0.10</code> | 2 | <code>server/system-log-server.js</code><br><code>server/user-log-server.js</code> |
| <code>express</code> | <code>^5.3.0</code> | 2 | <code>server/system-log-server.js</code><br><code>server/user-log-server.js</code> |
| <code>express-rate-limit</code> | <code>^8.7.5</code> | 2 | <code>server/system-log-server.js</code><br><code>server/user-log-server.js</code> |
| <code>file-type</code> | <code>^22.3.0</code> | 1 | <code>src/components/DocumentLoader/DocumentLoader.js</code> |
| <code>helmet</code> | <code>^8.3.0</code> | 2 | <code>server/system-log-server.js</code><br><code>server/user-log-server.js</code> |
| <code>i18next</code> | <code>^27.2.9</code> | 6 | <code>src/ErrorBoundary.jsx</code><br><code>src/i18n.js</code><br><code>src/utils/printDom.js</code><br><code>src/utils/printParse.js</code><br><code>src/utils/printPdf.js</code><br>... (+1 more, 6 files total) |
| <code>i18next-http-backend</code> | <code>^4.1.2</code> | 1 | <code>src/i18n.js</code> |
| <code>i18next-icu</code> | <code>^2.7.1</code> | 1 | <code>src/i18n.js</code> |
| <code>jspdf</code> | <code>^4.2.1</code> | 2 (dynamic) | <code>src/utils/printPdf.js</code><br><code>src/workers/pdfWorker.js</code> |
| <code>jxl-oxide-wasm</code> | <code>0.12.6</code> | 2 (dynamic) | <code>src/utils/jxlDecode.js</code><br>(1 file total) |
| <code>material-icons</code> | <code>^1.13.14</code> | 2 | <code>src/index.jsx</code><br><code>src/manual-page/main.jsx</code> |
| <code>morgan</code> | <code>^1.12.1</code> | 1 | <code>server/accessLog.js</code> |
| <code>pdf-lib</code> | <code>^1.17.1</code> | 2 (dynamic) | <code>src/utils/pdfSignatures.js</code><br><code>src/utils/pdfWorkerDispatcher.js</code> |
| <code>pdfjs-dist</code> | <code>6.5.438</code> | 13 (2 dynamic) | <code>src/components/DocumentLoader/documentLoaderUtils.js</code><br><code>src/components/DocumentLoader/mainThreadRenderer.js</code><br><code>src/ocr/pdfTextProbe.js</code><br><code>src/utils/pageAssetRenderer.js</code><br><code>src/utils/pdfSignatureRenderCheck.js</code><br>... (+2 more, 7 files total) |
| <code>pkijs</code> | <code>^4.0.1</code> | 1 (dynamic) | <code>src/utils/pdfSignatures.js</code> |
| <code>prop-types</code> | <code>^15.8.1</code> | 55 | <code>src/PerformanceMonitor.jsx</code><br><code>src/app/OpenDocViewer.jsx</code><br><code>src/components/CanvasRenderer.jsx</code><br><code>src/components/DocumentConsumerWrapper.jsx</code><br><code>src/components/DocumentLoader/LoadPressureDialog.jsx</code><br>... (+50 more, 55 files total) |
| <code>react</code> | <code>^19.3.1</code> | 92 | <code>src/ErrorBoundary.jsx</code><br><code>src/PerformanceMonitor.jsx</code><br><code>src/app/AppBootstrap.jsx</code><br><code>src/app/OpenDocViewer.jsx</code><br><code>src/components/CanvasRenderer.jsx</code><br>... (+87 more, 92 files total) |
| <code>react-dom</code> | <code>^19.3.1</code> | 4 | <code>src/components/DocumentToolbar/SettingsOverlayDialog.jsx</code><br><code>src/components/KeyTips.jsx</code><br><code>src/index.jsx</code><br><code>src/manual-page/mountManualPage.jsx</code> |
| <code>react-i18next</code> | <code>^18.0.3</code> | 54 | <code>src/PerformanceMonitor.jsx</code><br><code>src/app/AppBootstrap.jsx</code><br><code>src/components/DocumentConsumerWrapper.jsx</code><br><code>src/components/DocumentLoader/DemoControls.jsx</code><br><code>src/components/DocumentLoader/DocumentLoader.js</code><br>... (+49 more, 54 files total) |
| <code>tesseract.js</code> | <code>7.0.0</code> | 2 | <code>src/ocr/engine.js</code><br><code>src/ocr/languages.js</code> |
| <code>tesseract.js-core</code> | <code>7.0.0</code> | 0 | — |
| <code>utif2</code> | <code>^4.1.0</code> | 4 (1 dynamic) | <code>src/components/DocumentLoader/documentLoaderUtils.js</code><br><code>src/components/DocumentLoader/mainThreadRenderer.js</code><br><code>src/utils/pageAssetRenderer.js</code><br><code>src/workers/imageWorker.js</code> |

## Development Dependencies

| Package | Version | Observed source imports |
| --- | --- | ---: |
| <code>@babel/core</code> | <code>^8.1.3</code> | 0 |
| <code>@babel/plugin-transform-runtime</code> | <code>^8.1.2</code> | 0 |
| <code>@babel/runtime</code> | <code>^8.1.3</code> | 0 |
| <code>@eslint/js</code> | <code>^10.0.1</code> | 0 |
| <code>@peculiar/x509</code> | <code>^3.1.0</code> | 0 |
| <code>@playwright/test</code> | <code>1.65.2</code> | 0 |
| <code>@rolldown/plugin-babel</code> | <code>^0.3.1</code> | 0 |
| <code>@tesseract.js-data/eng</code> | <code>1.0.0</code> | 0 |
| <code>@tesseract.js-data/swe</code> | <code>1.0.0</code> | 0 |
| <code>@vitejs/plugin-react</code> | <code>^6.3.0</code> | 0 |
| <code>concurrently</code> | <code>^10.0.7</code> | 0 |
| <code>cross-env</code> | <code>^10.1.0</code> | 0 |
| <code>docdash</code> | <code>^2.0.2</code> | 0 |
| <code>eslint</code> | <code>^10.15.0</code> | 0 |
| <code>eslint-plugin-react-hooks</code> | <code>^7.1.1</code> | 0 |
| <code>eslint-plugin-react-refresh</code> | <code>^0.5.8</code> | 0 |
| <code>fast-png</code> | <code>^8.0.0</code> | 0 |
| <code>globals</code> | <code>^17.14.0</code> | 0 |
| <code>jsdoc</code> | <code>^4.0.5</code> | 0 |
| <code>jsdom</code> | <code>31.0.1</code> | 0 |
| <code>prettier</code> | <code>^3.10.1</code> | 0 |
| <code>reflect-metadata</code> | <code>^0.2.2</code> | 0 |
| <code>rolldown</code> | <code>^1.3.3</code> | 0 |
| <code>vite</code> | <code>^8.3.8</code> | 0 |
| <code>vitest</code> | <code>^5.1.1</code> | 0 |

## Imported But Not Declared Directly

- `virtual:odv-ocr-assets`: 1 imports in 1 files
