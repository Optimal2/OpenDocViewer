// File: tests/ui/compare-transform.spec.mjs
/**
 * The page's adjustment in the ordinary viewer (utils/compareTransform.js,
 * docs-src/compare-transform.md): the zone at the top-left corner of each compared page writes
 * the page's own zoom (10 % a step) and its own rotation (a quarter turn a step); Ctrl+Arrow
 * turns the active pane's page too. There is no fine-tuning panel and no Fine tuning toggle:
 * the fine steps belong to the overlay and curtain views (tests/ui/compare-overlay.spec.mjs,
 * tests/ui/compare-curtain.spec.mjs). The ordinary viewer shows no page offset. The page's own
 * zoom is a layout size, so a zoomed page is panned by scrolling its pane, to every edge, and
 * Ctrl+wheel changes the shared zoom of both pages. The page's image adjustment is written by
 * the floating image panel, opened from the image button under the pane's ring
 * (ImageAdjustPanel.jsx). The zone's reset is measured to end on the neutral page. The main
 * toolbar holds no image group while the pages have their zones, and holds it with fine tuning
 * turned off.
 * The last test measures frame times for panning
 * and rotating a 300 dpi A4 raster through a stage CSS transform, the path the overlay and
 * curtain views use, and logs the numbers; keep it last.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';
import { closeImagePanel, imageControls } from './compareImageAdjust.mjs';
import {
  expectPaneRotation, expectPaneZoom, paneFrame, paneZone, pressInZone, stepPaneZoom, zoneControl,
} from './paneState.mjs';

/** The image panel's numeric fields by accessible name (English). */
const IMAGE_FIELDS = {
  brightness: 'Brightness in percent (100 = unchanged)',
  contrast: 'Contrast in percent (100 = unchanged)',
  grayscale: 'Grayscale in percent (0 = in color)',
};

/**
 * One image field of a pane's page, in the floating image panel, which is pointed at that page
 * first.
 * @param {import('@playwright/test').Page} page
 * @param {('primary'|'compare')} pane
 * @param {keyof typeof IMAGE_FIELDS} key
 * @returns {Promise<import('@playwright/test').Locator>}
 */
