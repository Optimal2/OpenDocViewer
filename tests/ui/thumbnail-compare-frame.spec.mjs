// File: tests/ui/thumbnail-compare-frame.spec.mjs
/**
 * The frame of a thumbnail in compare mode (src/styles/layout.css, `.thumbnail-wrapper.selected-*`).
 * A page shown in the left pane has the left pane's colour all around and one shown in the right
 * pane the right pane's. A page shown in both panes has the two frames cut in half: the left
 * pane's colour on the left half and the right pane's on the right half, and no third colour.
 * Measured in painted pixels, in the default theme and in the dark one. The row is the same
 * size in all three states. Where the halves meet, at an even and at an odd width, every pixel
 * of the frame is one of the two colours or between them: the ground does not show through.
 *
 * The frame fades, each half on its own: a page that goes from both panes to the left one keeps
 * its left half as it is while the right half goes from the right pane's colour to the left
 * pane's, and the frame of a page that a pane comes to fades in. Measured with the fade stopped
 * halfway.
 */
import { test, expect } from '@playwright/test';
import { decode as decodePng } from 'fast-png';
import { loadSession } from './fixtureSession.mjs';
import { closeSettings, openSettings } from './settingsDialog.mjs';

/** Outside the frame's 3px border, far enough to hold the 3px halo. */
const HALO = 3;

/** @param {string} hex  #rrggbb */
const rgb = (hex) => [1, 3, 5].map((start) => parseInt(hex.trim().slice(start, start + 2), 16));

/** @param {Array<number>} a @param {Array<number>} b */
const distance = (a, b) => Math.max(...a.map((channel, index) => Math.abs(channel - b[index])));

/**
 * How far a colour is from the line between two others: 0 for either of them and for every
 * blend of the two, large for a blend with a third colour such as the ground.
 * @param {Array<number>} colour @param {Array<number>} a @param {Array<number>} b
 */
function distanceFromBlend(colour, a, b) {
  let nearest = Infinity;
  for (let step = 0; step <= 100; step += 1) {
    const blend = a.map((channel, index) => channel + (b[index] - channel) * (step / 100));
    nearest = Math.min(nearest, distance(colour, blend));
  }
  return nearest;
}

/** @param {import('@playwright/test').Page} page */
async function sideColours(page) {
  const [primary, compare] = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return [style.getPropertyValue('--thumbnail-primary-color'), style.getPropertyValue('--thumbnail-compare-color')];
  });
  return { primary: rgb(primary), compare: rgb(compare) };
}

/**
 * The painted colour in the middle of the frame's border at eight places: the middle of each
 * side, and a quarter in from each end of the top and the bottom.
 * @param {import('@playwright/test').Page} page
 * @param {string} id  The page button's id, e.g. `thumbnail-1`.
 * @param {{ settle?:boolean }} [options]  `settle: false` measures at once, e.g. a stopped fade.
 */
async function framePixels(page, id, { settle = true } = {}) {
  const wrapper = page.locator(`#${id}`);
  await expect(wrapper).toBeVisible();
  // Clear of the list: a hovered page button has its own frame.
  await page.mouse.move(700, 450);
  // The frame fades, and its halves are pseudo-elements: measure it when all of it has arrived.
  if (settle) await wrapper.evaluate((node) => Promise.all(node.getAnimations({ subtree: true }).map((animation) => animation.finished)));
  const box = await wrapper.boundingBox();
  const clip = {
    x: Math.round(box.x) - HALO, y: Math.round(box.y) - HALO,
    width: Math.round(box.width) + 2 * HALO, height: Math.round(box.height) + 2 * HALO,
  };
  // A page button that reaches below the window has no pixels to measure there.
  expect(clip.y + clip.height, `${id} is whole in the window`).toBeLessThanOrEqual(page.viewportSize().height);
  const png = decodePng(await page.screenshot({ clip }));
  const pixel = (x, y) => {
    const at = (Math.round(y) * png.width + Math.round(x)) * png.channels;
    return Array.from(png.data.slice(at, at + 3));
  };
  // The border is 3px wide: its middle is one pixel in from the box's edge.
  const [left, right, top, bottom] = [HALO + 1, clip.width - HALO - 2, HALO + 1, clip.height - HALO - 2];
  const [quarter, threeQuarters, middleY] = [clip.width * 0.25, clip.width * 0.75, clip.height / 2];
  return {
    size: [Math.round(box.width), Math.round(box.height)],
    left: pixel(left, middleY),
    right: pixel(right, middleY),
    topLeft: pixel(quarter, top),
    topRight: pixel(threeQuarters, top),
    bottomLeft: pixel(quarter, bottom),
    bottomRight: pixel(threeQuarters, bottom),
    // The halo, one pixel outside the border.
    haloLeft: pixel(1, middleY),
    haloRight: pixel(clip.width - 2, middleY),
    // The seam: the frame's top and bottom lines, four pixels either side of the middle.
    seam: [-4, -3, -2, -1, 0, 1, 2, 3].flatMap((offset) => [pixel(clip.width / 2 + offset, top), pixel(clip.width / 2 + offset, bottom)]),
  };
}

