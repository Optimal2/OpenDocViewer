// File: tests/ui/ocrWordPlacement.mjs
/**
 * Shared by the UI specs that ask where the OCR text layer puts its words: a synthetic page of
 * words drawn in the browser, each word's place remembered, and a comparison of those places
 * with the boxes of the text layer on screen.
 *
 * The comparison is by place, not by text. How well the engine reads a word depends on the
 * fonts of the machine the page was drawn on (the GitHub runner read 10 of 18 words letter for
 * letter where a Windows workstation read all 18, with the page the right way up on both), but
 * a word it misreads still gets its box where the ink is. A drawn word counts as placed when
 * some word of the layer starts within a few pixels of where it starts. The exact readings are
 * counted too, for the one thing they show: a page recognised lying on its side gives none.
 */

/** Words that a page is drawn with: three lines of four, large and bold. */
export const WORD_LINES = [
  ['Alfa', 'Bravo', 'Cesar', 'David'],
  ['Erik', 'Filip', 'Gustav', 'Helge'],
  ['Ivar', 'Johan', 'Kalle', 'Ludvig'],
];
export const WORD_PAGE = { width: 1240, height: 1754, font: 'bold 56px Arial, Helvetica, sans-serif', lineStep: 124 };
/** How far (CSS px on screen) a layer word may start from where its word is drawn. */
export const PLACED_WITHIN_PX = 8;

/**
 * Draw the page upright and remember where each word is. With `storedOrientation` the pixels
 * are stored turned, so that a viewer following that EXIF orientation shows them upright again
 * (6: stored a quarter turn left, 3: stored upside down).
 *
 * @param {import('@playwright/test').Page} page  Any page of the viewer's origin (a canvas is all it needs).
 * @param {{ type?: string, storedOrientation?: number }} [options]
 * @returns {Promise<{ bytes: Buffer, boxes: Array<{ text:string, last:boolean, x0:number, y0:number }> }>}
 *   `x0`, `y0`: the word's top left corner as fractions of the upright page. `last`: the last word of its line.
 */
export async function drawWordPage(page, { type = 'image/png', storedOrientation = 1 } = {}) {
  const drawn = await page.evaluate(({ lines, width, height, font, lineStep, type, storedOrientation }) => {
    const upright = document.createElement('canvas');
    upright.width = width;
    upright.height = height;
    const context = upright.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#111111';
    context.font = font;
    const boxes = [];
    const space = context.measureText(' ').width * 1.6;
    lines.forEach((line, lineIndex) => {
      let x = Math.round(width * 0.08);
      const baseline = Math.round(height * 0.12 + lineIndex * lineStep);
      line.forEach((word, wordIndex) => {
        const metrics = context.measureText(word);
        context.fillText(word, x, baseline);
        boxes.push({
          text: word,
          last: wordIndex === line.length - 1,
          x0: (x - metrics.actualBoundingBoxLeft) / width,
          y0: (baseline - metrics.actualBoundingBoxAscent) / height,
        });
        x += metrics.width + space;
      });
    });
    let stored = upright;
    if (storedOrientation === 6 || storedOrientation === 3) {
      stored = document.createElement('canvas');
      const turned = stored.getContext('2d');
      if (storedOrientation === 6) {
        stored.width = height;
        stored.height = width;
        turned.translate(0, width);
        turned.rotate(-Math.PI / 2);
      } else {
        stored.width = width;
        stored.height = height;
        turned.translate(width, height);
        turned.rotate(Math.PI);
      }
      turned.drawImage(upright, 0, 0);
    }
    return { dataUrl: stored.toDataURL(type, 0.92), boxes };
  }, { ...WORD_PAGE, lines: WORD_LINES, type, storedOrientation });
  return { bytes: Buffer.from(drawn.dataUrl.split(',')[1], 'base64'), boxes: drawn.boxes };
}

/**
 * Insert an EXIF segment holding only the orientation tag right after a JPEG's first marker.
 *
 * @param {Buffer} jpeg
 * @param {number} orientation  1 to 8.
 * @param {boolean} littleEndian  The byte order of the EXIF block.
 * @returns {Buffer}
 */
export function withExifOrientation(jpeg, orientation, littleEndian) {
  const tiff = littleEndian
    ? [0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00,
      0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]
    : [0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, 0x00, 0x01,
      0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00];
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), Buffer.from(tiff)]);
  const header = Buffer.from([0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 0xff]);
  return Buffer.concat([jpeg.subarray(0, 2), header, payload, jpeg.subarray(2)]);
}

/**
 * Compare the drawn words with the text layer of the page that is shown.
 *
 * @param {import('@playwright/test').Page} page  The viewer, with one page shown and its text layer mounted.
 * @param {Array<{ text:string, last:boolean, x0:number, y0:number }>} boxes  From drawWordPage.
 * @returns {Promise<{ layerWords:number, smallestFontSize:number, exact:number,
 *   words:Array<{ text:string, last:boolean, read:string, distance:number, dx:number, dy:number }> }>}
 *   Per drawn word, the layer word that starts nearest to it: what it reads and how far off it
 *   starts (CSS px on screen). `exact`: how many drawn words some layer word reads letter for letter.
 */
export function measureWordPlacement(page, boxes) {
  return page.evaluate((drawn) => {
    const pageBox = document.querySelector('.document-render-container img').getBoundingClientRect();
    const layer = Array.from(document.querySelectorAll('.ocr-text-layer-word'), (node) => {
      const box = node.getBoundingClientRect();
      return { text: node.textContent, left: box.left, top: box.top, fontSize: parseFloat(getComputedStyle(node).fontSize) };
    });
    const words = drawn.map((word) => {
      const left = pageBox.left + word.x0 * pageBox.width;
      const top = pageBox.top + word.y0 * pageBox.height;
      let nearest = { read: '', distance: Infinity, dx: Infinity, dy: Infinity };
      for (const candidate of layer) {
        const distance = Math.hypot(candidate.left - left, candidate.top - top);
        if (distance < nearest.distance) nearest = { read: candidate.text, distance, dx: candidate.left - left, dy: candidate.top - top };
      }
      return { text: word.text, last: word.last, ...nearest };
    });
    return {
      layerWords: layer.length,
      smallestFontSize: layer.length > 0 ? Math.min(...layer.map((word) => word.fontSize)) : 0,
      exact: drawn.filter((word) => layer.some((candidate) => candidate.text === word.text)).length,
      words,
    };
  }, boxes);
}

/** One line per drawn word, for a failed assertion's message. */
export function describePlacement(placement) {
  return placement.words
    .map((word) => `${word.text} -> "${word.read}" ${Number.isFinite(word.distance) ? word.distance.toFixed(1) : 'none'} px`)
    .join('; ');
}
