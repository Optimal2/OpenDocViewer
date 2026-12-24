// @vitest-environment node
// File: src/utils/__tests__/printPdfPrintedAt.test.js
/**
 * The date and time in the header of a generated PDF are those of `printedAt`, not of the moment the
 * page is drawn.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const pdf = vi.hoisted(() => ({ text: '' }));

vi.mock('jspdf', () => {
  class JsPdfMock {
    addPage() {}
    addImage() {}
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    getTextWidth(text) { return String(text).length; }
    text(text) { pdf.text += String(text); }
    output() { return new Blob(['%PDF'], { type: 'application/pdf' }); }
  }
  return { jsPDF: JsPdfMock, default: { jsPDF: JsPdfMock } };
});
vi.mock('i18next', () => ({
  default: { language: 'en', resolvedLanguage: 'en', options: { fallbackLng: 'en' }, t: (key) => key },
}));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../pdfWorkerDispatcher.js', () => ({
  createPdfWithWorkerDispatcher: vi.fn(async () => new Blob(['%PDF'], { type: 'application/pdf' })),
  resolveAutoPdfWorkerBatchSize: () => 1,
}));

import { createPdfWithWorkerDispatcher } from '../pdfWorkerDispatcher.js';
import { createPrintPdfBlob } from '../printPdf.js';

const PAGE_URL = 'data:image/png;base64,AA==';

class ImmediateImage {
  constructor() {
    this.naturalWidth = 600;
    this.naturalHeight = 800;
    this.currentSrc = '';
  }
  set src(value) {
    this.currentSrc = value;
    queueMicrotask(() => this.onload?.());
  }
  get src() { return this.currentSrc; }
}

const makeOptions = (pdfCfg) => ({
  printHeaderCfg: { enabled: true, template: '{{now}}' },
  printedAt: new Date(2020, 0, 2, 3, 4),
  pdfCfg,
});

beforeEach(() => {
  pdf.text = '';
  vi.stubGlobal('Image', ImmediateImage);
  vi.stubGlobal('Worker', class {});
});
afterEach(() => vi.unstubAllGlobals());

it('prints the given time in a PDF made on the main thread', async () => {
  await createPrintPdfBlob([PAGE_URL], makeOptions({ workerEnabled: false }));
  expect(pdf.text.replace(/\s+/g, '')).toBe('2020-01-0203:04');
});

it('prints the given time in a PDF made by the worker', async () => {
  await createPrintPdfBlob([PAGE_URL], makeOptions({ workerPageThreshold: 1 }));
  const [job] = vi.mocked(createPdfWithWorkerDispatcher).mock.calls[0];
  expect(job.pagePlans[0].headerLines.flat().map(({ text }) => text).join('')).toBe('2020-01-02 03:04');
});
