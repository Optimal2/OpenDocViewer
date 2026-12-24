// @vitest-environment jsdom
// File: src/hooks/__tests__/useOcrTextLayersLaterDocument.test.jsx
/**
 * useOcrTextLayers with several documents: the text of a PDF page is read from that page of its own
 * file, also when other pages come before the file in the viewer.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import useOcrTextLayers from '../useOcrTextLayers.js';
import { makeOcrPageKey } from '../../utils/ocrPageKey.js';

vi.mock('../../logging/systemLogger.js', () => ({ default: { warn: vi.fn(), debug: vi.fn(), info: vi.fn(), error: vi.fn() } }));
// The real text-only entry, with pdf.js kept out of the test: the prober is a fake (below).
vi.mock('../../ocr/pdfTextProbe.js', () => ({ DEFAULT_OPEN_PDF_DOCUMENTS: 2, createPdfTextProber: vi.fn() }));

const textEntry = await import('../../ocr/pdfText.js');

const flush = () => act(async () => { for (let index = 0; index < 12; index += 1) await Promise.resolve(); });

let root;
let latest;

function Harness(props) {
  latest = useOcrTextLayers(props);
  return null;
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
  latest = null;
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  vi.unstubAllGlobals();
});

it('reads each page of a later PDF from its own place in the file', async () => {
  const textOf = (sourceKey, pageIndex) => `${sourceKey} page ${pageIndex + 1}`;
  const prober = {
    probe: vi.fn(async (sourceKey, pageIndex) => {
      const text = textOf(sourceKey, pageIndex);
      const words = [{ text, confidence: 100, bbox: { x0: 10, y0: 10, x1: 60, y1: 24 } }];
      return { usable: true, verdict: 'usable', characters: 80, letters: 70, privateUse: 0, words, text, pageWidth: 595, pageHeight: 842 };
    }),
    retainSources: async () => {},
    releaseAll: async () => {},
  };
  const allPages = [['first', 0], ['first', 1], ['second', 0], ['second', 1]].map(([sourceKey, pageIndex]) => ({
    sourceKey, pageIndex, fileExtension: 'pdf', status: 1, fullSizeStatus: 0,
  }));
  const props = {
    ocrModule: { ...textEntry, createPdfTextProber: () => prober },
    allPages,
    focusPageIndexes: [0],
    ready: true,
    paused: false,
    readSourceArrayBuffer: async () => new ArrayBuffer(8),
    ensurePageAsset: async () => null,
  };
  await act(async () => { root.render(createElement(Harness, props)); });
  await flush();
  await flush();

  expect(allPages.map(({ sourceKey, pageIndex }) => latest.ocrPages[makeOcrPageKey(sourceKey, pageIndex)]?.text))
    .toEqual(allPages.map(({ sourceKey, pageIndex }) => textOf(sourceKey, pageIndex)));
});
