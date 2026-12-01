// File: tests/ui/ocr-minimum-font-size.spec.mjs
/**
 * The OCR text layer in a browser whose user has set a minimum font size, end to end with
 * `ocr.enabled: true`.
 *
 * The layer fits each invisible word to its box: the word's width is measured on a canvas, which
 * measures at the font size asked for, and laid out by the browser, which raises a font size
 * below the user's minimum. A raised word is wider than measured, and the error adds up along
 * the line: the first word in place, the last one far to the right of its box (33 to 83 px on
 * this page at a minimum of 12 px). The layer now lays its frame out enlarged, so that no font
 * size is below the minimum, and scales the frame back with a transform
 * (src/utils/ocrTextLayout.js, ocrLayoutScale; src/components/OcrTextLayer.jsx).
 * - Every word of the text layer lies where the word is drawn, the last word of a line too.
 * - No word of the layer is laid out below the minimum, and the frame says it is enlarged.
 *
 * The browser of this file is started with the setting, so the file has a worker of its own.
 * The page is synthetic: small text (about 10 pt at 100 dpi) drawn in the browser.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';

const MINIMUM_FONT_SIZE = 16;
test.use({ launchOptions: { args: [`--blink-settings=minimumFontSize=${MINIMUM_FONT_SIZE},minimumLogicalFontSize=${MINIMUM_FONT_SIZE}`] } });

const LINES = [
  ['Alfa', 'Bravo', 'Cesar', 'David', 'Erik', 'Filip', 'Gustav', 'Helge'],
  ['Ivar', 'Johan', 'Kalle', 'Ludvig', 'Martin', 'Niklas', 'Olof', 'Petter'],
  ['som', 'en', 'var', 'nu', 'man', 'oss', 'emma', 'anna'],
  ['Greta', 'Hilda', 'Ingrid', 'Julia', 'Karin', 'Lovisa', 'Maria', 'Nora'],
];
const PAGE = { width: 827, height: 1169, fontPx: 14 };

/**
 * Draw the page and return its PNG bytes and where each word is, as fractions of the page.
 * @param {import('@playwright/test').Page} page
 */
async function drawSmallTextPage(page) {
  const drawn = await page.evaluate(({ lines, width, height, fontPx }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#111111';
    context.font = `${fontPx}px Arial, Helvetica, sans-serif`;
    const boxes = [];
    const space = context.measureText(' ').width * 1.6;
    lines.forEach((line, lineIndex) => {
      let x = Math.round(width * 0.08);
      const baseline = Math.round(height * 0.12 + lineIndex * fontPx * 2.2);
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
    return { dataUrl: canvas.toDataURL('image/png'), boxes };
  }, { ...PAGE, lines: LINES });
  return { png: Buffer.from(drawn.dataUrl.split(',')[1], 'base64'), boxes: drawn.boxes };
}

test('with a minimum font size set in the browser, the words of the text layer stay on their boxes along the whole line', async ({ page }) => {
  await page.goto('/');
  // The setting is in force: a 1 px line of text is laid out at the minimum.
  const enforced = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;font-size:1px;line-height:1';
    probe.textContent = 'X';
    document.body.appendChild(probe);
    const height = probe.getBoundingClientRect().height;
    probe.remove();
    return height;
  });
  expect(enforced).toBe(MINIMUM_FONT_SIZE);

  const { png, boxes } = await drawSmallTextPage(page);
  await loadSession(page, {
    siteConfig: { ocr: { enabled: true } },
    session: { session: { id: 'ui-ocr-minimum-font-size' }, documents: [{ documentId: 'scan', files: ['/ui-fixtures/small-text.png'] }] },
    extraFixtures: new Map([['small-text.png', { body: png, contentType: 'image/png' }]]),
  });
  await expect(page.locator('.document-render-container img').first()).toBeVisible();
  await expect(page.locator('.toolbar [data-odv-ocr="status"]')).toHaveAttribute('data-ocr-state', 'done', { timeout: 120000 });
  const layer = page.locator('.ocr-text-layer');
  await expect(layer).toHaveCount(1);

  // The words are about 8 to 13 px high on this page, under the minimum: the frame is enlarged.
  const scale = Number(await layer.locator('.ocr-text-layer-frame').getAttribute('data-layout-scale'));
  expect(scale).toBeGreaterThan(1);

  const placed = await page.evaluate((drawn) => {
    const pageBox = document.querySelector('.document-render-container img').getBoundingClientRect();
    const words = Array.from(document.querySelectorAll('.ocr-text-layer-word'), (node) => {
      const box = node.getBoundingClientRect();
      return { text: node.textContent, left: box.left, top: box.top, fontSize: parseFloat(getComputedStyle(node).fontSize) };
    });
    return {
      smallestFontSize: Math.min(...words.map((word) => word.fontSize)),
      words: drawn.map((word) => {
        const hit = words.find((candidate) => candidate.text === word.text);
        if (!hit) return { text: word.text, last: word.last, found: false };
        return {
          text: word.text,
          last: word.last,
          found: true,
          dx: hit.left - (pageBox.left + word.x0 * pageBox.width),
          dy: hit.top - (pageBox.top + word.y0 * pageBox.height),
        };
      }),
    };
  }, boxes);

  // No font size of the layer is one the browser has to raise.
  expect(placed.smallestFontSize).toBeGreaterThanOrEqual(MINIMUM_FONT_SIZE);
  const found = placed.words.filter((word) => word.found);
  expect(found.length, `words recognised: ${found.map((word) => word.text).join(' ')}`).toBeGreaterThanOrEqual(boxes.length - 3);
  // The drift showed at the end of a line: at least three of the four last words must be there to tell.
  expect(found.filter((word) => word.last).length).toBeGreaterThanOrEqual(3);
  for (const word of found) {
    expect(Math.abs(word.dx), `${word.text}: horizontal distance from where it is drawn`).toBeLessThanOrEqual(6);
    expect(Math.abs(word.dy), `${word.text}: vertical distance from where it is drawn`).toBeLessThanOrEqual(6);
  }
});
