// @vitest-environment jsdom
// File: src/utils/__tests__/printFailedSurface.test.js
/**
 * A page that failed to load and is printed as the active page or in a comparison keeps its
 * position: direct print and PDF hand on `null` for it, which prints the stand-in sheet. A page
 * that is still loading is an error, not a stand-in sheet.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pdf = vi.hoisted(() => ({ addImage: vi.fn(), addPage: vi.fn() }));

vi.mock('jspdf', () => {
  class JsPdfMock {
    addImage(...args) { pdf.addImage(...args); }
    addPage(...args) { pdf.addPage(...args); }
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    setFillColor() {}
    setDrawColor() {}
    rect() {}
    getTextWidth(text) { return String(text).length * 5; }
    text() {}
    output() { return new Blob(['%PDF'], { type: 'application/pdf' }); }
  }
  return { jsPDF: JsPdfMock, default: { jsPDF: JsPdfMock } };
});
vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../printDom.js', () => ({ renderSingleDocument: vi.fn(), renderMultiDocument: vi.fn() }));

import { handlePrint, handlePrintCurrentComparison } from '../printCore.js';
import { renderMultiDocument } from '../printDom.js';
import { createPrintPdfBlob, handlePdfCurrent, handlePdfCurrentComparison } from '../printPdf.js';

const PAGE_URL = 'data:image/png;base64,AA==';
const OTHER_URL = 'data:image/png;base64,AAAA';
const BROKEN_URL = 'data:image/png;base64,BB==';

/** Images load at once, except the broken one. */
class ImmediateImage {
  constructor() {
    this.naturalWidth = 600;
    this.naturalHeight = 800;
    this.currentSrc = '';
  }
  set src(value) {
    this.currentSrc = value;
    queueMicrotask(() => (value === BROKEN_URL ? this.onerror?.() : this.onload?.()));
  }
  get src() { return this.currentSrc; }
}

function loadedPage() {
  const img = document.createElement('img');
  Object.defineProperty(img, 'currentSrc', { value: PAGE_URL });
  return { current: { getPrintableSurface: () => img, isPageUnavailable: () => false } };
}
const failedPage = () => ({ current: { getPrintableSurface: () => null, isPageUnavailable: () => true } });
const loadingPage = () => ({ current: { getPrintableSurface: () => null, isPageUnavailable: () => false } });
const contexts = (...numbers) => numbers.map((originalPageNumber) => ({ originalPageNumber }));
const pdfOptions = (extra) => ({ deferOutput: true, pdfCfg: { workerEnabled: false }, ...extra });

beforeEach(() => {
  vi.stubGlobal('Image', ImmediateImage);
  vi.mocked(renderMultiDocument).mockClear();
  pdf.addImage.mockClear();
  pdf.addPage.mockClear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('a failed page in direct print', () => {
  it('is handed on without an image when it is the active page', () => {
    handlePrint(failedPage(), { pageContexts: contexts(2) });
    const options = vi.mocked(renderMultiDocument).mock.calls[0][1];
    expect(options.dataUrls).toEqual([null]);
    expect(options.pageContexts).toEqual(contexts(2));
  });

  it('keeps its position beside the healthy page of a comparison', () => {
    handlePrintCurrentComparison(failedPage(), loadedPage(), { pageContexts: contexts(2, 1) });
    const options = vi.mocked(renderMultiDocument).mock.calls[0][1];
    expect(options.dataUrls).toEqual([null, PAGE_URL]);
    expect(options.pageContexts).toEqual(contexts(2, 1));
  });

  it('is an error while the page is only loading', () => {
    expect(() => handlePrint(loadingPage())).toThrow();
    expect(() => handlePrintCurrentComparison(loadedPage(), loadingPage())).toThrow();
  });
});

describe('a failed page in the generated PDF', () => {
  it('gives a stand-in sheet when it is the active page', async () => {
    const onUnavailablePage = vi.fn();
    const blob = await handlePdfCurrent(failedPage(), pdfOptions({ pageContexts: contexts(2), onUnavailablePage }));
    expect(blob).toBeInstanceOf(Blob);
    expect(onUnavailablePage.mock.calls).toEqual([[2]]);
    expect(pdf.addImage).not.toHaveBeenCalled();
  });

  it('keeps its position beside the healthy page of a comparison', async () => {
    const onUnavailablePage = vi.fn();
    await handlePdfCurrentComparison(loadedPage(), failedPage(), pdfOptions({ pageContexts: contexts(1, 2), onUnavailablePage }));
    expect(onUnavailablePage.mock.calls).toEqual([[2]]);
    expect(pdf.addImage).toHaveBeenCalledTimes(1);
    expect(pdf.addPage).toHaveBeenCalledTimes(1);
  });

  it('is an error while the page is only loading', async () => {
    await expect(handlePdfCurrent(loadingPage(), pdfOptions({}))).rejects.toThrow();
    await expect(handlePdfCurrentComparison(loadedPage(), loadingPage(), pdfOptions({}))).rejects.toThrow();
  });

  it('gets a stand-in sheet when only its image cannot be decoded', async () => {
    const onUnavailablePage = vi.fn();
    await createPrintPdfBlob([PAGE_URL, BROKEN_URL, OTHER_URL], pdfOptions({ pageContexts: contexts(4, 5, 6), onUnavailablePage }));
    expect(onUnavailablePage.mock.calls).toEqual([[5]]);
    expect(pdf.addImage).toHaveBeenCalledTimes(2);
    expect(pdf.addPage).toHaveBeenCalledTimes(2);
  });

  it('fails when no image at all can be decoded', async () => {
    await expect(createPrintPdfBlob([BROKEN_URL, BROKEN_URL], pdfOptions({}))).rejects.toThrow();
  });
});
