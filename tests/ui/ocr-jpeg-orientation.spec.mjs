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
 * - The words of the text layer start where the words are drawn on the page, in both byte
 *   orders and for a half turn too.
 * - The page is read the right way up: words come out letter for letter (lying on its side it
 *   gave none).
 *
 * The page is synthetic (tests/ui/ocrWordPlacement.mjs): drawn in the browser, turned, encoded
 * as a JPEG, and given an EXIF segment that holds nothing but the orientation tag. Places are
 * compared rather than readings, since how many words are read exactly depends on the fonts of
 * the machine.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';
import {
  describePlacement, drawWordPage, measureWordPlacement, withExifOrientation, PLACED_WITHIN_PX, WORD_PAGE,
} from './ocrWordPlacement.mjs';

const CASES = [
  { name: 'a quarter turn, little-endian EXIF', orientation: 6, littleEndian: true },
  { name: 'a quarter turn, big-endian EXIF', orientation: 6, littleEndian: false },
  { name: 'a half turn, little-endian EXIF', orientation: 3, littleEndian: true },
];

for (const { name, orientation, littleEndian } of CASES) {
  test(`a JPEG stored turned is recognised upright, its words where they are drawn: ${name}`, async ({ page }) => {
    await page.goto('/');
    const { bytes, boxes } = await drawWordPage(page, { type: 'image/jpeg', storedOrientation: orientation });
    await loadSession(page, {
      siteConfig: { ocr: { enabled: true } },
      session: { session: { id: 'ui-ocr-jpeg-orientation' }, documents: [{ documentId: 'photo', files: ['/ui-fixtures/turned.jpg'] }] },
      extraFixtures: new Map([['turned.jpg', { body: withExifOrientation(bytes, orientation, littleEndian), contentType: 'image/jpeg' }]]),
    });
    const image = page.locator('.document-render-container img').first();
    await expect(image).toBeVisible();
    await expect(page.locator('.toolbar [data-odv-ocr="status"]')).toHaveAttribute('data-ocr-state', 'done', { timeout: 120000 });
    await expect(page.locator('.ocr-text-layer')).toHaveCount(1);

    // The browser shows the page upright: taller than wide, as it was drawn.
    const shown = await image.evaluate((node) => ({ width: node.naturalWidth, height: node.naturalHeight }));
    expect(shown).toEqual({ width: WORD_PAGE.width, height: WORD_PAGE.height });

    const placement = await measureWordPlacement(page, boxes);
    const placed = placement.words.filter((word) => word.distance <= PLACED_WITHIN_PX);
    // Every drawn word has a layer word starting on it; the engine may split or drop one or two.
    // A page recognised as stored has its boxes in the turned picture's coordinates: none fits.
    expect(placed.length, describePlacement(placement)).toBeGreaterThanOrEqual(boxes.length - 2);
    // Read the right way up: lying on its side the page gave no word at all. How many come out
    // letter for letter depends on the machine's fonts, so a third is asked for, not all.
    expect(placement.exact, describePlacement(placement)).toBeGreaterThanOrEqual(Math.ceil(boxes.length / 3));
  });
}
