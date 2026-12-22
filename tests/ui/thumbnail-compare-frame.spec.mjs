// File: tests/ui/thumbnail-compare-frame.spec.mjs
/**
 * The frame of a thumbnail in compare mode (src/styles/layout.css, `.thumbnail-option-frame` and
 * `.thumbnail-wrapper`). A page shown in the left pane has the left pane's colour all around and
 * one shown in the right pane the right pane's. A page shown in both panes has the left pane's
 * colour on its left half and the right pane's on its right half, and no third colour. The two
 * meet softly: over the 20px in the middle the line goes from one colour to the other, and
 * every pixel of it is between the two, at an even and at an odd width. Measured in painted
 * pixels, in the default theme and in the dark one. The row is the same size in all states.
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
  // The frame fades, from the element round the page button: measure it when all of it has arrived.
  if (settle) await wrapper.evaluate((node) => Promise.all(node.parentElement.getAnimations({ subtree: true }).map((animation) => animation.finished)));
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
    // Where the colours meet: the frame's top and bottom lines, every second pixel of the
    // 20px in the middle and a little outside them.
    seam: [-12, -10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12].flatMap((offset) => [pixel(clip.width / 2 + offset, top), pixel(clip.width / 2 + offset, bottom)]),
    // The same lines just outside those 20px, and in their middle.
    beforeSeam: pixel(clip.width / 2 - 13, top),
    midSeam: pixel(clip.width / 2, top),
    afterSeam: pixel(clip.width / 2 + 13, top),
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
    // Where the colours meet, the line goes from one to the other: it is the left colour just
    // before the 20px in the middle, the right colour just after, and neither in the middle.
    expect(distance(both.beforeSeam, colours.primary)).toBeLessThanOrEqual(6);
    expect(distance(both.afterSeam, colours.compare)).toBeLessThanOrEqual(6);
    expect(distance(both.midSeam, colours.primary)).toBeGreaterThan(40);
    expect(distance(both.midSeam, colours.compare)).toBeGreaterThan(40);
    // Every pixel on the way is between the two: no ground and no third colour, at this width
    // and at one pixel less, one of which is odd.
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

/** The class the element round the page button has for each of the page button's. */
const FRAME_CLASS = { 'selected-primary': 'in-primary-pane', 'selected-compare': 'in-compare-pane' };

/**
 * Change the classes of a page button and of the element round it as a pane coming or going
 * does, and stop the fades that start halfway. Returns what fades: one entry per transition,
 * `frame:--odv-thumbnail-frame-right` for a colour of the frame and `button:border-top-color`
 * for the page button's own border.
 * @param {import('@playwright/test').Locator} wrapper
 * @param {{ add?:Array<string>, remove?:Array<string> }} change
 * @returns {Promise<Array<{ name:string, duration:number }>>}
 */
function changeAndStopHalfway(wrapper, change) {
  return wrapper.evaluate((node, { add = [], remove = [], frameClass }) => {
    const frame = node.parentElement;
    getComputedStyle(node).backgroundImage;
    node.classList.remove(...remove);
    node.classList.add(...add);
    frame.classList.remove(...remove.map((name) => frameClass[name]).filter(Boolean));
    frame.classList.add(...add.map((name) => frameClass[name]).filter(Boolean));
    getComputedStyle(node).backgroundImage;
    return frame.getAnimations({ subtree: true }).map((animation) => {
      const duration = Number(animation.effect.getTiming().duration);
      animation.pause();
      animation.currentTime = duration / 2;
      return { name: `${animation.effect.target === frame ? 'frame' : 'button'}:${animation.transitionProperty}`, duration };
    });
  }, { ...change, frameClass: FRAME_CLASS });
}

/** @param {import('@playwright/test').Locator} wrapper */
const finishFades = (wrapper) => wrapper.evaluate((node) => node.parentElement.getAnimations({ subtree: true }).forEach((animation) => animation.finish()));

test('the frame fades half by half: the half that keeps its colour stands still', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.thumbnails-container .thumbnail-wrapper')).toHaveCount(4);
  const colours = await sideColours(page);
  await page.locator('.toolbar .compare-button').click();
  await expect(page.locator('#thumbnail-1')).toHaveClass(/selected-dual/);
  const both = await framePixels(page, 'thumbnail-1');

  // The right pane leaves the page. Only the right half's colour fades, over 0.2 s; the left
  // half's and the page button's own border have nothing to do.
  const leaving = await changeAndStopHalfway(page.locator('#thumbnail-1'), { remove: ['selected-compare', 'selected-dual'] });
  expect(leaving).toEqual([{ name: 'frame:--odv-thumbnail-frame-right', duration: 200 }]);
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

  // A pane comes to a page that none showed: both halves fade in, and the page button's own
  // grey border fades out over them.
  const before = await framePixels(page, 'thumbnail-2');
  const arriving = await changeAndStopHalfway(page.locator('#thumbnail-2'), { add: ['selected-compare'] });
  for (const half of ['left', 'right']) expect(arriving.map((fade) => fade.name)).toContain(`frame:--odv-thumbnail-frame-${half}`);
  expect(arriving.map((fade) => fade.name)).toContain('button:border-top-color');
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
  // Nor on a page that no pane showed: the button's own grey line gives way at once.
  await framePixels(page, 'thumbnail-2');
  const arriving = await changeAndStopHalfway(page.locator('#thumbnail-2'), { add: ['selected-compare'] });
  expect(arriving).toEqual([]);
});
