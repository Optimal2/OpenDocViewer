// File: tests/ui/page-edits-compare-and-preview.spec.mjs
/**
 * A page's session edits belong to the page, in a real browser
 * (src/components/DocumentViewer/hooks/useCompareTransforms.js, docs-src/compare-transform.md):
 * - Two pages edited one at a time in the single view have their edits side by side in compare
 *   mode, also the page that the right pane shows.
 * - An edit made in the right pane is the page's: it marks the page's thumbnail, and the left
 *   pane has it when it shows the page.
 * - While both panes show the same page, which is how compare mode opens, they show one edit.
 * - The page preview of the print selection view shows a turned page turned, fitted in the
 *   window, and says that the page is adjusted. An unadjusted page is fitted in the window too.
 *
 * The fine-tuning panel's fields are the witnesses of a page's transform.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';

const zone = (page, pane = 'primary') => page.locator(`.compare-zoom-zone.is-${pane}`);
const control = (page, name, pane = 'primary') => zone(page, pane).locator(`[data-odv-zone-control="${name}"]`);
const bar = (page, pane = 'primary') => page.locator(`.compare-transform-bar.is-${pane}`);
const field = (page, name, pane = 'primary') => bar(page, pane).getByRole('spinbutton', { name });
const edited = (page, number) => page.locator(`#thumbnail-${number} .thumbnail-selection-badge.edited`);

const ZOOM = 'Page zoom in percent';
const ROTATION = 'Rotation in degrees';

/**
 * Opens the default session and waits for the whole document. The first page shows while the
 * rest is still arriving, and on a slow runner a test that acts in that time acts on a layout
 * that is still settling.
 * @param {import('@playwright/test').Page} page
 */
async function openDocument(page) {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await expect(page.locator('.toolbar .page-navigation-group')).toHaveAttribute('aria-busy', 'false');
}

/**
 * Presses a quick adjustment in the pane's zone, which is pointed at first so that it unfolds.
 * The zone folds again when the pointer is no longer over it, so pointing and finding the
 * control ready are one step that is tried again: a check that finds the controls hidden gives
 * up after a moment, with its own report, instead of waiting out the whole test.
 *
 * Only the check is tried again, never the press. A turn in compare mode keeps a slow runner's
 * page busy for some three seconds, and a press given a short time of its own was then reported
 * as failed after it had landed, and made a second time: the page turned twice.
 * @param {import('@playwright/test').Page} page
 * @param {('primary'|'compare')} pane
 * @param {import('@playwright/test').Locator} button
 */
async function pressInZone(page, pane, button) {
  await expect(async () => {
    await zone(page, pane).hover();
    await button.click({ trial: true, timeout: 3000 });
  }).toPass({ timeout: 30000 });
  await button.click();
}

test('pages edited one at a time have their edits side by side, and an edit made in the right pane is the page\'s', async ({ page }) => {
  await openDocument(page);
  const single = page.locator('.document-pane-frame.is-single-pane');

  // Page 1 is turned a quarter to the right, then page 2 a quarter to the left.
  await pressInZone(page, 'primary', control(page, 'rotate-right'));
  await expect(single.locator('canvas[data-page-number]')).toBeVisible();
  await page.locator('#thumbnail-2').click();
  await expect(page.locator('#thumbnail-2')).toHaveAttribute('aria-current', 'page');
  await expect(single.locator('canvas[data-page-number]')).toHaveCount(0);
  await pressInZone(page, 'primary', control(page, 'rotate-left'));
  await expect(single.locator('canvas[data-page-number]')).toBeVisible();

  // Compare mode opens with page 2 in both panes, turned in both.
  await page.locator('.toolbar .compare-button').click();
  const right = page.locator('.document-pane-frame.is-compare-pane');
  await expect(right).toBeVisible();
  await page.locator('.toolbar .fine-tune-toggle').click();
  await expect(field(page, ROTATION, 'primary')).toHaveValue('-90.0');
  await expect(field(page, ROTATION, 'compare')).toHaveValue('-90.0');

  // Page 1 goes to the right pane, which is the active one: it has its own turn there, drawn.
  await page.locator('#thumbnail-1').click();
  await expect(field(page, ROTATION, 'compare')).toHaveValue('90.0');
  await expect(field(page, ROTATION, 'primary')).toHaveValue('-90.0');
  const drawn = right.locator('canvas[data-page-number="1"]');
  await expect(drawn).toBeVisible();
  const size = await drawn.evaluate((node) => ({ width: node.width, height: node.height }));
  expect(size.width).toBeGreaterThan(size.height);

  // Zoomed in the right pane: that is page 1's zoom, and page 2 in the left pane keeps its own.
  await pressInZone(page, 'compare', zone(page, 'compare').getByRole('button', { name: 'Increase pane zoom' }));
  await expect(field(page, ZOOM, 'compare')).toHaveValue('110.0');
  await expect(field(page, ZOOM, 'primary')).toHaveValue('100.0');

  // Compare mode is left and page 1 is shown alone: it has its turn and the zoom from the right pane.
  await page.locator('.toolbar .compare-button').click();
  await expect(single).toBeVisible();
  await expect(field(page, ROTATION)).toHaveValue('-90.0');
  await page.locator('#thumbnail-1').click();
  await expect(page.locator('#thumbnail-1')).toHaveAttribute('aria-current', 'page');
  await expect(field(page, ROTATION)).toHaveValue('90.0');
  await expect(field(page, ZOOM)).toHaveValue('110.0');
});

