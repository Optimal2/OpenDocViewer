// File: tests/ui/image-panel.spec.mjs
/**
 * The floating image panel in a real browser (src/components/DocumentViewer/ImageAdjustPanel.jsx),
 * opened from the image button at a pane's top-left corner (DocumentViewerRender.jsx):
 * - One page shown: the button stands alone in the corner. It opens the panel beside it, and the
 *   same button closes it. A slider and a typed value both change the page.
 * - The panel is moved by dragging its header and with the arrow keys on its handle, stays inside
 *   the window, and forgets its place when it is closed.
 * - Escape closes it and hands focus back to the button.
 * - Compare mode: the button is the last control under each pane's marker ring. One panel is open
 *   at a time; the other pane's button points it at that pane and leaves it where it is.
 * - The ordinary viewer's fine-tuning panel has no image group, and its reset of everything
 *   still clears what the image panel set.
 *
 * Elements are found by their data attributes: the installed browser may start the viewer in
 * Swedish.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';

const button = (page, pane = 'primary') => page.locator(`[data-odv-image-button="${pane}"]`);
const panel = (page) => page.locator('.image-adjust-panel');
const slider = (page, row) => panel(page).locator(`[data-odv-image-row="${row}"] input[type="range"]`);
const value = (page, row) => panel(page).locator(`[data-odv-image-row="${row}"] input[type="text"]`);

test('one page: the corner button opens the panel beside it, and a slider and a typed value change the page', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  const frame = page.locator('.document-pane-frame.is-single-pane');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();

  // The button is in the pane's top-left corner and is a full-size target.
  await expect(button(page)).toBeVisible();
  const frameBox = await frame.boundingBox();
  const buttonBox = await button(page).boundingBox();
  expect(buttonBox.width).toBeGreaterThanOrEqual(24);
  expect(buttonBox.height).toBeGreaterThanOrEqual(24);
  expect(buttonBox.x - frameBox.x).toBeLessThan(40);
  expect(buttonBox.y - frameBox.y).toBeLessThan(40);
  await expect(button(page)).toHaveAttribute('aria-expanded', 'false');

  await button(page).click();
  await expect(panel(page)).toBeVisible();
  await expect(button(page)).toHaveAttribute('aria-expanded', 'true');
  const opened = await panel(page).boundingBox();
  // Beside the button, not over it.
  expect(opened.x).toBeGreaterThanOrEqual(buttonBox.x + buttonBox.width);
  expect(Math.abs(opened.y - buttonBox.y)).toBeLessThanOrEqual(2);
  // The rows, in order, each with its slider and value.
  await expect(panel(page).locator('[data-odv-image-row]')).toHaveCount(4);
  await expect(value(page, 'brightness')).toHaveValue('100');
  await expect(value(page, 'grayscale')).toHaveValue('0');

  // A slider: the page is now drawn adjusted (a canvas replaces the plain image).
  await slider(page, 'brightness').fill('140');
  await expect(value(page, 'brightness')).toHaveValue('140');
  await expect(frame.locator('canvas[data-page-number]')).toBeVisible();
  await expect(button(page)).toHaveClass(/is-adjusted/);

  // A typed value: click the number, type, Enter. The slider follows.
  await value(page, 'contrast').click();
  await value(page, 'contrast').fill('160');
  await value(page, 'contrast').press('Enter');
  await expect(slider(page, 'contrast')).toHaveValue('160');
  // A typed value is clamped to the slider's range.
  await value(page, 'grayscale').click();
  await value(page, 'grayscale').fill('250');
  await value(page, 'grayscale').press('Enter');
  await expect(slider(page, 'grayscale')).toHaveValue('100');
  await expect(value(page, 'grayscale')).toHaveValue('100');

  await panel(page).locator('[data-odv-image-row="invert"] input[type="checkbox"]').check();

  // The panel's reset clears it all, and the page is the plain image again.
  await panel(page).locator('.image-adjust-header-button:not(.image-adjust-close)').click();
  await expect(value(page, 'brightness')).toHaveValue('100');
  await expect(value(page, 'contrast')).toHaveValue('100');
  await expect(value(page, 'grayscale')).toHaveValue('0');
  await expect(panel(page).locator('[data-odv-image-row="invert"] input[type="checkbox"]')).not.toBeChecked();
  await expect(frame.locator('img[data-page-number]')).toBeVisible();
  await expect(button(page)).not.toHaveClass(/is-adjusted/);
});

test('the panel is dragged by its header, moved with the arrow keys, kept in the window and forgets its place when closed', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await button(page).click();
  await expect(panel(page)).toBeVisible();
  const opened = await panel(page).boundingBox();

  // Drag by the header's title.
  const title = await panel(page).locator('.image-adjust-title').boundingBox();
  const grab = { x: title.x + title.width / 2, y: title.y + title.height / 2 };
  await page.mouse.move(grab.x, grab.y);
  await page.mouse.down();
  await page.mouse.move(grab.x + 200, grab.y + 150, { steps: 6 });
  await page.mouse.up();
  const dragged = await panel(page).boundingBox();
  expect(Math.round(dragged.x - opened.x)).toBe(200);
  expect(Math.round(dragged.y - opened.y)).toBe(150);

  // The arrow keys on the handle: 16 px, with Shift 64 px.
  await panel(page).locator('.image-adjust-handle').focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Shift+ArrowDown');
  const keyed = await panel(page).boundingBox();
  expect(Math.round(keyed.x - dragged.x)).toBe(-16);
  expect(Math.round(keyed.y - dragged.y)).toBe(64);

  // Dragged far past the window's corner it stops inside the window.
  const header = await panel(page).locator('.image-adjust-title').boundingBox();
  await page.mouse.move(header.x + 10, header.y + header.height / 2);
  await page.mouse.down();
  await page.mouse.move(5000, 5000, { steps: 4 });
  await page.mouse.up();
  const viewport = page.viewportSize();
  const cornered = await panel(page).boundingBox();
  expect(cornered.x + cornered.width).toBeLessThanOrEqual(viewport.width);
  expect(cornered.y + cornered.height).toBeLessThanOrEqual(viewport.height);

  // The button that opened it closes it; opened again it is back beside the button.
  await button(page).click();
  await expect(panel(page)).toHaveCount(0);
  await button(page).click();
  const reopened = await panel(page).boundingBox();
  expect(Math.round(reopened.x)).toBe(Math.round(opened.x));
  expect(Math.round(reopened.y)).toBe(Math.round(opened.y));

  // Escape closes it and focus is back on the button.
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(button(page)).toBeFocused();

  // The close button too.
  await button(page).click();
  await panel(page).locator('.image-adjust-close').click();
  await expect(panel(page)).toHaveCount(0);
});

test('compare mode: the button is under each ring, and one panel is pointed at either pane without moving', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await page.locator('.toolbar .compare-button').click();
  const zones = page.locator('.compare-zoom-zone');
  await expect(zones).toHaveCount(2);
  // The corner button of the single view is gone; each zone holds one.
  await expect(page.locator('.pane-image-zone')).toHaveCount(0);

  // At rest the button is tucked away with the zoom controls; pointing at the ring shows it,
  // under the ring and the zoom controls.
  await expect(button(page, 'compare')).toBeHidden();
  const compareZone = page.locator('.compare-zoom-zone.is-compare');
  await compareZone.hover();
  await expect(button(page, 'compare')).toBeVisible();
  const ring = await compareZone.locator('.odv-pane-selector').boundingBox();
  const zoomOut = await compareZone.locator('.compare-zoom-overlay button').nth(1).boundingBox();
  const imageButton = await button(page, 'compare').boundingBox();
  expect(imageButton.y).toBeGreaterThan(ring.y + ring.height);
  expect(imageButton.y).toBeGreaterThan(zoomOut.y + zoomOut.height - 1);
  expect(imageButton.width).toBeGreaterThanOrEqual(24);

  await button(page, 'compare').click();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page)).toHaveAttribute('data-odv-image-panel', 'compare');
  await expect(panel(page)).toHaveClass(/is-compare/);
  await slider(page, 'brightness').fill('130');
  await expect(value(page, 'brightness')).toHaveValue('130');
  const placed = await panel(page).boundingBox();

  // The other pane's button points the open panel at that pane: its values, the same place.
  const primaryZone = page.locator('.compare-zoom-zone.is-primary');
  await primaryZone.hover();
  await button(page, 'primary').click();
  await expect(panel(page)).toHaveCount(1);
  await expect(panel(page)).toHaveAttribute('data-odv-image-panel', 'primary');
  await expect(value(page, 'brightness')).toHaveValue('100');
  const pointed = await panel(page).boundingBox();
  expect(Math.round(pointed.x)).toBe(Math.round(placed.x));
  expect(Math.round(pointed.y)).toBe(Math.round(placed.y));

  // Back at the right page its value is still there; the same button then closes the panel.
  await compareZone.hover();
  await button(page, 'compare').click();
  await expect(value(page, 'brightness')).toHaveValue('130');
  await compareZone.hover();
  await button(page, 'compare').click();
  await expect(panel(page)).toHaveCount(0);
});

test('the fine-tuning panel of the ordinary viewer has no image group, and its reset of everything clears the image', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  const frame = page.locator('.document-pane-frame.is-single-pane');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();
  await page.locator('.toolbar .fine-tune-toggle').click();
  const bar = page.locator('.compare-transform-bar.is-primary');
  await expect(bar).toBeVisible();
  await expect(bar.locator('.compare-transform-group')).toHaveCount(3);
  await expect(bar.locator('.compare-transform-field.is-image')).toHaveCount(0);

  await button(page).click();
  await slider(page, 'brightness').fill('70');
  await expect(frame.locator('canvas[data-page-number]')).toBeVisible();
  await bar.locator('.compare-transform-reset.is-all').click();
  await expect(value(page, 'brightness')).toHaveValue('100');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();
});
