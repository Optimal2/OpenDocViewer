// File: tests/ui/ocr-minimum-font-size.spec.mjs
/**
 * The OCR text layer in a browser whose user has set a minimum font size, end to end with
 * `ocr.enabled: true`.
 *
 * The layer fits each invisible word to its box: the word's width is measured on a canvas, which
 * measures at the font size asked for, and laid out by the browser, which raises a font size
 * below the user's minimum. A raised word is wider than measured, and the error adds up along
 * the line: the first word in place, the last one far to the right of its box (33 to 83 px on
 * a page of small text at a minimum of 12 px). The layer now lays its frame out enlarged, so
 * that no font size is below the minimum, and scales the frame back with a transform
 * (src/utils/ocrTextLayout.js, ocrLayoutScale; src/components/OcrTextLayer.jsx).
 * - Every word of the text layer starts where the word is drawn, the last word of a line too.
 * - No word of the layer is laid out below the minimum, and the frame says it is enlarged.
 *
 * The browser of this file is started with the setting, so the file has a worker of its own.
 * The page is synthetic (tests/ui/ocrWordPlacement.mjs) and its text is large, so that the
 * recognition does not hang on small print; the minimum is set above the height of every word
 * instead (72 px, more than a browser's settings offer), which raises every font size of the
 * layer the way a minimum of 12 px raises those of a page of small text. Places are compared
 * rather than readings, since how many words are read exactly depends on the machine's fonts.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';
import { describePlacement, drawWordPage, measureWordPlacement, PLACED_WITHIN_PX } from './ocrWordPlacement.mjs';

const MINIMUM_FONT_SIZE = 72;
test.use({ launchOptions: { args: [`--blink-settings=minimumFontSize=${MINIMUM_FONT_SIZE},minimumLogicalFontSize=${MINIMUM_FONT_SIZE}`] } });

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

  const { bytes, boxes } = await drawWordPage(page);
  await loadSession(page, {
    siteConfig: { ocr: { enabled: true } },
    session: { session: { id: 'ui-ocr-minimum-font-size' }, documents: [{ documentId: 'scan', files: ['/ui-fixtures/words.png'] }] },
    extraFixtures: new Map([['words.png', { body: bytes, contentType: 'image/png' }]]),
  });
  await expect(page.locator('.document-render-container img').first()).toBeVisible();
  await expect(page.locator('.toolbar [data-odv-ocr="status"]')).toHaveAttribute('data-ocr-state', 'done', { timeout: 120000 });
  const layer = page.locator('.ocr-text-layer');
  await expect(layer).toHaveCount(1);

  // The words are 40 to 60 px high on this page, under the minimum: the frame is enlarged.
  const scale = Number(await layer.locator('.ocr-text-layer-frame').getAttribute('data-layout-scale'));
  expect(scale).toBeGreaterThan(1);

  const placement = await measureWordPlacement(page, boxes);
  // No font size of the layer is one the browser has to raise.
  expect(placement.smallestFontSize).toBeGreaterThanOrEqual(MINIMUM_FONT_SIZE);
  const placed = placement.words.filter((word) => word.distance <= PLACED_WITHIN_PX);
  expect(placed.length, describePlacement(placement)).toBeGreaterThanOrEqual(boxes.length - 2);
  // The drift showed at the end of a line: of the three last words, at most one may be missing.
  expect(placed.filter((word) => word.last).length, describePlacement(placement)).toBeGreaterThanOrEqual(2);
});