test('both panes showing the same page show one edit, and a page edited only in the right pane is marked in its thumbnail', async ({ page }) => {
  await openDocument(page);
  await page.locator('.toolbar .compare-button').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  await page.locator('.toolbar .fine-tune-toggle').click();
  await expect(bar(page, 'compare')).toBeVisible();

  // Page 1 is in both panes: a turn made in the right pane is the left pane's too, and a zoom
  // made in the left pane the right pane's.
  await pressInZone(page, 'compare', control(page, 'rotate-right', 'compare'));
  await expect(field(page, ROTATION, 'compare')).toHaveValue('90.0');
  await expect(field(page, ROTATION, 'primary')).toHaveValue('90.0');
  await pressInZone(page, 'primary', zone(page, 'primary').getByRole('button', { name: 'Increase pane zoom' }));
  await expect(field(page, ZOOM, 'primary')).toHaveValue('110.0');
  await expect(field(page, ZOOM, 'compare')).toHaveValue('110.0');
  await expect(edited(page, 1)).toBeVisible();

  // Page 2 goes to the right pane: it is as it was left, unadjusted, and page 1 keeps its edit.
  await page.locator('#thumbnail-2').click();
  await expect(field(page, ROTATION, 'compare')).toHaveValue('0.0');
  await expect(field(page, ZOOM, 'compare')).toHaveValue('100.0');
  await expect(field(page, ROTATION, 'primary')).toHaveValue('90.0');
  await expect(edited(page, 2)).toHaveCount(0);

  // Turned in the right pane only, page 2 is marked and turned in its thumbnail.
  await pressInZone(page, 'compare', control(page, 'rotate-left', 'compare'));
  await expect(field(page, ROTATION, 'compare')).toHaveValue('-90.0');
  await expect(field(page, ROTATION, 'primary')).toHaveValue('90.0');
  await expect(edited(page, 2)).toBeVisible();
  await expect(page.locator('#thumbnail-2 img.thumbnail')).toHaveClass(/is-sideways/);
});

test('the page preview of the selection view shows a turned page turned and fitted, and says that it is adjusted', async ({ page }) => {
  await openDocument(page);
  const single = page.locator('.document-pane-frame.is-single-pane');
  await pressInZone(page, 'primary', control(page, 'rotate-right'));
  await expect(single.locator('canvas[data-page-number]')).toBeVisible();

  await page.getByRole('button', { name: 'Page selection', exact: true }).click();
  const tile = page.locator('.print-selection-panel-left .print-selection-tile-frame').first();
  await expect(tile.locator('img')).toHaveClass(/is-sideways/);
  // The tile's stage has no paper of its own, so the turned page shows as the page it is.
  await expect(tile.locator('.print-selection-tile-stage')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');

  await tile.locator('.print-selection-tile-preview').click();
  const lightbox = page.locator('.print-selection-lightbox');
  const sheet = lightbox.locator('.print-selection-lightbox-page');
  const area = lightbox.locator('.print-selection-lightbox-image');
  const loaded = () => sheet.locator('img').evaluate((node) => node.complete && node.naturalWidth > 0);
  /** Whether the box is inside the preview area, to the pixel. */
  const inside = (box, bounds) => box.x >= bounds.x - 1 && box.y >= bounds.y - 1
    && box.x + box.width <= bounds.x + bounds.width + 1 && box.y + box.height <= bounds.y + bounds.height + 1;

  // Page 1: turned, lying on screen, whole inside the area, and marked as adjusted.
  await expect(sheet).toHaveAttribute('data-odv-page-turn', '90');
  await expect.poll(loaded).toBe(true);
  await expect(lightbox.locator('.print-selection-lightbox-edited')).toBeVisible();
  const bounds = await area.boundingBox();
  const turned = await sheet.boundingBox();
  expect(turned.width).toBeGreaterThan(turned.height);
  expect(inside(turned, bounds), JSON.stringify({ turned, bounds })).toBe(true);
  // Centred in the area.
  expect(Math.abs((turned.x + turned.width / 2) - (bounds.x + bounds.width / 2))).toBeLessThanOrEqual(1);
  expect(Math.abs((turned.y + turned.height / 2) - (bounds.y + bounds.height / 2))).toBeLessThanOrEqual(1);

  // Page 2: not adjusted. Upright, unmarked, and the whole page is inside the area: a standing
  // page is not cut off at the bottom of a lying window.
  await lightbox.getByRole('button', { name: 'Next' }).click();
  await expect(sheet).toHaveAttribute('data-odv-page-turn', '0');
  await expect.poll(loaded).toBe(true);
  await expect(lightbox.locator('.print-selection-lightbox-edited')).toHaveCount(0);
  const upright = await sheet.boundingBox();
  const image = await sheet.locator('img').boundingBox();
  expect(upright.height).toBeGreaterThan(upright.width);
  expect(inside(upright, bounds), JSON.stringify({ upright, bounds })).toBe(true);
  expect(Math.abs(image.height - upright.height)).toBeLessThanOrEqual(1);
});
