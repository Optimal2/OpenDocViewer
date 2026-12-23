// File: src/workers/pdfWorkerPageOutput.test.js
// @vitest-environment node
/**
 * What the PDF worker hands to jsPDF: a JPEG with an EXIF orientation is embedded upright (a PDF
 * reader ignores the tag), and text the built-in fonts cannot encode is not drawn with them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pdf = vi.hoisted(() => ({ font: '', texts: [], images: [] }));

vi.mock('jspdf', () => {
  class JsPdfMock {
    setFont(name) { pdf.font = name; }
    setFontSize() {}
    setTextColor() {}
    setFillColor() {}
    rect() {}
    addFileToVFS() {}
    addFont() {}
    getTextWidth(text) { return String(text).length * 4; }
    text(text) { pdf.texts.push({ font: pdf.font, text: String(text) }); }
    addImage(data, format, x, y, width, height) { pdf.images.push({ data, format, width, height }); }
    output() { return new Blob(['%PDF'], { type: 'application/pdf' }); }
  }
  return { jsPDF: JsPdfMock, default: { jsPDF: JsPdfMock } };
});

const SOURCE_DATA_URL = 'data:image/jpeg;base64,c291cmNl';

/** The start of a JPEG file whose little-endian EXIF block holds only the orientation tag. */
function jpegWithOrientation(orientation) {
  return new Blob([new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe1, 0x00, 0x22,
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00,
    0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00,
    0xff, 0xda, 0x00, 0x02,
  ])], { type: 'image/jpeg' });
}

const worker = { postMessage: vi.fn() };
let sourceBlob;
/** The upright size, which is what createImageBitmap reports for a tagged JPEG. */
let bitmapSize;

beforeEach(async () => {
  pdf.font = '';
  pdf.texts.length = 0;
  pdf.images.length = 0;
  worker.postMessage.mockClear();
  sourceBlob = jpegWithOrientation(1);
  bitmapSize = { width: 400, height: 300 };
  worker.FileReaderSync = class {
    readAsDataURL(blob) {
      return blob === sourceBlob ? SOURCE_DATA_URL : `data:${blob.type};base64,cmVkcmF3bg==`;
    }
  };
  vi.stubGlobal('self', worker);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => sourceBlob })));
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ ...bitmapSize, close: () => {} })));
  vi.stubGlobal('OffscreenCanvas', class {
    constructor(width, height) { this.width = width; this.height = height; }
    getContext() {
      return {
        clearRect: () => {},
        fillRect: () => {},
        drawImage: () => {},
        fillText: () => {},
        measureText: (text) => ({ width: String(text).length * 4 }),
      };
    }
    async convertToBlob({ type } = {}) { return new Blob(['redrawn'], { type: type || 'image/png' }); }
  });
  await import('./pdfWorker.js');
});
afterEach(() => vi.unstubAllGlobals());

async function runJob(pagePlan = {}, jobOptions = {}) {
  await worker.onmessage({ data: { type: 'createPdf', job: {
    urls: ['blob:odv-print-image'],
    sourceFormats: [],
    pagePlans: [pagePlan],
    pdfCfg: {},
    workerPlan: { imageLoadConcurrency: 1 },
    ...jobOptions,
  } } });
  const messages = worker.postMessage.mock.calls.map(([message]) => message);
  expect(messages.filter((message) => message.type === 'error')).toEqual([]);
}

/** The characters above U+00FF that Windows-1252, the encoding of the built-in fonts, has. */
const WINDOWS_1252_EXTRAS = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const fitsBuiltInFont = (text) => Array.from(text)
  .every((char) => char.codePointAt(0) <= 0xff || WINDOWS_1252_EXTRAS.includes(char));

describe('PDF worker JPEG orientation', () => {
  it('embeds an upright JPEG as it is', async () => {
    await runJob();
    expect(pdf.images).toHaveLength(1);
    expect(pdf.images[0].data).toBe(SOURCE_DATA_URL);
  });

  it.each([
    [3, 400, 300],
    [6, 300, 400],
    [8, 300, 400],
  ])('embeds redrawn upright pixels for orientation %i', async (orientation, width, height) => {
    sourceBlob = jpegWithOrientation(orientation);
    bitmapSize = { width, height };

    await runJob();

    expect(pdf.images).toHaveLength(1);
    expect(pdf.images[0].width / pdf.images[0].height).toBeCloseTo(width / height, 5);
    // The stored bytes hold the picture turned; a PDF reader does not follow the tag.
    expect(pdf.images[0].data).not.toBe(SOURCE_DATA_URL);
  });
});

describe('PDF worker header marker', () => {
  it.each([
    [true, ['KOPIA']],
    [false, []],
  ])('headerMarkerEnabled %s with the watermark off draws %j', async (headerMarkerEnabled, expected) => {
    await runJob({ copyText: 'KOPIA' }, { headerMarkerEnabled, watermarkEnabled: false });
    expect(pdf.texts.map(({ text }) => text)).toEqual(expected);
  });
});

describe('PDF worker header text', () => {
  it('draws Swedish text as text', async () => {
    await runJob({ headerLines: [[{ text: 'Utskriven för: Åsa Öberg' }]] });
    expect(pdf.texts.map(({ text }) => text).join('')).toBe('Utskriven för: Åsa Öberg');
  });

  it('does not draw characters outside the built-in font encoding with the built-in font', async () => {
    await runJob({ headerLines: [[{ text: 'For: Żółw Łąka' }]] });

    expect(pdf.texts.filter(({ font, text }) => font === 'helvetica' && !fitsBuiltInFont(text))).toEqual([]);
    // The words are still on the page: as text in another font, or as an image beside the page image.
    const otherFontTexts = pdf.texts.filter(({ font }) => font !== 'helvetica');
    expect(otherFontTexts.length + pdf.images.length - 1).toBeGreaterThan(0);
  });
});
