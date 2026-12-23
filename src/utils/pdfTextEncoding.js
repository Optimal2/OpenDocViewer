// File: src/utils/pdfTextEncoding.js
/**
 * OpenDocViewer — Text in generated PDFs.
 *
 * jsPDF's built-in fonts hold the Windows-1252 characters only; any other character comes out as
 * wrong glyphs. Words with other characters are therefore drawn with the browser's own fonts on a
 * canvas and placed as images, at the same position and size. All other text stays text.
 *
 * Shared by the main-thread backend (utils/printPdf.js) and the worker (workers/pdfWorker.js).
 * Layout must measure with `measurePdfText`, so that measured and drawn widths agree.
 */

/** Characters of Windows-1252 in 0x80-0x9F. The rest of the encoding equals Latin-1. */
const WINDOWS_1252_EXTRA = new Set(
  '\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d'
  + '\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178'
);

const TEXT_IMAGE_FONT_FAMILY = 'Helvetica, Arial, "Liberation Sans", sans-serif';
/** Pixels per point: about 290 dpi. */
const TEXT_IMAGE_SCALE = 4;
const TEXT_IMAGE_MAX_WIDTH_PX = 4096;
// Room around the text in em, for diacritics, descenders and slanted letters.
const TEXT_IMAGE_ASCENT_EM = 1.15;
const TEXT_IMAGE_DESCENT_EM = 0.4;
const TEXT_IMAGE_SIDE_EM = 0.15;

/**
 * @typedef {Object} PdfTextState
 * @property {(*|undefined)} context        Measuring context; null when no canvas is available.
 * @property {Map<string, Object>} images   Text images already drawn for this PDF.
 * @property {boolean} warned
 */

/** @type {WeakMap<Object, PdfTextState>} */
const stateByPdf = new WeakMap();

/**
 * @param {*} pdf
 * @returns {PdfTextState}
 */
function getState(pdf) {
  let state = stateByPdf.get(pdf);
  if (!state) {
    state = { context: undefined, images: new Map(), warned: false };
    stateByPdf.set(pdf, state);
  }
  return state;
}

/**
 * @param {string} character
 * @returns {boolean}
 */
function isBuiltInCharacter(character) {
  const code = character.codePointAt(0);
  return code < 0x80 || (code >= 0xa0 && code <= 0xff) || WINDOWS_1252_EXTRA.has(character);
}

/**
 * @param {string} text
 * @returns {boolean} True when jsPDF's built-in fonts have every character of the text.
 */
export function fitsBuiltInPdfFont(text) {
  return Array.from(String(text ?? '')).every(isBuiltInCharacter);
}

/**
 * Split text into runs of whole words that fit the built-in fonts, and runs that do not.
 * @param {string} text
 * @returns {Array<{ text:string, builtIn:boolean }>}
 */
function splitTextRuns(text) {
  // Composed characters first: a letter with a separate accent often has a Windows-1252 form.
  const composed = String(text ?? '').normalize('NFC');
  if (!composed) return [];
  if (fitsBuiltInPdfFont(composed)) return [{ text: composed, builtIn: true }];
  const runs = [];
  for (const word of composed.match(/\S+\s*|\s+/g) || []) {
    const builtIn = fitsBuiltInPdfFont(word);
    const last = runs[runs.length - 1];
    if (last && last.builtIn === builtIn) last.text += word;
    else runs.push({ text: word, builtIn });
  }
  return runs;
}

/**
 * @param {string} text
 * @returns {string}
 */
function replaceMissingCharacters(text) {
  return Array.from(text, (character) => (isBuiltInCharacter(character) ? character : '?')).join('');
}

/**
 * @param {number} width
 * @param {number} height
 * @returns {*} A canvas, or null when the runtime has none.
 */
function createCanvas(width, height) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  return typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(width, height) : null;
}

/**
 * @param {PdfTextState} state
 * @returns {*} The measuring context, or null.
 */
