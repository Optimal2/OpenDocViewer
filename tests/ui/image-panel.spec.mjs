// File: tests/ui/image-panel.spec.mjs
/**
 * The floating image panel in a real browser (src/components/DocumentViewer/ImageAdjustPanel.jsx),
 * opened from the image button in the zone at a pane's top-left corner (DocumentViewerRender.jsx,
 * CompareZoomOverlay.jsx):
 * - One page shown: the button shows when the zone's ring is pointed at. It opens the panel beside
 *   it, and the same button closes it. A slider and a typed value both change the page.
 * - The panel is moved by dragging its header and with the arrow keys on its handle, stays inside
 *   the window, and forgets its place when it is closed.
 * - Escape closes it and hands focus back to the button.
 * - Compare mode: the button is the last control under each pane's marker ring, as it is under the
 *   zone's own ring with one page shown. One panel is open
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

/**
 * Points at the pane's zone, which shows its controls, and presses the image button among them.
 * The column of controls unfolds with a short animation, and the panel opens beside the place
 * the button has when it is pressed: the press waits until the column has settled, so the
 * panel's place does not depend on how far the animation had come.
 * @param {import('@playwright/test').Page} page
 * @param {('primary'|'compare')} [pane]
 */
async function pressButton(page, pane = 'primary') {
  const zone = page.locator(`.compare-zoom-zone.is-${pane}`);
  await zone.hover();
  await expect.poll(() => zone.locator('.compare-zoom-overlay').evaluate((node) => {
    const style = getComputedStyle(node);
    return `${style.opacity} ${style.transform}`;
  })).toBe('1 none');
  await button(page, pane).click();
}

test('one page: the button in the corner zone opens the panel beside it, and a slider and a typed value change the page', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  const frame = page.locator('.document-pane-frame.is-single-pane');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();

  // The zone's ring is in the pane's top-left corner. The button is tucked away with the zone's
  // other controls until the ring is pointed at; it is a full-size target under the ring.
  const head = page.locator('.compare-zoom-zone .odv-pane-tools-head');
  await expect(head).toBeVisible();
  await expect(button(page)).toBeHidden();
  const frameBox = await frame.boundingBox();
  const headBox = await head.boundingBox();
  expect(headBox.x - frameBox.x).toBeLessThan(40);
  expect(headBox.y - frameBox.y).toBeLessThan(40);
  await head.hover();
  await expect(button(page)).toBeVisible();
  // The column unfolds with a short animation: it is measured once it has settled.
  await expect.poll(() => page.locator('.compare-zoom-zone .compare-zoom-overlay').evaluate((node) => {
    const style = getComputedStyle(node);
    return `${style.opacity} ${style.transform}`;
  })).toBe('1 none');
  const buttonBox = await button(page).boundingBox();
  expect(buttonBox.width).toBeGreaterThanOrEqual(24);
  expect(buttonBox.height).toBeGreaterThanOrEqual(24);
  expect(buttonBox.y).toBeGreaterThan(headBox.y + headBox.height);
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
  await pressButton(page);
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
  await pressButton(page);
  await expect(panel(page)).toHaveCount(0);
  await pressButton(page);
  const reopened = await panel(page).boundingBox();
  expect(Math.round(reopened.x)).toBe(Math.round(opened.x));
  expect(Math.round(reopened.y)).toBe(Math.round(opened.y));

  // Escape closes it and focus is back on the button.
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(button(page)).toBeFocused();

  // The close button too.
  await pressButton(page);
  await panel(page).locator('.image-adjust-close').click();
  await expect(panel(page)).toHaveCount(0);
});

test('compare mode: the button is under each ring, and one panel is pointed at either pane without moving', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await page.locator('.toolbar .compare-button').click();
  const zones = page.locator('.compare-zoom-zone');
  await expect(zones).toHaveCount(2);
  // Compare mode opens with the same page in both panes, which then share its image. The right
  // pane, which is the active one, gets page 2, so that each pane has an image of its own.
  await page.locator('#thumbnail-2').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane [data-page-number="2"]')).toBeVisible();
  // The zone's own ring of the single view is gone; each zone opens from its pane marker ring.
  await expect(page.locator('.odv-pane-tools-head')).toHaveCount(0);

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

  // Compare mode closed under a panel that adjusts the right page: the panel adjusts the page
  // that is left, that page's button is the open one, and Escape hands focus to its zone.
  await compareZone.hover();
  await button(page, 'compare').click();
  await expect(panel(page)).toHaveAttribute('data-odv-image-panel', 'compare');
  await page.locator('.toolbar .compare-button').click();
  await expect(zones).toHaveCount(1);
  await expect(panel(page)).toHaveAttribute('data-odv-image-panel', 'primary');
  await expect(button(page, 'primary')).toHaveAttribute('aria-expanded', 'true');
  await expect(value(page, 'brightness')).toHaveValue('100');
  // The left zone was pointed at a moment ago and folds on a delay. Folded, its button cannot
  // take focus and the ring stands in; still open, the button itself would take it. The
  // controls are hidden a little after the zone has folded, which is what is waited for.
  await expect(page.locator('.compare-zoom-zone.is-primary .compare-zoom-overlay')).toBeHidden();
  await slider(page, 'brightness').focus();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(page.locator('.compare-zoom-zone.is-primary button').first()).toBeFocused();
  // The same button opens and closes it again with one press each.
  await page.locator('.compare-zoom-zone.is-primary').hover();
  await button(page, 'primary').click();
  await expect(panel(page)).toHaveCount(1);
  await page.locator('.compare-zoom-zone.is-primary').hover();
  await button(page, 'primary').click();
  await expect(panel(page)).toHaveCount(0);
});

test('the fine-tuning panel of the ordinary viewer has no image group, and its reset of everything clears the image', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  const frame = page.locator('.document-pane-frame.is-single-pane');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();
  await page.locator('.toolbar .fine-tune-toggle').click();
  const bar = page.locator('.compare-transform-bar.is-primary');
  await expect(bar).toBeVisible();
  // Zoom and rotation: the ordinary viewer shows no page offset, so no position group either.
  await expect(bar.locator('.compare-transform-group')).toHaveCount(2);
  await expect(bar.locator('.compare-transform-field.is-image')).toHaveCount(0);

  await pressButton(page);
  await slider(page, 'brightness').fill('70');
  await expect(frame.locator('canvas[data-page-number]')).toBeVisible();
  await bar.locator('.compare-transform-reset.is-all').click();
  await expect(value(page, 'brightness')).toHaveValue('100');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();
});
