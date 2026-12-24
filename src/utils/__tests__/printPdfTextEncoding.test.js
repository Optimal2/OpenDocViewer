// @vitest-environment jsdom
// Generated PDF text: jsPDF's built-in fonts only hold the Windows-1252 characters, so text with
// any other character must not be written with one of them.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const pdf = vi.hoisted(() => ({ font: '', texts: [], images: 0 }));

vi.mock('jspdf', () => {
  class JsPdfMock {
    addFileToVFS() {}
    addFont() {}
    addPage() {}
    addImage() { pdf.images += 1; }
    setFont(name) { pdf.font = String(name).toLowerCase(); }
    setFontSize() {}
    setTextColor() {}
    getTextWidth(text) { return String(text).length; }
    text(text) { pdf.texts.push({ font: pdf.font, text: String(text) }); }
    output() { return new Blob(['%PDF'], { type: 'application/pdf' }); }
  }
  return { jsPDF: JsPdfMock, default: { jsPDF: JsPdfMock } };
});
vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../printWatermark.js', () => ({ resolveWatermarkAssetSrc: () => null }));
vi.mock('../pdfWorkerDispatcher.js', () => ({
  createPdfWithWorkerDispatcher: () => null,
  resolveAutoPdfWorkerBatchSize: () => 1,
}));

import { createPrintPdfBlob } from '../printPdf.js';

const BUILT_IN_FONTS = ['helvetica', 'times', 'courier'];
// The characters Windows-1252 has in 0x80-0x9F, outside Latin-1.
const WINDOWS_1252_EXTRA = '\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d'
  + '\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178';

function isWindows1252(text) {
  return Array.from(text).every((character) => {
    const code = character.codePointAt(0);
    return code < 0x80 || (code >= 0xa0 && code <= 0xff) || WINDOWS_1252_EXTRA.includes(character);
  });
}

class ImmediateImage {
  constructor() {
    this.naturalWidth = 32;
    this.naturalHeight = 24;
    this.currentSrc = '';
  }
  set src(value) {
    this.currentSrc = value;
    queueMicrotask(() => this.onload?.());
  }
  get src() { return this.currentSrc; }
}

beforeEach(() => {
  pdf.font = '';
  pdf.texts.length = 0;
  pdf.images = 0;
  vi.stubGlobal('Image', ImmediateImage);
});
afterEach(() => vi.unstubAllGlobals());

function printFooter(forWhom) {
  return createPrintPdfBlob(['data:image/png;base64,AA=='], {
    forWhom,
    printFooterCfg: { enabled: true, template: '{{forWhom}}' },
  });
}

it('writes Windows-1252 text as text', async () => {
  await printFooter('\u00c5sa \u00d6st');
  expect(pdf.images).toBe(1);
  expect(pdf.texts.map(({ text }) => text).join('')).toBe('\u00c5sa \u00d6st');
});

it('keeps the space between differently styled segments', async () => {
  await createPrintPdfBlob(['data:image/png;base64,AA=='], {
    printFooterCfg: { enabled: true, template: '<b>Page</b> one <i>of</i> <b>two</b>' },
  });
  expect(pdf.texts.map(({ text }) => text).join('')).toBe('Page one of two');
});

it('prints a stand-in sheet that names a page without an image', async () => {
  await createPrintPdfBlob(['data:image/png;base64,AA==', null], {
    pageContexts: [{ originalPageNumber: 4 }, { originalPageNumber: 7 }],
  });
  expect(pdf.images).toBe(1);
  expect(pdf.texts.map(({ text }) => text)).toEqual(['Page 7 could not be loaded.']);
});

/** Give jsdom a canvas that records its text, so the result does not depend on an optional package. */
function stubCanvas() {
  const drawnTexts = [];
  const context = {
    fillText: (text) => { drawnTexts.push(String(text)); },
    measureText: (text) => ({ width: String(text).length * 4 }),
  };
  const spies = [
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => context),
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => 'data:image/png;base64,AA=='),
  ];
  return { drawnTexts, restore: () => spies.forEach((spy) => spy.mockRestore()) };
}

it.each(['Test\u010di\u0107 Example', '\u0141ukasz Example', '\u0422\u0435\u0441\u0442 Example'])(
  'does not write "%s" with a built-in font that lacks its characters',
  async (forWhom) => {
    const canvas = stubCanvas();
    try {
      await printFooter(forWhom);
    } finally {
      canvas.restore();
    }
    const unreadable = pdf.texts.filter(({ font, text }) => BUILT_IN_FONTS.includes(font) && !isWindows1252(text));
    expect(unreadable).toEqual([]);
    // The word is on the page as an image beside the page image, not replaced by question marks.
    expect(canvas.drawnTexts.join('')).toContain(forWhom.split(' ')[0]);
    expect(pdf.images).toBeGreaterThan(1);
    expect(pdf.texts.map(({ text }) => text).join('').trim()).toBe('Example');
  }
);