function getMeasuringContext(state) {
  if (state.context === undefined) {
    try {
      state.context = createCanvas(1, 1)?.getContext?.('2d') || null;
    } catch {
      state.context = null;
    }
  }
  return state.context;
}

/**
 * @param {string} style jsPDF font style: normal, bold, italic or bolditalic.
 * @param {number} sizePx
 * @returns {string}
 */
function canvasFont(style, sizePx) {
  const slant = style.includes('italic') ? 'italic' : 'normal';
  const weight = style.includes('bold') ? 'bold' : 'normal';
  return `${slant} ${weight} ${sizePx}px ${TEXT_IMAGE_FONT_FAMILY}`;
}

/**
 * @param {*} pdf
 * @param {string} text
 * @param {string} style
 * @param {number} fontSize
 * @returns {number}
 */
function measureBuiltInText(pdf, text, style, fontSize) {
  pdf.setFont('helvetica', style);
  pdf.setFontSize(fontSize);
  return pdf.getTextWidth(text);
}

/**
 * @param {*} pdf
 * @param {{ text:string, builtIn:boolean }} run
 * @param {string} style
 * @param {number} fontSize
 * @returns {number}
 */
function measureRun(pdf, run, style, fontSize) {
  if (run.builtIn) return measureBuiltInText(pdf, run.text, style, fontSize);
  const context = getMeasuringContext(getState(pdf));
  if (!context) return measureBuiltInText(pdf, replaceMissingCharacters(run.text), style, fontSize);
  context.font = canvasFont(style, fontSize * TEXT_IMAGE_SCALE);
  return context.measureText(run.text).width / TEXT_IMAGE_SCALE;
}

/**
 * Width of a text as `drawPdfText` draws it.
 * @param {*} pdf
 * @param {string} text
 * @param {string} style jsPDF font style.
 * @param {number} fontSize Size in points.
 * @returns {number} Width in points.
 */
export function measurePdfText(pdf, text, style, fontSize) {
  return splitTextRuns(text).reduce((sum, run) => sum + measureRun(pdf, run, style, fontSize), 0);
}

/**
 * Draw one run on a canvas.
 * @param {string} text
 * @param {string} style
 * @param {number} fontSize
 * @param {Array<number>} color
 * @param {number} textWidth Measured width in points.
 * @returns {Promise<{ data:(string|Uint8Array), width:number, height:number }>} PNG and its size in points.
 */
async function createTextImage(text, style, fontSize, color, textWidth) {
  const width = textWidth + (2 * TEXT_IMAGE_SIDE_EM * fontSize);
  const height = (TEXT_IMAGE_ASCENT_EM + TEXT_IMAGE_DESCENT_EM) * fontSize;
  const scale = Math.min(TEXT_IMAGE_SCALE, TEXT_IMAGE_MAX_WIDTH_PX / width);
  const canvas = createCanvas(Math.max(1, Math.ceil(width * scale)), Math.max(1, Math.ceil(height * scale)));
  const context = canvas?.getContext?.('2d');
  if (!context) throw new Error('No canvas is available for PDF text');
  context.font = canvasFont(style, fontSize * scale);
  context.textBaseline = 'alphabetic';
  context.fillStyle = `rgb(${color.join(',')})`;
  context.fillText(text, TEXT_IMAGE_SIDE_EM * fontSize * scale, TEXT_IMAGE_ASCENT_EM * fontSize * scale);
  const data = typeof canvas.toDataURL === 'function'
    ? canvas.toDataURL('image/png')
    : new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer());
  // The canvas is a whole number of pixels, so the placed size follows the canvas.
  return { data, width: canvas.width / scale, height: canvas.height / scale };
}

/**
 * Draw one line of text with its baseline at `y`.
 * @param {*} pdf
 * @param {Object} options
 * @param {string} options.text
 * @param {number} options.x Left edge, or the centre when `align` is 'center'.
 * @param {number} options.y
 * @param {string} options.style jsPDF font style.
 * @param {number} options.fontSize Size in points.
 * @param {Array<number>} options.color RGB, 0-255.
 * @param {('left'|'center')=} options.align
 * @param {(function(string, Object): void)=} options.warn Receives a log line; the text itself is never in it.
 * @returns {Promise<number>} The drawn width in points.
 */
