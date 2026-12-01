// File: tests/ui/ocr-jpeg-orientation.spec.mjs
/**
 * A JPEG whose pixels are stored turned, with an EXIF tag saying how to show them (a photo from
 * a phone), recognised end to end in a real browser with `ocr.enabled: true`.
 *
 * The browser shows such a page upright. The engine decodes the file itself, and tesseract.js
 * follows the tag only when the EXIF block is big-endian: a little-endian block had the page
 * recognised lying on its side, so the text was nonsense and its boxes lay in the stored
 * picture's coordinates over an upright page. src/ocr/prepareImageCore.js now hands the engine
 * an upright copy whenever the file carries an orientation other than 1.
 * - The words drawn on the page are recognised, in both byte orders and for a half turn too.
 * - Each word of the text layer lies where the word is drawn on the page.
 *
 * The page is synthetic: drawn in the browser, turned, encoded as a JPEG, and given an EXIF
 * segment that holds nothing but the orientation tag.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';

const LINES = [
  ['Alfa', 'Bravo', 'Cesar', 'David', 'Erik', 'Filip'],
  ['Gustav', 'Helge', 'Ivar', 'Johan', 'Kalle', 'Ludvig'],
  ['Martin', 'Niklas', 'Olof', 'Petter', 'Rudolf', 'Sigurd'],
];
const PAGE = { width: 1240, height: 1754, fontPx: 40 };

/**
 * Draw the page upright, remember where each word is, and store the pixels turned so that the
 * given EXIF orientation shows them upright again (6: a quarter turn right, 3: a half turn).
 * @param {import('@playwright/test').Page} page
 * @param {number} orientation
 * @returns {Promise<{ jpeg:Buffer, boxes:Array<{ text:string, x0:number, x1:number, y0:number, y1:number }> }>}
 *   The boxes are fractions of the upright page.
 */
async function drawTurnedPage(page, orientation) {
  const drawn = await page.evaluate(({ lines, width, height, fontPx, orientation }) => {
    const upright = document.createElement('canvas');
    upright.width = width;
    upright.height = height;
    const context = upright.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#111111';
    context.font = `${fontPx}px Arial, Helvetica, sans-serif`;
    const boxes = [];
    const space = context.measureText(' ').width * 1.6;
    lines.forEach((line, lineIndex) => {
      let x = Math.round(width * 0.08);
      const baseline = Math.round(height * 0.12 + lineIndex * fontPx * 2.2);
      for (const word of line) {
        const metrics = context.measureText(word);
        context.fillText(word, x, baseline);
        boxes.push({
          text: word,
          x0: (x - metrics.actualBoundingBoxLeft) / width,
          x1: (x + metrics.actualBoundingBoxRight) / width,
          y0: (baseline - metrics.actualBoundingBoxAscent) / height,
          y1: (baseline + metrics.actualBoundingBoxDescent) / height,
        });
        x += metrics.width + space;
      }
    });
    const stored = document.createElement('canvas');
    const turned = stored.getContext('2d');
    if (orientation === 6) {
      // Shown after a quarter turn right, so stored after a quarter turn left.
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
    return { dataUrl: stored.toDataURL('image/jpeg', 0.92), boxes };
  }, { ...PAGE, lines: LINES, orientation });
  return { jpeg: Buffer.from(drawn.dataUrl.split(',')[1], 'base64'), boxes: drawn.boxes };
}

/**
 * Insert an EXIF segment holding only the orientation tag right after the JPEG's first marker.
 * @param {Buffer} jpeg
 * @param {number} orientation
 * @param {boolean} littleEndian
 * @returns {Buffer}
 */
function withExifOrientation(jpeg, orientation, littleEndian) {
  const tiff = littleEndian
    ? [0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00,
      0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, orientation, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]
    : [0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, 0x00, 0x01,
      0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00];
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), Buffer.from(tiff)]);
  const header = Buffer.from([0xff, 0xe1, (payload.length + 2) >> 8, (payload.length + 2) & 0xff]);
  return Buffer.concat([jpeg.subarray(0, 2), header, payload, jpeg.subarray(2)]);
}

const CASES = [
  { name: 'a quarter turn, little-endian EXIF', orientation: 6, littleEndian: true },
  { name: 'a quarter turn, big-endian EXIF', orientation: 6, littleEndian: false },
  { name: 'a half turn, little-endian EXIF', orientation: 3, littleEndian: true },
];

for (const { name, orientation, littleEndian } of CASES) {
  test(`a JPEG stored turned is recognised upright, its words where they are drawn: ${name}`, async ({ page }) => {
    await page.goto('/');
    const { jpeg, boxes } = await drawTurnedPage(page, orientation);
    await loadSession(page, {
      siteConfig: { ocr: { enabled: true } },
      session: { session: { id: 'ui-ocr-jpeg-orientation' }, documents: [{ documentId: 'photo', files: ['/ui-fixtures/turned.jpg'] }] },
      extraFixtures: new Map([['turned.jpg', { body: withExifOrientation(jpeg, orientation, littleEndian), contentType: 'image/jpeg' }]]),
    });
    const image = page.locator('.document-render-container img').first();
    await expect(image).toBeVisible();
    await expect(page.locator('.toolbar [data-odv-ocr="status"]')).toHaveAttribute('data-ocr-state', 'done', { timeout: 120000 });
    const layer = page.locator('.ocr-text-layer');
    await expect(layer).toHaveCount(1);

    // The browser shows the page upright: taller than wide, as it was drawn.
    const shown = await image.evaluate((node) => ({ width: node.naturalWidth, height: node.naturalHeight }));
    expect(shown).toEqual({ width: PAGE.width, height: PAGE.height });

    const placed = await page.evaluate((drawn) => {
      const pageBox = document.querySelector('.document-render-container img').getBoundingClientRect();
      const words = Array.from(document.querySelectorAll('.ocr-text-layer-word'), (node) => {
        const box = node.getBoundingClientRect();
        return { text: node.textContent, left: box.left, top: box.top };
      });
      return drawn.map((word) => {
        const hit = words.find((candidate) => candidate.text === word.text);
        if (!hit) return { text: word.text, found: false };
        return {
          text: word.text,
          found: true,
          dx: hit.left - (pageBox.left + word.x0 * pageBox.width),
          dy: hit.top - (pageBox.top + word.y0 * pageBox.height),
        };
      });
    }, boxes);

    // Read lying on its side the page gave none of the words. The engine may still miss one.
    const found = placed.filter((word) => word.found);
    expect(found.length, `words recognised: ${found.map((word) => word.text).join(' ')}`).toBeGreaterThanOrEqual(boxes.length - 2);
    for (const word of found) {
      // The engine's box and the drawn glyphs differ by a pixel or two; a misplaced layer by hundreds.
      expect(Math.abs(word.dx), `${word.text}: horizontal distance from where it is drawn`).toBeLessThanOrEqual(6);
      expect(Math.abs(word.dy), `${word.text}: vertical distance from where it is drawn`).toBeLessThanOrEqual(6);
    }
  });
}