async function imageField(page, pane, key) {
  const scope = await imageControls(paneZone(page, pane));
  return scope.getByRole('spinbutton', { name: IMAGE_FIELDS[key] });
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {{ query?:string, siteConfig?:Object, showToRight?:RegExp }} [options] `query` and
 *   `siteConfig` go to loadSession; `showToRight` matches the context-menu entry in that language.
 */
async function openCompare(page, { query = '', siteConfig = null, showToRight = /show to right/i } = {}) {
  await loadSession(page, { query, siteConfig });
  await expect(page.locator('#thumbnail-1 .thumbnail-image-stage img')).toBeVisible();
  await page.locator('#thumbnail-2').click({ button: 'right' });
  await page.locator('.odv-context-menu-item', { hasText: showToRight }).click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  // No fine-tuning panel in the ordinary viewer, with one page or two.
  await expect(page.locator('.compare-transform-bar')).toHaveCount(0);
}

/** @param {import('@playwright/test').Page} page @param {'primary'|'compare'} pane */
function stageTransform(page, pane) {
  return page.locator(`.document-pane-frame.is-${pane}-pane .document-render-container`)
    .evaluate((node) => /** @type {HTMLElement} */ (node).style.transform);
}

/**
 * The stage's laid-out width in CSS px: the size the pane scrolls over, which no CSS transform
 * changes.
 * @param {import('@playwright/test').Page} page
 * @param {'primary'|'compare'} pane
 * @returns {Promise<number>}
 */
function stageLayoutWidth(page, pane) {
  return page.locator(`.document-pane-frame.is-${pane}-pane .document-render-container`)
    .evaluate((node) => parseFloat(getComputedStyle(node).width));
}

/**
 * The pane's scroll position.
 * @param {import('@playwright/test').Page} page
 * @param {'primary'|'compare'} pane
 * @returns {Promise<Array<number>>}
 */
function paneScroll(page, pane) {
  return page.locator(`.document-pane-frame.is-${pane}-pane .document-render-viewport`)
    .evaluate((node) => [Math.round(node.scrollLeft), Math.round(node.scrollTop)]);
}

test('the zone writes the page zoom and rotation: the zoom is a layout size, and the other page is untouched', async ({ page }) => {
  await openCompare(page);
  const frame = paneFrame(page, 'compare');
  // The page is drawn at its size before it is zoomed.
  await expect(frame.locator('img[data-page-number], canvas[data-page-number]').first()).toBeVisible();
  await expect.poll(() => stageLayoutWidth(page, 'compare')).toBeGreaterThan(100);
  const widthBefore = await stageLayoutWidth(page, 'compare');
  const leftWidthBefore = await stageLayoutWidth(page, 'primary');

  // Two zoom steps: 120 %. The page's own zoom is a layout size: the stage grows by the factor
  // and there is no CSS transform at all.
  await stepPaneZoom(page, 'compare', 100, 120);
  await expect.poll(async () => Math.abs(await stageLayoutWidth(page, 'compare') - widthBefore * 1.2)).toBeLessThan(0.5);
  expect(await stageTransform(page, 'compare')).toBe('');

  // A quarter turn: the canvas draws it, and a whole turn has no CSS residual.
  await pressInZone(page, 'compare', zoneControl(page, 'rotate-right', 'compare'));
  await expectPaneRotation(page, 90, 'compare');
  await expect(frame.locator('canvas[data-page-number]')).toBeVisible();
  expect(await stageTransform(page, 'compare')).toBe('');
  await expectPaneZoom(page, 120, 'compare');

  // The left page is untouched.
  await expectPaneZoom(page, 100, 'primary');
  await expectPaneRotation(page, 0, 'primary');
  expect(await stageTransform(page, 'primary')).toBe('');
  expect(await stageLayoutWidth(page, 'primary')).toBe(leftWidthBefore);

  // Turned back and zoomed out again, the page is as it was: the plain image at its first size.
  await pressInZone(page, 'compare', zoneControl(page, 'rotate-left', 'compare'));
  await expectPaneRotation(page, 0, 'compare');
  await stepPaneZoom(page, 'compare', 120, 100);
  await expect.poll(async () => Math.abs(await stageLayoutWidth(page, 'compare') - widthBefore)).toBeLessThan(0.5);
  await expect(frame.locator('canvas[data-page-number]')).toHaveCount(0);
});

test('a page zoomed on its own is panned to every edge by scrolling, a drag scrolls, and Ctrl+wheel changes the shared zoom', async ({ page }) => {
  await openCompare(page);
  const frame = page.locator('.document-pane-frame.is-compare-pane');
  const viewport = frame.locator('.document-render-viewport');
  /**
   * The point of the page in the middle of the pane, as a fraction of the page on each axis. A
   * page that fits in the pane is shown whole, and its middle counts as the point.
   */
  const middleOfView = () => viewport.evaluate((node) => {
    const stage = /** @type {HTMLElement} */ (node.querySelector('.document-render-container'));
    const axis = (scroll, client, size) => (size <= client ? 0.5 : (scroll + client / 2) / size);
    return [
      axis(node.scrollLeft, node.clientWidth, stage.offsetWidth),
      axis(node.scrollTop, node.clientHeight, stage.offsetHeight),
    ];
  });
  /** How far the middle of the view is from `reference`, as a fraction of the page. */
  const middleMoved = async (reference) => Math.max(...(await middleOfView()).map((value, index) => Math.abs(value - reference[index])));
  // The page is drawn at its size before it is zoomed: a step of a page that has no size yet
  // has no middle to keep.
  await expect(frame.locator('img[data-page-number], canvas[data-page-number]').first()).toBeVisible();
  await expect.poll(() => stageLayoutWidth(page, 'compare')).toBeGreaterThan(100);
  const middleBefore = await middleOfView();
  await stepPaneZoom(page, 'compare', 100, 180);
  // The zoom steps keep the middle of the view where it was.
  await expect.poll(() => middleMoved(middleBefore)).toBeLessThan(0.02);
  // And once more from a scrolled place, where the page no longer fits.
  await viewport.evaluate((node) => { node.scrollLeft = 60; node.scrollTop = 90; });
  const middleScrolled = await middleOfView();
  await stepPaneZoom(page, 'compare', 180, 220);
  await expect.poll(() => middleMoved(middleScrolled)).toBeLessThan(0.02);
  await stepPaneZoom(page, 'compare', 220, 180);

  // The pane scrolls over the whole zoomed page: its scroll size is the stage's size.
  await expect.poll(() => viewport.evaluate((node) => {
    const stage = node.querySelector('.document-render-container');
    return [node.scrollWidth - Math.round(parseFloat(getComputedStyle(stage).width)), node.scrollHeight - Math.round(parseFloat(getComputedStyle(stage).height))]
      .every((difference) => Math.abs(difference) <= 1) && node.scrollWidth > node.clientWidth && node.scrollHeight > node.clientHeight;
  })).toBe(true);
  // No offset and no scale as CSS: nothing of the page lies outside what the pane scrolls over.
  expect(await stageTransform(page, 'compare')).toBe('');

  // Scrolled to each end, how much of the page is cut by the pane's content box on that side.
  const cut = await viewport.evaluate((node) => {
    const surface = node.querySelector('.document-render-container img[data-page-number], .document-render-container canvas');
    const box = () => {
      const outer = node.getBoundingClientRect();
      const left = outer.left + node.clientLeft;
      const top = outer.top + node.clientTop;
      return { left, top, right: left + node.clientWidth, bottom: top + node.clientHeight };
    };
    node.scrollLeft = 0;
    node.scrollTop = 0;
    const start = surface.getBoundingClientRect();
    const result = { left: box().left - start.left, top: box().top - start.top };
    node.scrollLeft = node.scrollWidth;
    node.scrollTop = node.scrollHeight;
    const end = surface.getBoundingClientRect();
    return { ...result, right: end.right - box().right, bottom: end.bottom - box().bottom, gutter: node.clientLeft };
  });
  expect(cut.left).toBeLessThanOrEqual(0.5);
  expect(cut.top).toBeLessThanOrEqual(0.5);
  expect(cut.bottom).toBeLessThanOrEqual(0.5);
  // To the right the pane's scrollbar gutters (scrollbar-gutter: stable both-edges) take up to
  // their own width at the scroll end, as they do for a page zoomed with the shared zoom.
  expect(cut.right).toBeLessThanOrEqual(2 * cut.gutter + 0.5);

  // A drag scrolls the pane: the page follows the pointer.
  await viewport.evaluate((node) => { node.scrollLeft = 120; node.scrollTop = 150; });
  const before = await paneScroll(page, 'compare');
  expect(before).toEqual([120, 150]);
  const box = await frame.boundingBox();
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 40, startY + 25, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => paneScroll(page, 'compare')).toEqual([before[0] - 40, before[1] - 25]);
  expect(await stageTransform(page, 'compare')).toBe('');

  // Another page coming into the pane is not a zoom step: from an unzoomed page, the zoomed
  // page is not shown scrolled to somewhere in its middle.
  await page.locator('#thumbnail-3').click();
  await expect(frame.locator('[data-page-number="3"]')).toBeVisible();
  await expectPaneZoom(page, 100, 'compare');
  await expect.poll(() => paneScroll(page, 'compare')).toEqual([0, 0]);
  await page.locator('#thumbnail-2').click();
  await expect(frame.locator('[data-page-number="2"]')).toBeVisible();
  await expectPaneZoom(page, 180, 'compare');
  await page.waitForTimeout(300);
  expect(await paneScroll(page, 'compare')).toEqual([0, 0]);

  // Ctrl+wheel over the zoomed page changes the shared zoom, never that page's own: both pages
  // grow, and each keeps the zoom of its own that its zone shows.
  const rightWidthBefore = await stageLayoutWidth(page, 'compare');
  const leftWidthBefore = await stageLayoutWidth(page, 'primary');
  await page.mouse.move(startX, startY);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -100);
  await page.keyboard.up('Control');
  await expect.poll(() => stageLayoutWidth(page, 'primary')).toBeGreaterThan(leftWidthBefore);
  await expect.poll(() => stageLayoutWidth(page, 'compare')).toBeGreaterThan(rightWidthBefore);
  await expect.poll(async () => Math.abs(
    (await stageLayoutWidth(page, 'compare')) / rightWidthBefore - (await stageLayoutWidth(page, 'primary')) / leftWidthBefore,
  )).toBeLessThan(0.01);
  await expectPaneZoom(page, 180, 'compare');
  await expectPaneZoom(page, 100, 'primary');
});

