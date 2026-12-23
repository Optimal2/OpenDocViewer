// @vitest-environment node
// File: src/utils/__tests__/printPdfHeaderMarker.test.js
/**
 * `print.format.headerMarker` puts the copy marker at the top of the page in generated PDFs, as
 * the HTML print path does.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pdf = vi.hoisted(() => ({ text: vi.fn() }));

vi.mock('jspdf', () => {
  class JsPdfMock {
    addImage() {}
    addPage() {}
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    setFillColor() {}
    setDrawColor() {}
    rect() {}
    getTextWidth(text) { return String(text).length * 5; }
    text(...args) { pdf.text(...args); }
    output() { return new Blob(['%PDF'], { type: 'application/pdf' }); }
  }
  return { jsPDF: JsPdfMock, default: { jsPDF: JsPdfMock } };
});
vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../printTemplate.js', () => ({
  applyTemplateTokensEscaped: () => '',
  makeBaseTokenContext: () => ({}),
  makePageTokenContext: () => ({}),
  resolveCopyMarkerText: () => 'KOPIA',
}));
vi.mock('../localizedValue.js', () => ({ resolveLocalizedValue: (value) => value }));
vi.mock('../printSanitize.js', () => ({ isSafeImageSrc: () => true }));
vi.mock('../printWatermark.js', () => ({ resolveWatermarkAssetSrc: () => null }));
vi.mock('../documentLoadingConfig.js', () => ({ resolveRecommendedWorkerCount: () => 1 }));
vi.mock('../pdfWorkerDispatcher.js', () => ({
  createPdfWithWorkerDispatcher: () => null,
  resolveAutoPdfWorkerBatchSize: () => 1,
}));

import { createPrintPdfBlob } from '../printPdf.js';

class ImmediateImage {
  constructor() {
    this.naturalWidth = 600;
    this.naturalHeight = 800;
    this.width = 600;
    this.height = 800;
    this.currentSrc = '';
    this._src = '';
  }
  set src(value) {
    this._src = value;
    this.currentSrc = value;
    queueMicrotask(() => this.onload?.());
  }
  get src() { return this._src; }
}

async function printedTexts(printFormatCfg) {
  await createPrintPdfBlob(['data:image/png;base64,AA=='], {
    printFormatCfg,
    // The worker path has its own job format; this covers the main-thread path.
    pdfCfg: { workerEnabled: false },
  });
  return pdf.text.mock.calls.map(([text]) => String(text).trim());
}

beforeEach(() => {
  vi.stubGlobal('Image', ImmediateImage);
  pdf.text.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe('generated PDF header marker', () => {
  it('prints the copy marker when headerMarker is enabled and the watermark is not', async () => {
    const texts = await printedTexts({ headerMarker: { enabled: true }, watermark: { enabled: false } });
    expect(texts).toContain('KOPIA');
  });

  // Control: passes before and after the fix.
  it('prints no copy marker when both are disabled', async () => {
    const texts = await printedTexts({ headerMarker: { enabled: false }, watermark: { enabled: false } });
    expect(texts).not.toContain('KOPIA');
  });
});
