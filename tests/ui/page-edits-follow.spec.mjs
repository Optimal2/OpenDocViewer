// File: tests/ui/page-edits-follow.spec.mjs
/**
 * A page's session edits away from the large view, in a real browser (utils/pageEdits.js): after
 * a page is turned and the user has moved to another page, its thumbnail is turned and marked,
 * and a print of all pages carries the turn for that page and for no other. The print dialog
 * offers to leave the adjustments out, and only when the pages to print include an adjusted one.
 * A page's own zoom in a pane of compare mode is not such an edit: the page is not marked, the
 * dialog asks nothing, and the page is printed whole.
 *
 * The print is read where it ends: the hidden print frame. `window.print` is replaced in every
 * frame, and the replacement reports the sizes of the page images the frame was given.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';
import { expectPaneZoom, stepPaneZoom } from './paneState.mjs';

/**
 * A quarter turn of the shown page. The 90° buttons are in the page's zone, which unfolds when
 * its ring is pointed at (src/components/DocumentViewer/CompareZoomOverlay.jsx).
 * @param {import('@playwright/test').Page} page
 */
async function rotateRight(page) {
  const zone = page.locator('.compare-zoom-zone.is-primary');
  await zone.locator('.odv-pane-selector').hover();
  await expect(zone).toHaveClass(/is-expanded/);
  await zone.locator('[data-odv-zone-control="rotate-right"]').click();
}

// How many colour values of a 48 by 64 grid (12 288 in all) may differ clearly between a printed
// sheet and the source page. Measured on the fixture's first page: the same page 0, and the
// page zoomed to 150 % inside its frame, which is what was printed before the zoom stopped
// being a page edit, 201.
const ZOOM_PRINT_TOLERANCE = 20;

/** Record what a print frame holds instead of opening the browser's print dialog. */
async function capturePrintFrames(page) {
  await page.addInitScript(() => {
    window.print = () => {
      window.top.__odvPrinted = Array.from(document.images)
        .filter((image) => image.closest('.odv-print-page, body') && image.naturalWidth > 0)
        .map((image) => ({ width: image.naturalWidth, height: image.naturalHeight }));
    };
  });
}

