// @vitest-environment node
// File: src/utils/__tests__/printPdfLanguage.test.js
/**
 * A PDF is made while the user goes on working, and the user can change the language meanwhile. The
 * whole PDF has the language it was started in.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pdf = vi.hoisted(() => ({ pages: [] }));
const i18n = vi.hoisted(() => ({
  language: 'sv',
  resolvedLanguage: 'sv',
  options: { fallbackLng: 'en' },
  t: (_key, { page }) => (i18n.language === 'sv' ? `Sida ${page} kunde inte laddas.` : `Page ${page} could not be loaded.`),
}));

vi.mock('jspdf', () => {
  class JsPdfMock {
    constructor() { this.addPage(); }
    addPage() { pdf.pages.push(''); }
    addImage() {}
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    getTextWidth(text) { return String(text).length; }
    text(text) { pdf.pages[pdf.pages.length - 1] += String(text); }
    output() { return new Blob(['%PDF'], { type: 'application/pdf' }); }
  }
  return { jsPDF: JsPdfMock, default: { jsPDF: JsPdfMock } };
});
vi.mock('i18next', () => ({ default: i18n }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../pdfWorkerDispatcher.js', () => ({
  createPdfWithWorkerDispatcher: vi.fn(async () => new Blob(['%PDF'], { type: 'application/pdf' })),
  resolveAutoPdfWorkerBatchSize: () => 1,
}));

import { createPdfWithWorkerDispatcher } from '../pdfWorkerDispatcher.js';
import { createPrintPdfBlob, handlePdfCurrent, handlePdfOutput } from '../printPdf.js';

const PAGE_URL = 'data:image/png;base64,AA==';
const COPY_IMAGE = 'https://host.example/copy.png';
const KOPIA_IMAGE = 'https://host.example/kopia.png';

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

function changeToEnglish() {
  i18n.language = 'en';
  i18n.resolvedLanguage = 'en';
}

/** A document whose page images are collected until `finish` is called. */
function collectingDocument() {
  let finish;
  const collected = new Promise((resolve) => { finish = resolve; });
  return { ref: { current: { getAllPrintableDataUrls: (_pageIndexes) => collected } }, finish };
}

const makeOptions = (pdfCfg, extra = {}) => ({
  deferOutput: true,
  printHeaderCfg: { enabled: true, template: { en: 'Page {{page}}', sv: 'Sida {{page}}' } },
  printFormatCfg: { watermark: { mode: 'auto', assets: { copy: COPY_IMAGE, kopia: KOPIA_IMAGE } } },
  pdfCfg,
  ...extra,
});
const withoutSpaces = (text) => text.replace(/\s+/g, '');

beforeEach(() => {
  i18n.language = 'sv';
  i18n.resolvedLanguage = 'sv';
  pdf.pages.length = 0;
  vi.mocked(createPdfWithWorkerDispatcher).mockClear();
  vi.stubGlobal('Image', ImmediateImage);
  vi.stubGlobal('Worker', class {});
});
afterEach(() => vi.unstubAllGlobals());

describe('the language of a generated PDF', () => {
  it('stays the same in the worker job when the language changes while the pages are collected', async () => {
    const { ref, finish } = collectingDocument();
    const pending = handlePdfOutput(ref, [1, 2], makeOptions({ workerPageThreshold: 1 }, { printFormat: 'KOPIA' }));
    changeToEnglish();
    finish([PAGE_URL, null]);
    await pending;

    const [job] = vi.mocked(createPdfWithWorkerDispatcher).mock.calls[0];
    expect(job.pagePlans.map(({ headerLines }) => headerLines.flat().map(({ text }) => text).join('')))
      .toEqual(['Sida 1', 'Sida 2']);
    expect(job.pagePlans[1].unavailableText).toBe('Sida 2 kunde inte laddas.');
    expect(job.watermarkAssetSrc).toBe(KOPIA_IMAGE);
  });

  it('stays the same on the main thread when the language changes while the pages are collected', async () => {
    const { ref, finish } = collectingDocument();
    const pending = handlePdfOutput(ref, [1, 2], makeOptions({ workerEnabled: false }));
    changeToEnglish();
    finish([PAGE_URL, null]);
    await pending;

    expect(pdf.pages.map(withoutSpaces)).toEqual(['Sida1', 'Sida2Sida2kundeinteladdas.']);
  });

  it('is the same on every page when the language changes between two pages', async () => {
    await createPrintPdfBlob([PAGE_URL, PAGE_URL], makeOptions({ workerEnabled: false }, {
      onProgress: ({ phase, current }) => { if (phase === 'generating' && current === 1) changeToEnglish(); },
    }));

    expect(i18n.language).toBe('en');
    expect(pdf.pages.map(withoutSpaces)).toEqual(['Sida1', 'Sida2']);
  });

  it('stays the same for the active page when the language changes while its image is read', async () => {
    const canvas = { tagName: 'CANVAS', toDataURL: () => { changeToEnglish(); return PAGE_URL; } };
    await handlePdfCurrent({ current: { getPrintableSurface: () => canvas } }, makeOptions({ workerEnabled: false }));

    expect(pdf.pages.map(withoutSpaces)).toEqual(['Sida1']);
  });

  it('is the new language for a PDF started after the change', async () => {
    changeToEnglish();
    await createPrintPdfBlob([PAGE_URL], makeOptions({ workerEnabled: false }));

    expect(pdf.pages.map(withoutSpaces)).toEqual(['Page1']);
  });
});
