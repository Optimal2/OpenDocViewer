// @vitest-environment jsdom
// The copy marker at the top of the page is off unless `print.format.headerMarker.enabled` is true,
// in direct print and in a generated PDF alike.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pdf = vi.hoisted(() => ({ texts: [], asset: null }));

vi.mock('jspdf', () => {
  class JsPdfMock {
    addImage() {}
    addPage() {}
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    setFillColor() {}
    rect() {}
    getTextWidth(text) { return String(text).length * 5; }
    text(text) { pdf.texts.push(String(text)); }
    output() { return new Blob(['%PDF'], { type: 'application/pdf' }); }
  }
  return { jsPDF: JsPdfMock, default: { jsPDF: JsPdfMock } };
});
vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../printWatermark.js', () => ({ resolveWatermarkAssetSrc: () => pdf.asset }));
vi.mock('../pdfWorkerDispatcher.js', () => ({
  createPdfWithWorkerDispatcher: () => null,
  resolveAutoPdfWorkerBatchSize: () => 1,
}));

import { getPrintFormatConfig } from '../runtimeConfig.js';
import { renderSingleDocument } from '../printDom.js';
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

const CASES = [
  ['enabled', { headerMarker: { enabled: true } }, ['KOPIA']],
  ['disabled', { headerMarker: { enabled: false } }, []],
  ['configured without a value', { headerMarker: {} }, []],
  ['not configured', {}, []],
];

beforeEach(() => {
  pdf.texts.length = 0;
  vi.stubGlobal('Image', ImmediateImage);
});
afterEach(() => vi.unstubAllGlobals());

it.each(['error', 'load'])('waits for the watermark %s before printing', async (event) => {
  vi.useFakeTimers();
  try {
    pdf.asset = PAGE_URL;
    const doc = document.implementation.createHTMLDocument('');
    const print = vi.fn(() => doc.querySelector('.odv-print-watermark')?.dataset.text);
    Object.defineProperty(doc, 'defaultView', { value: { print } });
    renderSingleDocument(doc, {
      dataUrl: PAGE_URL, orientation: 'portrait', printDelayMs: 0, printHeaderCfg: {},
      printFormatCfg: { watermark: { enabled: true } }, tokenContext: { copyMarkerText: 'KOPIA' },
    });
    const asset = doc.querySelector('.odv-print-watermark-image');
    doc.querySelector('.page-content img').dispatchEvent(new Event('load'));
    await vi.runAllTimersAsync();
    expect(print).not.toHaveBeenCalled();
    asset.dispatchEvent(new Event(event));
    await vi.runAllTimersAsync();
    expect(print).toHaveBeenCalledTimes(1);
    expect(print).toHaveReturnedWith(event === 'error' ? 'KOPIA' : undefined);
    expect(asset.isConnected).toBe(event === 'load');
  } finally {
    pdf.asset = null;
    vi.useRealTimers();
  }
});

describe('copy marker at the top of the page', () => {
  it.each(CASES)('direct print, %s', (_label, printFormatCfg, expected) => {
    const doc = document.implementation.createHTMLDocument('');
    renderSingleDocument(doc, {
      dataUrl: PAGE_URL,
      orientation: 'portrait',
      printDelayMs: 0,
      printHeaderCfg: {},
      printFormatCfg,
      tokenContext: { copyMarkerText: 'KOPIA' },
    });
    expect(Array.from(doc.querySelectorAll('.odv-print-format-header'), (element) => element.textContent))
      .toEqual(expected);
  });

  it.each(CASES)('generated PDF on the main thread, %s', async (_label, printFormatCfg, expected) => {
    await createPrintPdfBlob([PAGE_URL], {
      printFormat: 'KOPIA',
      printFormatCfg: { ...printFormatCfg, watermark: { enabled: false } },
      pdfCfg: { workerEnabled: false },
    });
    expect(pdf.texts).toEqual(expected);
  });
});

it('normalizes an omitted header setting without overwriting site CSS', () => {
  const format = { headerMarker: { css: 'color:red' } };
  expect(getPrintFormatConfig({ print: { format } }).headerMarker).toEqual({ css: 'color:red', enabled: false });
  expect(getPrintFormatConfig({}).headerMarker.enabled).toBe(false);
  expect(format.headerMarker.enabled).toBeUndefined();
});
