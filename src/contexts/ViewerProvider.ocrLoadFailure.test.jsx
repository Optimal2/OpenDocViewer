// @vitest-environment jsdom
// File: src/contexts/ViewerProvider.ocrLoadFailure.test.jsx
/** An OCR module that cannot be fetched is reported like an engine that cannot start. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import { ViewerProvider } from './ViewerProvider.jsx';
import ViewerContext from './viewerContext.js';

vi.mock('../utils/ocrLoader.js', () => ({ loadOcrModule: async () => { throw new Error('chunk download failed'); } }));
vi.mock('../utils/sourceTempStore.js', () => ({ createSourceTempStore: () => ({ ready: async () => {}, dispose: async () => {}, getStats: () => ({}) }) }));
vi.mock('../utils/pageAssetStore.js', () => ({ createPageAssetStore: () => ({ ready: async () => {}, dispose: async () => {}, getStats: () => ({}) }) }));
vi.mock('../utils/pageAssetRenderer.js', () => ({ createPageAssetRenderer: () => ({ updateConfig() {}, dispose: async () => {} }) }));
vi.mock('../utils/pdfSignatureInspector.js', () => ({ getDocumentSignatures: vi.fn(async () => ({ signatures: [] })), disposePdfSignatureWorker: vi.fn() }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, options) => options?.defaultValue || key }) }));

let root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  vi.unstubAllGlobals();
});

it('reports a text recognition module that could not be fetched as a failure', async () => {
  vi.stubGlobal('__ODV_CONFIG__', { ocr: { enabled: true } });
  let api;
  function Consumer() { api = useContext(ViewerContext); return null; }
  await act(async () => { root.render(createElement(ViewerProvider, null, createElement(Consumer))); });
  expect(api.ocrEngineFailure).toBe('module');
});