test('Ctrl+Arrow turns the active pane a quarter at a time, as the zone does', async ({ page }) => {
  await openCompare(page);
  const frame = page.locator('.document-pane-frame.is-compare-pane');
  await stepPaneZoom(page, 'compare', 100, 110);

  // Ctrl+ArrowRight rotates the active (right) pane by a quarter turn: the canvas draws the 90°,
  // and there is no CSS residual. The next quarter turn makes it 180°.
  await frame.locator('.odv-pane-selector').click();
  await expect(frame.locator('.odv-pane-selector')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Control+ArrowRight');
  await expectPaneRotation(page, 90, 'compare');
  await expect(frame.locator('canvas')).toHaveCount(1);
  expect(await stageTransform(page, 'compare')).toBe('');
  await page.keyboard.press('Control+ArrowRight');
  await expectPaneRotation(page, 180, 'compare');
  // The zone's button takes one quarter back, and the left page was never turned.
  await pressInZone(page, 'compare', zoneControl(page, 'rotate-left', 'compare'));
  await expectPaneRotation(page, 90, 'compare');
  await expectPaneRotation(page, 0, 'primary');
  await expectPaneZoom(page, 110, 'compare');
});

/**
 * Everything a user can observe of the right (compared) page's adjustment: the stage CSS
 * transform, which surface draws the page (canvas = an adjustment or quarter turn is active, plain
 * img = the neutral fast path), the zoom its zone shows, the way it is turned, every numeric
 * field of the image panel, the invert checkbox, whether the image panel's reset has anything
 * to clear, and whether the zone's reset has anything to take back.
 * The left page (kept adjusted on purpose) is captured too, so a reset that reaches the wrong
 * page, or both pages, shows up as well.
 *
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<Object>}
 */
async function captureCompareAdjustment(page) {
  const zoneReset = zoneControl(page, 'reset', 'compare');
  /** @type {Record<string, string>} */
  const fields = {};
  for (const key of Object.keys(IMAGE_FIELDS)) {
    fields[key] = await (await imageField(page, 'compare', /** @type {keyof typeof IMAGE_FIELDS} */ (key))).inputValue();
  }
  // The image panel now points at the right page: its Invert and its reset are read there.
  const image = await imageControls(paneZone(page, 'compare'));
  const invert = await image.getByRole('checkbox', { name: 'Invert colors' }).isChecked();
  const imageResetEnabled = await image.getByRole('button', { name: 'Reset image (brightness, contrast, color)' }).isEnabled();
  const leftBrightness = await (await imageField(page, 'primary', 'brightness')).inputValue();
  return {
    stageTransform: await stageTransform(page, 'compare'),
    canvasCount: await page.locator('.document-pane-frame.is-compare-pane canvas').count(),
    zoom: await paneZone(page, 'compare').locator('.factor').textContent(),
    rotation: await paneFrame(page, 'compare').getAttribute('data-odv-page-rotation'),
    fields,
    invert,
    imageResetEnabled,
    zoneResetIdle: (await zoneReset.getAttribute('aria-disabled')) === 'true',
    leftPage: {
      stageTransform: await stageTransform(page, 'primary'),
      canvasCount: await page.locator('.document-pane-frame.is-primary-pane canvas').count(),
      zoom: await paneZone(page, 'primary').locator('.factor').textContent(),
      brightness: leftBrightness,
    },
  };
}

/**
 * The capture once a reset has landed: polls until it differs from `before` and two consecutive
 * captures agree, so the equality assertions afterwards report the real end state of a divergence
 * instead of timing out on a guess about what it should look like.
 *
 * @param {import('@playwright/test').Page} page
 * @param {Object} before The capture taken just before the reset.
 * @returns {Promise<Object>}
 */
async function captureAfterReset(page, before) {
  const beforeKey = JSON.stringify(before);
  let previous = '';
  await expect.poll(async () => {
    const current = JSON.stringify(await captureCompareAdjustment(page));
    const settled = current === previous && current !== beforeKey;
    previous = current;
    return settled;
  }, { message: 'the reset changed the page and the state settled' }).toBe(true);
  return JSON.parse(previous);
}

test('the zone reset takes a fully adjusted page back to the neutral page, and leaves the other page alone', async ({ page }) => {
  await openCompare(page);
  // The main toolbar has no image group: each page has its controls in its zone.
  await expect(page.locator('.toolbar .editing-tools')).toHaveCount(0);
  /** @param {('primary'|'compare')} pane @param {keyof typeof IMAGE_FIELDS} key @param {string} value */
  const commit = async (pane, key, value) => {
    const input = await imageField(page, pane, key);
    await input.fill(value);
    await input.press('Enter');
  };

  // The left page stays adjusted throughout; the reset may not touch it.
  await stepPaneZoom(page, 'primary', 100, 90);
  await commit('primary', 'brightness', '115');
  await expect(page.locator('.document-pane-frame.is-primary-pane canvas')).toHaveCount(1);

  // The right page: zoom, a quarter turn, brightness, contrast, grayscale and invert.
  await stepPaneZoom(page, 'compare', 100, 130);
  await pressInZone(page, 'compare', zoneControl(page, 'rotate-right', 'compare'));
  await commit('compare', 'brightness', '130');
  await commit('compare', 'contrast', '80');
  await commit('compare', 'grayscale', '40');
  await (await imageControls(paneZone(page, 'compare'))).getByRole('checkbox', { name: 'Invert colors' }).check();
  await expect(await imageField(page, 'compare', 'grayscale')).toHaveValue('40');
  await expect(page.locator('.document-pane-frame.is-compare-pane canvas')).toHaveCount(1);
  const start = await captureCompareAdjustment(page);

  const leftPage = { stageTransform: '', canvasCount: 1, zoom: '90%', brightness: '115' };
  // The reset starts from a really adjusted state, so the end state below means something.
  expect(start).toEqual({
    stageTransform: '',
    canvasCount: 1,
    zoom: '130%',
    rotation: '90',
    fields: { brightness: '130', contrast: '80', grayscale: '40' },
    invert: true,
    imageResetEnabled: true,
    zoneResetIdle: false,
    leftPage,
  });

  // The zone's reset is the last control of the column the right page's ring unfolds.
  await pressInZone(page, 'compare', zoneControl(page, 'reset', 'compare'));
  const after = await captureAfterReset(page, start);
  // The neutral page on the plain <img> fast path, with nothing left for any reset to clear.
  expect(after).toEqual({
    stageTransform: '',
    canvasCount: 0,
    zoom: '100%',
    rotation: '0',
    fields: { brightness: '100', contrast: '100', grayscale: '0' },
    invert: false,
    imageResetEnabled: false,
    zoneResetIdle: true,
    leftPage,
  });
});

for (const toolbarMode of [undefined, 'mirror', 'hide']) {
  test(`the toolbar holds no image group while the pages have their zones (retired toolbarMode: ${toolbarMode})`, async ({ page }) => {
    await openCompare(page, toolbarMode ? { siteConfig: { compare: { adjust: { toolbarMode } } } } : {});
    const toolbar = page.locator('.toolbar');
    const expectNoGroup = async () => {
      await expect(toolbar.locator('.editing-tools')).toHaveCount(0);
      await expect(toolbar.locator('.toolbar-reset-adjustments')).toHaveCount(0);
      for (const name of ['Rotate left 90°', 'Rotate right 90°', 'Adjust brightness', 'Adjust contrast']) {
        await expect(toolbar.getByRole('button', { name, exact: true })).toHaveCount(0);
      }
      await expect(toolbar.locator('.material-icons', { hasText: /^high_quality$/ })).toHaveCount(0);
    };
    // Compare mode: no group, no Fine tuning toggle and no fine-tuning panel.
    await expectNoGroup();
    await expect(page.locator('.fine-tune-toggle')).toHaveCount(0);
    await expect(toolbar.getByRole('button', { name: 'Fine tuning', exact: true })).toHaveCount(0);
    await expect(page.locator('.compare-transform-bar')).toHaveCount(0);
    // Each page has the controls in its zone instead.
    for (const pane of ['primary', 'compare']) {
      const zone = page.locator(`.compare-zoom-zone.is-${pane}`);
      for (const control of ['rotate-left', 'rotate-right', 'resolution', 'reset']) {
        await expect(zone.locator(`[data-odv-zone-control="${control}"]`)).toHaveCount(1);
      }
      await expect(zone.locator(`[data-odv-image-button="${pane}"]`)).toHaveCount(1);
    }
    // One page shown: still no group.
    await page.locator('.compare-button').click();
    await expect(page.locator('.document-pane-frame.is-compare-pane')).toHaveCount(0);
    await expectNoGroup();
  });
}

test('fine tuning turned off: there are no zones, and the toolbar holds the image group', async ({ page }) => {
  await loadSession(page, { siteConfig: { fineTune: { enabled: false } } });
  const frame = page.locator('.document-pane-frame.is-single-pane');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();
  await expect(page.locator('.compare-zoom-zone')).toHaveCount(0);
  await expect(page.locator('.fine-tune-toggle')).toHaveCount(0);

  const tools = page.locator('.toolbar .editing-tools');
  await expect(tools).toBeVisible();
  for (const name of ['Rotate left 90°', 'Rotate right 90°', 'Increase PDF page resolution', 'Adjust brightness', 'Adjust contrast', 'Reset adjustments']) {
    await expect(tools.getByRole('button', { name, exact: true })).toBeVisible();
  }

  // A quarter turn from the toolbar: the page is drawn turned, on a canvas of the turned size.
  const upright = await frame.locator('img[data-page-number]').evaluate((node) => [node.naturalWidth, node.naturalHeight]);
  await tools.getByRole('button', { name: 'Rotate right 90°', exact: true }).click();
  const canvas = frame.locator('canvas[data-page-number]');
  await expect(canvas).toBeVisible();
  await expect.poll(() => canvas.evaluate((node) => node.width > node.height)).toBe(upright[0] < upright[1]);

  // The toolbar reset takes it back: the plain image again.
  await tools.getByRole('button', { name: 'Reset adjustments', exact: true }).click();
  await expect(frame.locator('img[data-page-number]')).toBeVisible();
  await expect(frame.locator('canvas[data-page-number]')).toHaveCount(0);
});

test('dragging a zoomed, adjusted page scrolls its pane without redrawing either page canvas', async ({ page }) => {
  // Count every drawImage onto a page canvas. The draw effect in DocumentRender.jsx depends on
  // its callback props, so a fresh function passed on every viewer render redraws the canvas on
  // each drag step; the drag only scrolls the pane and must draw nothing.
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.drawImage;
    window.__odvPageDraws = 0;
    CanvasRenderingContext2D.prototype.drawImage = function drawImage(...args) {
      if (this.canvas?.closest?.('.document-pane-frame')) window.__odvPageDraws += 1;
      return original.apply(this, args);
    };
  });
  await openCompare(page);
  // Both pages adjusted, so both are drawn on a canvas.
  for (const pane of /** @type {const} */ (['primary', 'compare'])) {
    const brightness = await imageField(page, pane, 'brightness');
    await brightness.fill('120');
    await brightness.press('Enter');
    await expect(page.locator(`.document-pane-frame.is-${pane}-pane canvas`).first()).toBeVisible();
  }
  // The image panel floats over the right page: closed, it is not in the way of the drag.
  await closeImagePanel(page);
  // Zoomed on its own, the right page is larger than its pane and can be dragged around.
  await stepPaneZoom(page, 'compare', 100, 180);
  await page.locator('.document-pane-frame.is-compare-pane .document-render-viewport')
    .evaluate((node) => { node.scrollLeft = 120; node.scrollTop = 150; });
  await page.waitForTimeout(500);
  const scrollBefore = await paneScroll(page, 'compare');
  expect(scrollBefore).toEqual([120, 150]);

  const box = await page.locator('.document-pane-frame.is-compare-pane').boundingBox();
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.evaluate(() => { window.__odvPageDraws = 0; });
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 40, startY + 25, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => paneScroll(page, 'compare')).toEqual([scrollBefore[0] - 40, scrollBefore[1] - 25]);
  // Read right after the drag has ended (two frames), so no unrelated later redraw can land in the count.
  const draws = await page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(window.__odvPageDraws)));
  }));
  // eslint-disable-next-line no-console
  console.log(`[compare-transform redraws] 8-step drag of a zoomed, adjusted page, page-canvas draws: ${draws}`);
  expect(draws).toBe(0);
});

