// @vitest-environment jsdom
// File: src/components/DocumentToolbar/__tests__/usePdfPrebuildReuse.test.jsx
/**
 * Which prebuilt PDF a print gets: the one made with the same print settings, or none. Runs the real
 * prebuild plan and the real cache key.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('../../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../../../utils/printPdf.js', () => ({
  collectPrintablePdfSources: vi.fn(async () => ['blob:page-1', 'blob:page-2']),
  createPrintPdfBlob: vi.fn(),
  releasePrintablePdfSources: vi.fn(),
}));

import usePdfPrebuildAllPages from '../usePdfPrebuildAllPages.js';
import { createPrintPdfBlob } from '../../../utils/printPdf.js';

/** Two PDFs are prepared: without and with the copy marker. */
const CONFIG = {
  print: {
    format: { enabled: true, watermark: { enabled: true }, options: [{ value: 'KOPIA' }] },
    pdf: { prebuildAllPages: { enabled: true, languages: ['sv'], copyMarker: 'both' } },
  },
};

/** What the print dialog submits for all pages without a reason. */
const PLAIN = {
  mode: 'all',
  allScope: 'session',
  printBackend: 'pdf',
  printAction: 'print',
  reason: null,
  reasonSelection: { value: '' },
  forWhom: null,
  printFormat: null,
  printFormatValue: null,
  printFormatSelection: { value: '' },
  pdfOrientation: 'auto',
};
const MARKED = {
  ...PLAIN,
  printFormat: 'KOPIA',
  printFormatValue: 'KOPIA',
  printFormatSelection: { value: 'KOPIA' },
};

const documentRenderRef = { current: {} };
const makePrintOptions = (detail) => ({ printFormat: detail.printFormat });

let root;
let container;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('__ODV_CONFIG__', CONFIG);
  vi.useFakeTimers();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('hands out a prebuilt PDF only for the print settings it was made with', async () => {
  const plainPdf = new Blob(['plain'], { type: 'application/pdf' });
  const markedPdf = new Blob(['marked'], { type: 'application/pdf' });
  createPrintPdfBlob.mockImplementation(async (_urls, options) => (options.printFormat === 'KOPIA' ? markedPdf : plainPdf));

  const probe = { api: null };
  function Probe() {
    probe.api = usePdfPrebuildAllPages({
      printEnabled: true,
      isDocumentLoading: false,
      sessionTotalPages: 2,
      documentRenderRef,
      makePrintOptions,
      language: 'sv',
    });
    return null;
  }
  await act(() => root.render(createElement(Probe)));
  await act(async () => { await vi.runAllTimersAsync(); });
  expect(probe.api.status).toMatchObject({ state: 'ready', completed: 2, total: 2 });

  const prebuiltFor = (detail) => probe.api.getCachedBlob(detail, [1, 2], 2);
  expect(prebuiltFor(PLAIN)).toBe(plainPdf);
  expect(prebuiltFor(MARKED)).toBe(markedPdf);
  expect(prebuiltFor({ ...PLAIN, pdfOrientation: 'landscape' })).toBeNull();
  expect(prebuiltFor({ ...PLAIN, reason: 'Case review', reasonSelection: { value: 'review' } })).toBeNull();
});
