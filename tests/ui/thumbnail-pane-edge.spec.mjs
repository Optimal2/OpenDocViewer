// File: tests/ui/thumbnail-pane-edge.spec.mjs
/**
 * The thumbnail pane's edge in a real browser
 * (src/components/DocumentViewer/ThumbnailPaneEdge.jsx, utils/thumbnailPaneWidth.js):
 * - The pane has no width buttons: the edge is its one width control, and it carries a drag
 *   indicator. Its drag surface is at least 24 px wide.
 * - Dragging the edge sets the width, between the narrowest and the widest.
 * - Dragged narrower than the narrowest the pane stays at that width, dimmed; dragged past the
 *   collapse point it snaps away. Dragged back in the same drag it returns.
 * - While the pane is hidden the edge stays at the window's left side with a button that shows
 *   the pane at the width it last had; the edge can also be dragged out.
 * - A double-click gives the default width. The keyboard steps, hides and shows.
 *
 * The widths are the constants of utils/thumbnailPaneWidth.js: 196 narrowest, 520 widest, 220
 * default, hidden under 98.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';

const pane = (page) => page.locator('.thumbnail-pane-column');
const edge = (page) => page.locator('.thumbnail-pane-edge');
const handle = (page) => page.locator('.thumbnail-pane-edge-handle');

/** @param {import('@playwright/test').Page} page */
async function paneWidth(page) {
  if ((await pane(page).count()) === 0) return 0;
  return Math.round((await pane(page).boundingBox()).width);
}

/**
 * Presses the edge and moves it `dx` px; leaves the button down so the caller can look.
 * @param {import('@playwright/test').Page} page
 * @param {number} dx
 */
async function pressAndMove(page, dx) {
  const box = await handle(page).boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 8 });
  return { x: x + dx, y };
}

/** @param {import('@playwright/test').Page} page @param {number} dx */
async function drag(page, dx) {
  await pressAndMove(page, dx);
  await page.mouse.up();
}

test('the edge is the one width control: it is dragged between the limits and has no buttons beside it', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await expect.poll(() => paneWidth(page)).toBe(220);

  // No width or hide buttons above the list, and no row for them.
  await expect(page.locator('.thumbnail-pane-toolbar-stack')).toHaveCount(0);
  await expect(page.locator('.thumbnail-pane-toolbar-button')).toHaveCount(0);

  // The edge sits right of the pane and shows a drag indicator in its middle.
  const paneBox = await pane(page).boundingBox();
  const edgeBox = await edge(page).boundingBox();
  expect(Math.round(edgeBox.x)).toBe(Math.round(paneBox.x + paneBox.width));
  await expect(handle(page).locator('.material-icons')).toHaveText('drag_indicator');
  await expect(handle(page)).toHaveAttribute('aria-valuenow', '220');
  // Its drag surface: the strip plus the stretch over the page's margin.
  const surface = await handle(page).evaluate((node) => {
    const strip = node.getBoundingClientRect();
    const before = getComputedStyle(node, '::before');
    return strip.width - parseFloat(before.right);
  });
  expect(surface).toBeGreaterThanOrEqual(24);
  // The stretch is to the right only: the point just left of the strip is the list, not the edge.
  const leftOfEdge = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.thumbnail-pane-edge'), { x: edgeBox.x - 3, y: edgeBox.y + 200 });
  expect(leftOfEdge).toBe(false);

  await drag(page, 120);
  await expect.poll(() => paneWidth(page)).toBe(340);
  await expect(handle(page)).toHaveAttribute('aria-valuenow', '340');
  await drag(page, 900);
  await expect.poll(() => paneWidth(page)).toBe(520);
  await drag(page, -150);
  await expect.poll(() => paneWidth(page)).toBe(370);
});

test('dragged far to the left the pane dims, then snaps away; the show button brings it back as it was', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await drag(page, 80);
  await expect.poll(() => paneWidth(page)).toBe(300);

  // To a width of 150: under the narrowest, over the collapse point. The pane holds 196, dimmed.
  await pressAndMove(page, -150);
  await expect.poll(() => paneWidth(page)).toBe(196);
  await expect(pane(page)).toHaveClass(/is-collapse-hint/);
  // On to a width of 60: the pane is gone, in the same drag.
  const at = await handle(page).boundingBox();
  await page.mouse.move(60 + at.width / 2, at.y + at.height / 2, { steps: 4 });
  await expect(pane(page)).toHaveCount(0);
  // Back out to 150 in the same drag: it returns at the narrowest width.
  await page.mouse.move(150 + at.width / 2, at.y + at.height / 2, { steps: 4 });
  await expect.poll(() => paneWidth(page)).toBe(196);
  // And released under the collapse point it stays hidden.
  await page.mouse.move(40, at.y + at.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(pane(page)).toHaveCount(0);
  await expect(handle(page)).toHaveAttribute('aria-valuenow', '0');

  // Hidden: the edge is at the window's left side, wide enough for its button, still with the indicator.
  const hidden = await edge(page).boundingBox();
  expect(Math.round(hidden.x)).toBe(0);
  expect(hidden.width).toBeGreaterThanOrEqual(24);
  await expect(handle(page).locator('.material-icons')).toHaveText('drag_indicator');
  const show = page.locator('.thumbnail-pane-edge-show');
  await expect(show).toBeVisible();
  const showBox = await show.boundingBox();
  expect(showBox.width).toBeGreaterThanOrEqual(24);
  expect(showBox.height).toBeGreaterThanOrEqual(24);

  // The button shows the pane at the width it had before the drag that hid it.
  await show.click();
  await expect.poll(() => paneWidth(page)).toBe(300);
  await expect(show).toHaveCount(0);
});

test('a hidden pane is dragged out, a double-click gives the default width, and the keyboard does it all', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await drag(page, -400);
  await expect(pane(page)).toHaveCount(0);

  // Dragged out a little, under the collapse point, it stays hidden; further, it follows.
  await drag(page, 50);
  await expect(pane(page)).toHaveCount(0);
  await drag(page, 260);
  await expect.poll(() => paneWidth(page)).toBe(260);

  await handle(page).dblclick();
  await expect.poll(() => paneWidth(page)).toBe(220);

  // The keyboard, with the page number as the witness that the viewer's own arrow keys stay out.
  const current = page.locator('#thumbnail-1');
  await expect(current).toHaveAttribute('aria-current', 'page');
  await handle(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => paneWidth(page)).toBe(236);
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(() => paneWidth(page)).toBe(284);
  await page.keyboard.press('End');
  await expect.poll(() => paneWidth(page)).toBe(520);
  await page.keyboard.press('Home');
  await expect.poll(() => paneWidth(page)).toBe(196);
  await expect(current).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('ArrowLeft');
  await expect(pane(page)).toHaveCount(0);
  await expect(handle(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => paneWidth(page)).toBe(196);
  await page.keyboard.press('Enter');
  await expect(pane(page)).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => paneWidth(page)).toBe(196);
  await expect(current).toHaveAttribute('aria-current', 'page');
});