test('frame times: panning and rotating a 300 dpi A4 raster through the stage CSS transform', async ({ page }, testInfo) => {
  await openCompare(page);
  const result = await page.evaluate(async () => {
    const stage = /** @type {HTMLElement} */ (document.querySelector('.document-pane-frame.is-compare-pane .document-render-container'));
    // 300 dpi A4 = 2480 × 3508 px, drawn once (as the viewer does) and never redrawn while moving.
    const canvas = document.createElement('canvas');
    canvas.width = 2480;
    canvas.height = 3508;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1f2937';
    ctx.font = '36px serif';
    for (let y = 120; y < canvas.height; y += 54) ctx.fillText('Lorem ipsum dolor sit amet, consectetur adipiscing elit — 300 dpi A4 '.repeat(2), 120, y);
    Object.assign(canvas.style, { position: 'absolute', top: '0', left: '0', transform: 'scale(0.25)', transformOrigin: 'top left' });
    stage.replaceChildren(canvas);
    Object.assign(stage.style, { width: '620px', height: '877px', transformOrigin: '310px 438.5px', willChange: 'transform' });

    const frames = 240;
    const deltas = [];
    await new Promise((resolve) => {
      let i = 0;
      let last = 0;
      const step = (now) => {
        if (last) deltas.push(now - last);
        last = now;
        if (i >= frames) { resolve(); return; }
        const dx = (i % 120) * 1.5;
        const rotation = ((i % 90) - 45) / 10;
        stage.style.transform = `scale(1.25) translate(${dx}px, ${dx / 2}px) rotate(${rotation}deg)`;
        i += 1;
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    const sorted = deltas.slice().sort((a, b) => a - b);
    const pick = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
    return {
      frames: deltas.length,
      medianMs: Math.round(pick(0.5) * 100) / 100,
      p95Ms: Math.round(pick(0.95) * 100) / 100,
      maxMs: Math.round(sorted[sorted.length - 1] * 100) / 100,
      fps: Math.round(1000 / pick(0.5)),
    };
  });
  // eslint-disable-next-line no-console
  console.log(`[compare-transform perf] 300 dpi A4 (2480x3508) pan+rotate: ${JSON.stringify(result)}`);
  await testInfo.attach('compare-transform-perf.json', { body: JSON.stringify(result), contentType: 'application/json' });
  expect(result.frames).toBe(240);
  // Interactive: median at least ~30 fps even on a loaded CI runner.
  expect(result.medianMs).toBeLessThan(34);
});