export async function drawPdfText(pdf, { text, x, y, style, fontSize, color, align = 'left', warn }) {
  const state = getState(pdf);
  const runs = splitTextRuns(text).map((run) => ({ ...run, width: measureRun(pdf, run, style, fontSize) }));
  const total = runs.reduce((sum, run) => sum + run.width, 0);
  let cursor = align === 'center' ? x - (total / 2) : x;

  for (const run of runs) {
    let written = run.text;
    if (!run.builtIn) {
      try {
        const key = JSON.stringify([run.text, style, fontSize, color]);
        let image = state.images.get(key);
        if (!image) {
          if (!getMeasuringContext(state)) throw new Error('No canvas is available for PDF text');
          image = await createTextImage(run.text, style, fontSize, color, run.width);
          state.images.set(key, image);
        }
        pdf.addImage(
          image.data,
          'PNG',
          cursor - (TEXT_IMAGE_SIDE_EM * fontSize),
          y - (TEXT_IMAGE_ASCENT_EM * fontSize),
          image.width,
          image.height,
          undefined,
          'FAST'
        );
        written = '';
      } catch (error) {
        if (!state.warned) {
          state.warned = true;
          warn?.('PDF text outside Windows-1252 could not be drawn as an image; the characters are replaced', {
            error: String(error?.message || error),
          });
        }
        written = replaceMissingCharacters(run.text);
      }
    }
    if (written) {
      pdf.setFont('helvetica', style);
      pdf.setFontSize(fontSize);
      pdf.setTextColor(...color);
      pdf.text(written, cursor, y);
    }
    cursor += run.width;
  }
  return total;
}

/**
 * Write the copy marker centred at the top of the page box, in bold on a white field so that it can
 * be read on a dark page. A long text is shrunk to fit on one line.
 * @param {*} pdf
 * @param {string} text
 * @param {{ x:number, y:number, width:number }} box
 * @param {(function(string, Object): void)=} warn
 * @returns {Promise<void>}
 */
export async function drawPdfHeaderMarker(pdf, text, box, warn) {
  const preferredSize = 18;
  const padding = 4;
  const naturalWidth = measurePdfText(pdf, text, 'bold', preferredSize);
  const available = Math.max(1, box.width * 0.9);
  const shrink = naturalWidth > available ? available / naturalWidth : 1;
  const fontSize = preferredSize * shrink;
  const width = naturalWidth * shrink;
  const center = box.x + (box.width / 2);
  pdf.setFillColor(255, 255, 255);
  pdf.rect(center - (width / 2) - padding, box.y, width + (2 * padding), (fontSize * 1.2) + (2 * padding), 'F');
  await drawPdfText(pdf, {
    text,
    x: center,
    y: box.y + padding + fontSize,
    style: 'bold',
    fontSize,
    color: [0, 0, 0],
    align: 'center',
    warn,
  });
}

/**
 * Write the text of a stand-in sheet in the middle of the page box, shrunk to fit on one line.
 * @param {*} pdf
 * @param {string} text
 * @param {{ x:number, y:number, width:number, height:number }} box
 * @param {(function(string, Object): void)=} warn
 * @returns {Promise<void>}
 */
export async function drawUnavailablePdfPage(pdf, text, box, warn) {
  const preferredSize = 16;
  const naturalWidth = measurePdfText(pdf, text, 'normal', preferredSize);
  const available = Math.max(1, box.width * 0.9);
  const fontSize = naturalWidth > available ? preferredSize * (available / naturalWidth) : preferredSize;
  await drawPdfText(pdf, {
    text,
    x: box.x + (box.width / 2),
    y: box.y + (box.height / 2),
    style: 'normal',
    fontSize,
    color: [0, 0, 0],
    align: 'center',
    warn,
  });
}