/** @param {Object} frame  From framePixels. @param {Array<number>} leftColour @param {Array<number>} rightColour */
function expectFrame(frame, leftColour, rightColour) {
  for (const place of ['left', 'topLeft', 'bottomLeft']) expect(distance(frame[place], leftColour), place).toBeLessThanOrEqual(6);
  for (const place of ['right', 'topRight', 'bottomRight']) expect(distance(frame[place], rightColour), place).toBeLessThanOrEqual(6);
}

for (const theme of [null, 'Dark']) {
  test(`a page shown in both panes has the left pane's colour on its left half and the right pane's on its right half (${theme || 'default'} theme)`, async ({ page }) => {
    await loadSession(page, { siteConfig: {} });
    await expect(page.locator('.thumbnails-container .thumbnail-wrapper')).toHaveCount(4);
    if (theme) {
      const settings = await openSettings(page, 'general');
      await settings.getByRole('radio', { name: theme, exact: true }).check();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme.toLowerCase());
      await closeSettings(page);
    }
    const colours = await sideColours(page);
    // The two sides are two colours, or this test would say nothing.
    expect(distance(colours.primary, colours.compare)).toBeGreaterThan(60);

    // Compare mode opens with the same page in both panes.
    await page.locator('.toolbar .compare-button').click();
    await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
    await expect(page.locator('#thumbnail-1')).toHaveClass(/selected-dual/);
    const both = await framePixels(page, 'thumbnail-1');
    expectFrame(both, colours.primary, colours.compare);
    // Each half has its own side's halo: the two differ, as the two frames' halos do.
    expect(distance(both.haloLeft, both.haloRight)).toBeGreaterThan(10);
    // Where the halves meet the line is whole, at this width and at one pixel less, one of
    // which is odd.
    for (const pixel of both.seam) expect(distanceFromBlend(pixel, colours.primary, colours.compare), 'seam').toBeLessThanOrEqual(8);
    await page.locator('#thumbnail-1').evaluate((node) => { node.style.width = `${node.getBoundingClientRect().width - 1}px`; });
    const narrower = await framePixels(page, 'thumbnail-1');
    expect(narrower.size[0]).toBe(both.size[0] - 1);
    expectFrame(narrower, colours.primary, colours.compare);
    for (const pixel of narrower.seam) expect(distanceFromBlend(pixel, colours.primary, colours.compare), 'seam, one pixel narrower').toBeLessThanOrEqual(8);
    await page.locator('#thumbnail-1').evaluate((node) => { node.style.width = ''; });
    const unselected = await framePixels(page, 'thumbnail-2');

    // The right pane moves to page 2: each page has its own pane's colour all around.
    await page.locator('#thumbnail-2').click({ button: 'right' });
    await page.locator('.odv-context-menu-item', { hasText: /show to right/i }).click();
    await expect(page.locator('.document-pane-frame.is-compare-pane [data-page-number="2"]')).toBeVisible();
    await expect(page.locator('#thumbnail-1')).not.toHaveClass(/selected-dual/);
    const leftOnly = await framePixels(page, 'thumbnail-1');
    const rightOnly = await framePixels(page, 'thumbnail-2');
    expectFrame(leftOnly, colours.primary, colours.primary);
    expectFrame(rightOnly, colours.compare, colours.compare);

    // The halo of each half is the halo that side has alone.
    expect(distance(both.haloLeft, leftOnly.haloLeft)).toBeLessThanOrEqual(6);
    expect(distance(both.haloRight, rightOnly.haloRight)).toBeLessThanOrEqual(6);
    // No state changes the size of a page button, so the list does not move. The rows are
    // not all the same height, so each page button is compared with itself.
    expect(both.size).toEqual(leftOnly.size);
    expect(rightOnly.size).toEqual(unselected.size);
  });
}

/**
 * Change a page button's classes as a pane coming or going does, and stop the fades that start
 * halfway. Returns what fades: one entry per transition, `::before:border-top-color` for a half
 * and `:border-top-color` for the page button itself.
 * @param {import('@playwright/test').Locator} wrapper
 * @param {{ add?:Array<string>, remove?:Array<string> }} change
 * @returns {Promise<Array<{ name:string, duration:number }>>}
 */
