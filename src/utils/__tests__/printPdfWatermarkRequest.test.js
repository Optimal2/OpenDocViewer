// @vitest-environment node
// File: src/utils/__tests__/printPdfWatermarkRequest.test.js
/**
 * The watermark image comes from the web server. A generated PDF asks for it only when a copy is
 * printed and the watermark is on, so that no other PDF waits for that answer.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('jspdf', () => {
  class JsPdfMock {
    addPage() {}
    addImage() {}
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    getTextWidth(text) { return String(text).length; }
    text() {}
    output() { return new Blob(['%PDF'], { type: 'application/pdf' }); }
  }
  return { jsPDF: JsPdfMock, default: { jsPDF: JsPdfMock } };
});
vi.mock('i18next', () => ({
  default: { language: 'sv', resolvedLanguage: 'sv', options: { fallbackLng: 'en' }, t: (key) => key },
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
const COPY_IMAGE = 'https://host.example/copy.png';
const KOPIA_IMAGE = 'https://host.example/kopia.png';

const imageRequests = [];

class ImmediateImage {
  constructor() {
    this.naturalWidth = 600;
    this.naturalHeight = 800;
    this.currentSrc = '';
  }
  set src(value) {
    this.currentSrc = value;
    imageRequests.push(value);
    queueMicrotask(() => this.onload?.());
  }
  get src() { return this.currentSrc; }
}

const makeOptions = (pdfCfg, printFormat, enabled) => ({
  printFormat,
  printFormatCfg: { watermark: { enabled, mode: 'auto', assets: { copy: COPY_IMAGE, kopia: KOPIA_IMAGE } } },
  pdfCfg,
});

beforeEach(() => {
  imageRequests.length = 0;
  vi.mocked(createPdfWithWorkerDispatcher).mockClear();
  vi.stubGlobal('Image', ImmediateImage);
  vi.stubGlobal('Worker', class {});
});
afterEach(() => vi.unstubAllGlobals());

describe('the watermark image of a generated PDF', () => {
  it.each([
    ['is left out of the worker job without a copy', '', true, ''],
    ['is left out of the worker job when the watermark is off', 'KOPIA', false, ''],
    ['is part of the worker job for a copy', 'KOPIA', true, KOPIA_IMAGE],
  ])('%s', async (_name, printFormat, enabled, expected) => {
    await createPrintPdfBlob([PAGE_URL], makeOptions({ workerPageThreshold: 1 }, printFormat, enabled));

    expect(createPdfWithWorkerDispatcher).toHaveBeenCalledTimes(1);
    expect(vi.mocked(createPdfWithWorkerDispatcher).mock.calls[0][0].watermarkAssetSrc).toBe(expected);
  });

  it.each([
    ['is not requested on the main thread without a copy', '', true, [PAGE_URL]],
    ['is not requested on the main thread when the watermark is off', 'KOPIA', false, [PAGE_URL]],
    ['is requested on the main thread for a copy', 'KOPIA', true, [KOPIA_IMAGE, PAGE_URL]],
  ])('%s', async (_name, printFormat, enabled, expected) => {
    await createPrintPdfBlob([PAGE_URL], makeOptions({ workerEnabled: false }, printFormat, enabled));

    expect(imageRequests).toEqual(expected);
  });
});
