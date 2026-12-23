// File: src/utils/__tests__/printJpegOrientation.test.js
// @vitest-environment node
/**
 * Generated PDF on the main thread: a JPEG with an EXIF orientation must be embedded upright.
 * The browser reports the upright size for the image element, but jsPDF embeds the stored bytes
 * and a PDF reader ignores the tag, so the element itself cannot be handed over.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pdf = vi.hoisted(() => ({ addImage: vi.fn() }));

vi.mock('jspdf', () => {
  class JsPdfMock {
    addImage(...args) { return pdf.addImage(...args); }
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
  resolveCopyMarkerText: () => '',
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

/** The start of a JPEG file whose little-endian EXIF block holds only the orientation tag. */
function jpegDataUrl(orientation) {
  const bytes = [
    0xff, 0xd8,
    0xff, 0xe1, 0x00, 0x22,
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00,
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00,
    0xff, 0xda, 0x00, 0x02,
  ];
  return `data:image/jpeg;base64,${btoa(String.fromCharCode(...bytes))}`;
}

/** An image element that loads at once and reports the upright size, as browsers do. */
class UprightImage {
  constructor() {
    this.naturalWidth = 300;
    this.naturalHeight = 400;
    this.width = 300;
    this.height = 400;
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

beforeEach(() => {
  pdf.addImage.mockReset();
  vi.stubGlobal('Image', UprightImage);
  vi.stubGlobal('document', { createElement: () => ({
    width: 0,
    height: 0,
    getContext: () => ({ clearRect: () => {}, fillRect: () => {}, drawImage: () => {} }),
    toDataURL: (type) => `data:${type};base64,cmVkcmF3bg==`,
  }) });
});
afterEach(() => vi.unstubAllGlobals());

describe('generated PDF JPEG orientation on the main thread', () => {
  it('hands an upright JPEG to jsPDF as it is', async () => {
    await createPrintPdfBlob([jpegDataUrl(1)]);
    expect(pdf.addImage).toHaveBeenCalledTimes(1);
    expect(pdf.addImage.mock.calls[0][0]).toBeInstanceOf(UprightImage);
  });

  it.each([3, 6, 8])('hands redrawn upright pixels to jsPDF for orientation %i', async (orientation) => {
    await createPrintPdfBlob([jpegDataUrl(orientation)]);
    expect(pdf.addImage).toHaveBeenCalledTimes(1);
    expect(pdf.addImage.mock.calls[0][0]).not.toBeInstanceOf(UprightImage);
  });

  it('reads the orientation of a page image behind a blob URL', async () => {
    const bytes = Uint8Array.from(atob(jpegDataUrl(6).split(',')[1]), (char) => char.charCodeAt(0));
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => new Blob([bytes]) })));

    await createPrintPdfBlob(['blob:odv-print-image']);

    expect(pdf.addImage).toHaveBeenCalledTimes(1);
    expect(pdf.addImage.mock.calls[0].slice(0, 2)).toEqual(['data:image/jpeg;base64,cmVkcmF3bg==', 'JPEG']);
  });
});