function changeAndStopHalfway(wrapper, change) {
  return wrapper.evaluate((node, { add = [], remove = [] }) => {
    getComputedStyle(node, '::before').borderTopColor;
    node.classList.remove(...remove);
    node.classList.add(...add);
    getComputedStyle(node, '::before').borderTopColor;
    return node.getAnimations({ subtree: true }).map((animation) => {
      const duration = Number(animation.effect.getTiming().duration);
      animation.pause();
      animation.currentTime = duration / 2;
      return { name: `${animation.effect.pseudoElement || ''}:${animation.transitionProperty}`, duration };
    });
  }, change);
}

/** @param {import('@playwright/test').Locator} wrapper */
const finishFades = (wrapper) => wrapper.evaluate((node) => node.getAnimations({ subtree: true }).forEach((animation) => animation.finish()));

test('the frame fades half by half: the half that keeps its colour stands still', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.thumbnails-container .thumbnail-wrapper')).toHaveCount(4);
  const colours = await sideColours(page);
  await page.locator('.toolbar .compare-button').click();
  await expect(page.locator('#thumbnail-1')).toHaveClass(/selected-dual/);
  const both = await framePixels(page, 'thumbnail-1');

  // The right pane leaves the page. Only the right half fades, over 0.2 s, line and halo; the
  // left half and the page button's own border have nothing to do.
  const leaving = await changeAndStopHalfway(page.locator('#thumbnail-1'), { remove: ['selected-compare', 'selected-dual'] });
  expect(leaving.map((fade) => fade.name).sort()).toEqual([
    '::after:border-bottom-color', '::after:border-left-color', '::after:border-right-color', '::after:border-top-color', '::after:box-shadow',
  ]);
  expect(leaving.every((fade) => fade.duration === 200)).toBe(true);
  const halfway = await framePixels(page, 'thumbnail-1', { settle: false });
  // The left half is what it was, line and halo.
  for (const place of ['left', 'topLeft', 'bottomLeft', 'haloLeft']) expect(distance(halfway[place], both[place]), place).toBeLessThanOrEqual(2);
  // The right half is between the two colours: neither yet, and no third colour or ground in it.
  for (const place of ['right', 'topRight', 'bottomRight']) {
    expect(distanceFromBlend(halfway[place], colours.primary, colours.compare), place).toBeLessThanOrEqual(8);
    expect(distance(halfway[place], colours.primary), place).toBeGreaterThan(30);
    expect(distance(halfway[place], colours.compare), place).toBeGreaterThan(30);
  }
  await finishFades(page.locator('#thumbnail-1'));
  const leftOnly = await framePixels(page, 'thumbnail-1');
  expectFrame(leftOnly, colours.primary, colours.primary);

  // A pane comes to a page that none showed: both halves fade in, and so does the halo. The
  // page button's own grey border fades out under them.
  const before = await framePixels(page, 'thumbnail-2');
  const arriving = await changeAndStopHalfway(page.locator('#thumbnail-2'), { add: ['selected-compare'] });
  for (const half of ['::before', '::after']) {
    expect(arriving.map((fade) => fade.name)).toContain(`${half}:border-top-color`);
    expect(arriving.map((fade) => fade.name)).toContain(`${half}:box-shadow`);
  }
  expect(arriving.map((fade) => fade.name)).toContain(':border-top-color');
  const arrivingHalfway = await framePixels(page, 'thumbnail-2', { settle: false });
  for (const place of ['left', 'right']) {
    expect(distance(arrivingHalfway[place], before[place]), place).toBeGreaterThan(20);
    expect(distance(arrivingHalfway[place], colours.compare), place).toBeGreaterThan(20);
  }
  // Both halves are equally far in: the frame does not come in from one side.
  expect(distance(arrivingHalfway.left, arrivingHalfway.right)).toBeLessThanOrEqual(6);
  await finishFades(page.locator('#thumbnail-2'));
  expectFrame(await framePixels(page, 'thumbnail-2'), colours.compare, colours.compare);
});

test('with less motion asked for, the frame does not fade', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.thumbnails-container .thumbnail-wrapper')).toHaveCount(4);
  await page.locator('.toolbar .compare-button').click();
  await expect(page.locator('#thumbnail-1')).toHaveClass(/selected-dual/);
  await framePixels(page, 'thumbnail-1');
  const leaving = await changeAndStopHalfway(page.locator('#thumbnail-1'), { remove: ['selected-compare', 'selected-dual'] });
  expect(leaving).toEqual([]);
});