test('a turned page keeps its turn in its thumbnail and in a print of all pages after the user has left it', async ({ page }) => {
  await capturePrintFrames(page);
  await loadSession(page);
  const image = page.locator('.document-pane-frame.is-single-pane img[data-page-number]');
  await expect(image).toBeVisible();
  const natural = await image.evaluate((node) => ({ width: node.naturalWidth, height: node.naturalHeight }));
  expect(natural.height).toBeGreaterThan(natural.width);

  const firstStage = page.locator('#thumbnail-1 .thumbnail-image-stage');
  const secondStage = page.locator('#thumbnail-2 .thumbnail-image-stage');
  await expect(firstStage.locator('img.thumbnail')).toBeVisible();
  await expect(firstStage.locator('.thumbnail-selection-badge.edited')).toHaveCount(0);
  const uprightBox = await firstStage.locator('img.thumbnail').boundingBox();

  await rotateRight(page);
  await expect(page.locator('.document-pane-frame.is-single-pane canvas[data-page-number]')).toBeVisible();

  // The shown page's thumbnail follows at once.
  await expect(firstStage.locator('img.thumbnail')).toHaveClass(/is-sideways/);
  await expect(firstStage.locator('.thumbnail-selection-badge.edited')).toBeVisible();

  // Leave the page: its thumbnail stays turned and marked, the next page's is untouched.
  await page.locator('#thumbnail-2').click();
  await expect(page.locator('#thumbnail-2')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.document-pane-frame.is-single-pane canvas[data-page-number]')).toHaveCount(0);
  const turned = firstStage.locator('img.thumbnail');
  await expect(turned).toHaveClass(/is-sideways/);
  await expect(turned).toHaveCSS('transform', 'matrix(0, 1, -1, 0, 0, 0)');
  await expect(firstStage.locator('.thumbnail-selection-badge.edited')).toBeVisible();
  await expect(page.locator('#thumbnail-1')).toHaveAttribute('aria-label', /(adjusted|justerad)$/);
  await expect(secondStage.locator('img.thumbnail')).not.toHaveClass(/is-sideways/);
  await expect(secondStage.locator('.thumbnail-selection-badge.edited')).toHaveCount(0);
  await expect(page.locator('#thumbnail-2')).not.toHaveAttribute('aria-label', /(adjusted|justerad)$/);

  // The turned image box has the stage's sides swapped, so on screen it covers the stage as the
  // upright one did, and nothing of it is cut off.
  const stageBox = await firstStage.boundingBox();
  const turnedBox = await turned.boundingBox();
  expect(Math.abs(turnedBox.width - uprightBox.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(turnedBox.height - uprightBox.height)).toBeLessThanOrEqual(2);
  expect(turnedBox.x).toBeGreaterThanOrEqual(stageBox.x - 1);
  expect(turnedBox.y).toBeGreaterThanOrEqual(stageBox.y - 1);

  // Print all pages from page 2. The dialog says one page is adjusted and includes it by default;
  // for the active page, which is not adjusted and is printed as shown anyway, it asks nothing.
  await page.locator('.toolbar > button.odv-btn--with-status-led').click();
  const dialog = page.locator('[role="dialog"][aria-modal="true"]');
  await expect(dialog).toBeVisible();
  const choice = dialog.locator('[data-odv-print-page-edits]');
  await dialog.locator('select').first().selectOption('active');
  await expect(choice).toHaveCount(0);
  await dialog.locator('select').first().selectOption('all');
  await expect(choice).toBeVisible();
  await expect(choice.locator('input[type="checkbox"]')).toBeChecked();
  // The label is the list of adjusted pages, here page 1 alone.
  await expect(choice).toHaveText(/: 1$/);
  // A range without the adjusted page asks nothing either.
  await dialog.locator('select').first().selectOption('range');
  await dialog.locator('select[aria-label]').nth(1).selectOption('2');
  await expect(choice).toHaveCount(0);
  await dialog.locator('select').first().selectOption('all');
  await expect(choice).toBeVisible();
  await dialog.locator('button[type="submit"]').click();

  await expect.poll(() => page.evaluate(() => (Array.isArray(window.__odvPrinted) ? window.__odvPrinted.length : 0))).toBe(4);
  const printed = await page.evaluate(() => window.__odvPrinted);
  // Page 1 lies down: its axes are swapped. Pages 2 to 4 are the upright source pages.
  expect(printed[0]).toEqual({ width: natural.height, height: natural.width });
  printed.slice(1).forEach((sheet) => expect(sheet.height).toBeGreaterThan(sheet.width));
});

test('the active page: adjusted it has the choice, and unticked its source page is printed', async ({ page }) => {
  await capturePrintFrames(page);
  await loadSession(page);
  const image = page.locator('.document-pane-frame.is-single-pane img[data-page-number]');
  await expect(image).toBeVisible();
  const natural = await image.evaluate((node) => ({ width: node.naturalWidth, height: node.naturalHeight }));
  await rotateRight(page);
  await expect(page.locator('#thumbnail-1 img.thumbnail')).toHaveClass(/is-sideways/);

  const dialog = page.locator('[role="dialog"][aria-modal="true"]');
  const choice = dialog.locator('[data-odv-print-page-edits]');
  const printed = () => page.evaluate(() => window.__odvPrinted);

  // Ticked, as it opens: the page is printed as shown, lying down.
  await page.locator('.toolbar > button.odv-btn--with-status-led').click();
  await expect(dialog).toBeVisible();
  await dialog.locator('select').first().selectOption('active');
  await expect(choice).toHaveText(/: 1$/);
  await expect(choice.locator('input[type="checkbox"]')).toBeChecked();
  await dialog.locator('button[type="submit"]').click();
  await expect.poll(async () => ((await printed()) || []).length).toBe(1);
  const shown = (await printed())[0];
  expect(shown.width).toBeGreaterThan(shown.height);

  // Unticked: the one sheet is the upright source page.
  await page.evaluate(() => { window.__odvPrinted = null; });
  await page.locator('.toolbar > button.odv-btn--with-status-led').click();
  await expect(dialog).toBeVisible();
  await dialog.locator('select').first().selectOption('active');
  await choice.locator('input[type="checkbox"]').uncheck();
  await dialog.locator('button[type="submit"]').click();
  await expect.poll(async () => ((await printed()) || []).length).toBe(1);
  expect((await printed())[0]).toEqual({ width: natural.width, height: natural.height });
  // The page itself is still turned.
  await expect(page.locator('#thumbnail-1 img.thumbnail')).toHaveClass(/is-sideways/);

  // On a page that is not adjusted the active page has no such choice.
  await page.locator('#thumbnail-2').click();
  await expect(page.locator('#thumbnail-2')).toHaveAttribute('aria-current', 'page');
  await page.locator('.toolbar > button.odv-btn--with-status-led').click();
  await expect(dialog).toBeVisible();
  await dialog.locator('select').first().selectOption('active');
  await expect(choice).toHaveCount(0);
});

test('with "Adjusted pages" unticked a print of all pages hands out the source pages', async ({ page }) => {
  await capturePrintFrames(page);
  await loadSession(page);
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await rotateRight(page);
  await expect(page.locator('#thumbnail-1 img.thumbnail')).toHaveClass(/is-sideways/);
  await page.locator('#thumbnail-2').click();
  await expect(page.locator('#thumbnail-2')).toHaveAttribute('aria-current', 'page');

  await page.locator('.toolbar > button.odv-btn--with-status-led').click();
  const dialog = page.locator('[role="dialog"][aria-modal="true"]');
  await expect(dialog).toBeVisible();
  await dialog.locator('select').first().selectOption('all');
  const choice = dialog.locator('[data-odv-print-page-edits]');
  await choice.locator('input[type="checkbox"]').uncheck();
  await expect(choice).toHaveText(/: 1$/);
  await dialog.locator('button[type="submit"]').click();

  await expect.poll(() => page.evaluate(() => (Array.isArray(window.__odvPrinted) ? window.__odvPrinted.length : 0))).toBe(4);
  const printed = await page.evaluate(() => window.__odvPrinted);
  printed.forEach((sheet) => expect(sheet.height).toBeGreaterThan(sheet.width));
  // The page itself is still turned: the choice is about this print only.
  await expect(page.locator('#thumbnail-1 img.thumbnail')).toHaveClass(/is-sideways/);

  // The choice is ticked again the next time the dialog opens.
  await page.locator('.toolbar > button.odv-btn--with-status-led').click();
  await expect(dialog).toBeVisible();
  await dialog.locator('select').first().selectOption('all');
  await expect(choice.locator('input[type="checkbox"]')).toBeChecked();
});

test('a page zoomed in a pane of compare mode is not an adjusted page: it is unmarked, and printed whole', async ({ page }) => {
  // The print is read as pixels here: a zoomed page printed inside its page frame has the
  // sheet's size too, so the size alone would not tell the two apart.
  await page.addInitScript(() => {
    /** A page image as a small grid of pixels, drawn from the whole image. */
    window.__odvPixels = (image) => {
      const canvas = document.createElement('canvas');
      canvas.width = 48;
      canvas.height = 64;
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, 48, 64);
      context.drawImage(image, 0, 0, 48, 64);
      return Array.from(context.getImageData(0, 0, 48, 64).data);
    };
    window.print = () => {
      window.top.__odvPrinted = Array.from(document.images)
        .filter((image) => image.closest('.odv-print-page, body') && image.naturalWidth > 0)
        .map((image) => window.__odvPixels(image));
    };
  });
  await loadSession(page);
  const image = page.locator('.document-pane-frame.is-single-pane img[data-page-number]');
  await expect(image).toBeVisible();
  await expect(page.locator('.toolbar .page-navigation-group')).toHaveAttribute('aria-busy', 'false');
  const source = await image.evaluate((node) => window.__odvPixels(node));
  /** The number of colour values that differ clearly between a printed sheet and the source page. */
  const distance = (sheet) => sheet.filter((value, index) => Math.abs(value - source[index]) > 32).length;

  // Compare mode opens with page 1 in both panes; the page is zoomed to 150 % in the left one,
  // and the right pane, which shows the same page, follows.
  await page.locator('.toolbar .compare-button').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  await stepPaneZoom(page, 'primary', 100, 150);
  await expectPaneZoom(page, 150, 'compare');

  // The page is not an adjusted page: no mark on its thumbnail.
  await expect(page.locator('.thumbnail-selection-badge.edited')).toHaveCount(0);
  await expect(page.locator('#thumbnail-1')).not.toHaveAttribute('aria-label', /(adjusted|justerad)$/);

  const dialog = page.locator('[role="dialog"][aria-modal="true"]');
  const choice = dialog.locator('[data-odv-print-page-edits]');
  const printed = () => page.evaluate(() => window.__odvPrinted);

  // The active page: the dialog has nothing to ask, and the sheet is the whole page.
  await page.locator('.toolbar > button.odv-btn--with-status-led').click();
  await expect(dialog).toBeVisible();
  await dialog.locator('select').first().selectOption('active');
  await expect(choice).toHaveCount(0);
  await dialog.locator('button[type="submit"]').click();
  await expect.poll(async () => ((await printed()) || []).length).toBe(1);
  expect(distance((await printed())[0])).toBeLessThan(ZOOM_PRINT_TOLERANCE);

  // Both compared pages: two sheets, the whole page on each, the right pane's too.
  await page.evaluate(() => { window.__odvPrinted = null; });
  await page.locator('.toolbar > button.odv-btn--with-status-led').click();
  await expect(dialog).toBeVisible();
  await dialog.locator('select').first().selectOption('active');
  await dialog.locator('input[name="activeScope"][value="compare-both"]').check();
  await dialog.locator('button[type="submit"]').click();
  await expect.poll(async () => ((await printed()) || []).length).toBe(2);
  (await printed()).forEach((sheet) => expect(distance(sheet)).toBeLessThan(ZOOM_PRINT_TOLERANCE));

  // All pages: nothing to ask either, and page 1 is the whole page there too.
  await page.evaluate(() => { window.__odvPrinted = null; });
  await page.locator('.toolbar > button.odv-btn--with-status-led').click();
  await expect(dialog).toBeVisible();
  await dialog.locator('select').first().selectOption('all');
  await expect(choice).toHaveCount(0);
  await dialog.locator('button[type="submit"]').click();
  await expect.poll(async () => ((await printed()) || []).length).toBe(4);
  expect(distance((await printed())[0])).toBeLessThan(ZOOM_PRINT_TOLERANCE);
});

test('without edits a print of all pages hands out the source pages and no thumbnail is marked', async ({ page }) => {
  await capturePrintFrames(page);
  await loadSession(page);
  const image = page.locator('.document-pane-frame.is-single-pane img[data-page-number]');
  await expect(image).toBeVisible();
  await expect(page.locator('.thumbnail-selection-badge.edited')).toHaveCount(0);
  await expect(page.locator('img.thumbnail.is-sideways')).toHaveCount(0);
  await expect(page.locator('.thumbnail-image-stage.has-sideways-page')).toHaveCount(0);

  await page.locator('.toolbar > button.odv-btn--with-status-led').click();
  const dialog = page.locator('[role="dialog"][aria-modal="true"]');
  await expect(dialog).toBeVisible();
  await dialog.locator('select').first().selectOption('all');
  await expect(dialog.locator('[data-odv-print-page-edits]')).toHaveCount(0);
  await dialog.locator('button[type="submit"]').click();

  await expect.poll(() => page.evaluate(() => (Array.isArray(window.__odvPrinted) ? window.__odvPrinted.length : 0))).toBe(4);
  const printed = await page.evaluate(() => window.__odvPrinted);
  printed.forEach((sheet) => expect(sheet.height).toBeGreaterThan(sheet.width));
});
