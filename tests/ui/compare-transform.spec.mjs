// File: tests/ui/compare-transform.spec.mjs
/**
 * The page's adjustment in the ordinary viewer (utils/compareTransform.js,
 * docs-src/compare-transform.md): the toolbar's Fine tuning toggle gives each compared page one
 * adjustment panel whose numeric fields, fine buttons, 90° quick buttons and Ctrl+wheel write the
 * page's own zoom and its own rotation. The ordinary viewer shows no page offset: the alignment
 * belongs to the overlay and curtain views, which also have a rotation of their own
 * (tests/ui/compare-overlay.spec.mjs). The page's own
 * zoom is a layout size, so a zoomed page is panned by scrolling its pane, to every edge; only a
 * fine angle is a CSS transform on the page stage. The page's image adjustment is written by the
 * floating image panel, opened from the image button under the pane's ring
 * (ImageAdjustPanel.jsx). Each group of the panel has its own reset; the main toolbar's reset
 * and the panel's full reset are measured to end in the same state, and both
 * compare.adjust.toolbarMode values are covered. The last test measures frame times for panning
 * and rotating a 300 dpi A4 raster through a stage CSS transform, the path the overlay and
 * curtain views use, and logs the numbers; keep it last.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';
import { closeImagePanel, imageControls } from './compareImageAdjust.mjs';

/** The panel's numeric fields by accessible name (English). */
const PANEL_FIELDS = {
  zoom: 'Page zoom in percent',
  rotation: 'Rotation in degrees',
  brightness: 'Brightness in percent (100 = unchanged)',
  contrast: 'Contrast in percent (100 = unchanged)',
  grayscale: 'Grayscale in percent (0 = in color)',
};
const IMAGE_KEYS = new Set(['brightness', 'contrast', 'grayscale']);

/**
 * One field of a page: the layout fields are in the page's panel (`bar`), the image fields in
 * the floating image panel, which is pointed at that page first.
 * @param {import('@playwright/test').Locator} bar
 * @param {keyof typeof PANEL_FIELDS} key
 * @returns {Promise<import('@playwright/test').Locator>}
 */
async function panelField(bar, key) {
  const scope = IMAGE_KEYS.has(key) ? await imageControls(bar) : bar;
  return scope.getByRole('spinbutton', { name: PANEL_FIELDS[key] });
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {{ query?:string, siteConfig?:Object, showToRight?:RegExp }} [options] `query` and
 *   `siteConfig` go to loadSession; `showToRight` matches the context-menu entry in that language.
 */
async function openCompare(page, { query = '', siteConfig = null, showToRight = /show to right/i } = {}) {
  await loadSession(page, { query, siteConfig });
  await expect(page.locator('#thumbnail-1 .thumbnail-image-stage img')).toBeVisible();
  // Not in compare mode yet: no fine-tuning bar anywhere.
  await expect(page.locator('.compare-transform-bar')).toHaveCount(0);
  await page.locator('#thumbnail-2').click({ button: 'right' });
  await page.locator('.odv-context-menu-item', { hasText: showToRight }).click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  // The one switch: it shows the panel of both pages.
  await page.locator('.fine-tune-toggle').click();
  await expect(page.locator('.compare-transform-bar .compare-transform-controls')).toHaveCount(2);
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

test('fine-tuning bar: numeric fields and fine buttons write the page zoom and rotation', async ({ page }) => {
  await openCompare(page);
  const bar = page.locator('.compare-transform-bar.is-compare');
  await expect(page.locator('.compare-transform-bar')).toHaveCount(2);
  // No switch of its own: the toolbar toggle is the only one.
  await expect(page.locator('.compare-transform-toggle')).toHaveCount(0);
  // The ordinary viewer shows no page offset: no position fields and no move control.
  await expect(bar.getByRole('spinbutton', { name: /offset in pixels/ })).toHaveCount(0);
  await expect(bar.getByRole('button', { name: /Move the page/ })).toHaveCount(0);
  await expect(bar.getByRole('button', { name: /Reset position/ })).toHaveCount(0);

  // Rotation 0.5 degrees typed with a decimal comma, committed with Enter.
  const rotation = bar.getByRole('spinbutton', { name: 'Rotation in degrees' });
  await rotation.fill('0,5');
  await rotation.press('Enter');
  await expect.poll(() => stageTransform(page, 'compare')).toBe('scale(1) translate(0px, 0px) rotate(0.5deg)');
  await expect(rotation).toHaveValue('0.5');

  // Fine rotate button: -0.1 degrees, Shift: -1 degree.
  await bar.getByRole('button', { name: 'Rotate 0.1° counter-clockwise (Shift: 1°)' }).click();
  await expect(rotation).toHaveValue('0.4');
  await bar.getByRole('button', { name: 'Rotate 0.1° counter-clockwise (Shift: 1°)' }).click({ modifiers: ['Shift'] });
  await expect(rotation).toHaveValue('-0.6');

  // Zoom field, 0.1 % resolution. The page's own zoom is a layout size: the stage grows by the
  // factor and the CSS transform keeps only the fine angle.
  const widthBefore = await stageLayoutWidth(page, 'compare');
  const leftWidthBefore = await stageLayoutWidth(page, 'primary');
  const zoom = bar.getByRole('spinbutton', { name: 'Page zoom in percent' });
  await zoom.fill('101.5');
  await zoom.press('Enter');
  await expect(zoom).toHaveValue('101.5');
  await expect.poll(async () => Math.abs(await stageLayoutWidth(page, 'compare') - widthBefore * 1.015)).toBeLessThan(0.5);
  await expect.poll(() => stageTransform(page, 'compare')).toBe('scale(1) translate(0px, 0px) rotate(-0.6deg)');

  // The left page is untouched.
  expect(await stageTransform(page, 'primary')).toBe('');
  expect(await stageLayoutWidth(page, 'primary')).toBe(leftWidthBefore);

  // Each group's own reset clears that group and leaves the other.
  await bar.getByRole('button', { name: 'Reset rotation (0°)', exact: true }).click();
  await expect.poll(() => stageTransform(page, 'compare')).toBe('');
  await expect(zoom).toHaveValue('101.5');
  await expect.poll(async () => Math.abs(await stageLayoutWidth(page, 'compare') - widthBefore * 1.015)).toBeLessThan(0.5);
  await bar.getByRole('button', { name: 'Reset zoom (100 %)', exact: true }).click();
  await expect(zoom).toHaveValue('100.0');
  await expect.poll(async () => Math.abs(await stageLayoutWidth(page, 'compare') - widthBefore)).toBeLessThan(0.5);
});

test('a page zoomed on its own is panned to every edge by scrolling, a drag scrolls, and Ctrl+wheel zooms only that page', async ({ page }) => {
  await openCompare(page);
  const bar = page.locator('.compare-transform-bar.is-compare');
  const frame = page.locator('.document-pane-frame.is-compare-pane');
  const viewport = frame.locator('.document-render-viewport');
  const zoom = bar.getByRole('spinbutton', { name: 'Page zoom in percent' });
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
  await zoom.fill('180');
  await zoom.press('Enter');
  await expect(zoom).toHaveValue('180.0');
  // The zoom step keeps the middle of the view where it was.
  await expect.poll(() => middleMoved(middleBefore)).toBeLessThan(0.01);
  // And once more from a scrolled place, where the page no longer fits.
  await viewport.evaluate((node) => { node.scrollLeft = 60; node.scrollTop = 90; });
  const middleScrolled = await middleOfView();
  await zoom.fill('220');
  await zoom.press('Enter');
  await expect(zoom).toHaveValue('220.0');
  await expect.poll(() => middleMoved(middleScrolled)).toBeLessThan(0.01);
  await zoom.fill('180');
  await zoom.press('Enter');
  await expect(zoom).toHaveValue('180.0');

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

  // A drag scrolls the pane, also while fine tuning is shown: the page follows the pointer.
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

  // Ctrl+wheel over the fine-tuned page: +1 % per notch, base zoom (left page size) unchanged.
  const primaryWidthBefore = await stageLayoutWidth(page, 'primary');
  await page.mouse.move(startX, startY);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -100);
  await page.keyboard.up('Control');
  await expect(zoom).toHaveValue('181.0');
  expect(await stageLayoutWidth(page, 'primary')).toBe(primaryWidthBefore);

  // Another page coming into the pane is not a zoom step: from an unzoomed page, the zoomed
  // page is not shown scrolled to somewhere in its middle.
  await page.locator('#thumbnail-3').click();
  await expect(frame.locator('[data-page-number="3"]')).toBeVisible();
  await expect(zoom).toHaveValue('100.0');
  await expect.poll(() => paneScroll(page, 'compare')).toEqual([0, 0]);
  await page.locator('#thumbnail-2').click();
  await expect(frame.locator('[data-page-number="2"]')).toBeVisible();
  await expect(zoom).toHaveValue('181.0');
  await page.waitForTimeout(300);
  expect(await paneScroll(page, 'compare')).toEqual([0, 0]);

  // Hiding fine tuning leaves the page's zoom and hands Ctrl+wheel back to the shared zoom.
  await page.locator('.fine-tune-toggle').click();
  await expect(frame).not.toHaveAttribute('data-odv-transform-wheel', 'on');
  await expect(page.locator('.document-pane-frame.is-primary-pane')).not.toHaveAttribute('data-odv-transform-wheel', 'on');
});

test('the 90 degree preset and the pane zoom preset write what the panel shows', async ({ page }) => {
  await openCompare(page);
  const bar = page.locator('.compare-transform-bar.is-compare');
  const zoom = bar.getByRole('spinbutton', { name: 'Page zoom in percent' });
  const frame = page.locator('.document-pane-frame.is-compare-pane');
  await frame.locator('.odv-pane-selector').hover();
  await frame.getByRole('button', { name: 'Increase pane zoom' }).click();
  await expect(zoom).toHaveValue('110.0');

  // Ctrl+ArrowRight rotates the active (right) pane by a quarter turn: the canvas draws the 90°,
  // a fine step on top only adds a CSS residual, and the next quarter turn keeps that residual.
  const rotation = bar.getByRole('spinbutton', { name: 'Rotation in degrees' });
  await frame.locator('.odv-pane-selector').click();
  await expect(frame.locator('.odv-pane-selector')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Control+ArrowRight');
  await expect(rotation).toHaveValue('90.0');
  await expect(frame.locator('canvas')).toHaveCount(1);
  await bar.getByRole('button', { name: 'Rotate 0.1° clockwise (Shift: 1°)' }).click();
  await expect(rotation).toHaveValue('90.1');
  await expect.poll(() => stageTransform(page, 'compare')).toBe('scale(1) translate(0px, 0px) rotate(0.1deg)');
  await frame.locator('.odv-pane-selector').click();
  await page.keyboard.press('Control+ArrowRight');
  await expect(rotation).toHaveValue('-179.9');
});

test('the panel 90° quick button keeps the fine rotation: 4,6° + 90° reads 94,6 (Swedish)', async ({ page }) => {
  await openCompare(page, { query: 'lng=sv', showToRight: /visa till höger/i });
  const bar = page.locator('.compare-transform-bar.is-compare');
  const rotation = bar.getByRole('spinbutton', { name: 'Rotation i grader' });
  await rotation.fill('4,6');
  await rotation.press('Enter');
  await expect(rotation).toHaveValue('4,6');

  // The clockwise quick button sits right of the field and adds a quarter turn on top of the fine part.
  await bar.getByRole('button', { name: 'Rotera höger 90°' }).click();
  await expect(rotation).toHaveValue('94,6');
  // The canvas draws the quarter turn; the CSS keeps only the 4.6° residual.
  await expect(page.locator('.document-pane-frame.is-compare-pane canvas')).toHaveCount(1);
  await expect.poll(() => stageTransform(page, 'compare')).toBe('scale(1) translate(0px, 0px) rotate(4.6deg)');

  // The counter-clockwise quick button takes it back to 4,6.
  await bar.getByRole('button', { name: 'Rotera vänster 90°' }).click();
  await expect(rotation).toHaveValue('4,6');
});

/**
 * Everything a user can observe of the right (compared) page's adjustment: the stage CSS
 * transform, which surface draws the page (canvas = an adjustment or quarter turn is active, plain
 * img = the neutral fast path), every numeric field of the panel, the invert checkbox, the
 * enabled state of the four resets, and the toolbar's mirrored state (value chips, is-active).
 * The left page (kept adjusted on purpose) is captured too, so a reset that reaches the wrong
 * page, or both pages, shows up as well.
 *
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<Object>}
 */
async function captureCompareAdjustment(page) {
  const bar = page.locator('.compare-transform-bar.is-compare');
  const leftBar = page.locator('.compare-transform-bar.is-primary');
  const tools = page.locator('.toolbar .editing-tools');
  /** @type {Record<string, string>} */
  const fields = {};
  for (const key of Object.keys(PANEL_FIELDS)) {
    fields[key] = await (await panelField(bar, /** @type {keyof typeof PANEL_FIELDS} */ (key))).inputValue();
  }
  // The image panel now points at the right page: its Invert and its reset are read there.
  const image = await imageControls(bar);
  const invert = await image.getByRole('checkbox', { name: 'Invert colors' }).isChecked();
  const imageResetEnabled = await image.getByRole('button', { name: 'Reset image (brightness, contrast, color)' }).isEnabled();
  const leftBrightness = await (await panelField(leftBar, 'brightness')).inputValue();
  /** @param {import('@playwright/test').Locator} locator */
  const isActive = async (locator) => /\bis-active\b/.test(String(await locator.getAttribute('class')));
  return {
    stageTransform: await stageTransform(page, 'compare'),
    canvasCount: await page.locator('.document-pane-frame.is-compare-pane canvas').count(),
    fields,
    invert,
    resetsEnabled: {
      all: await bar.getByRole('button', { name: 'Reset all (layout and image)' }).isEnabled(),
      zoom: await bar.getByRole('button', { name: 'Reset zoom (100 %)' }).isEnabled(),
      rotation: await bar.getByRole('button', { name: 'Reset rotation (0°)' }).isEnabled(),
      image: imageResetEnabled,
    },
    toolbar: {
      brightnessActive: await isActive(tools.getByRole('button', { name: 'Adjust brightness' })),
      contrastActive: await isActive(tools.getByRole('button', { name: 'Adjust contrast' })),
      valueChips: await tools.locator('.toolbar-adjustment-value').count(),
      resetActive: await isActive(tools.locator('.toolbar-reset-adjustments')),
    },
    leftPage: {
      stageTransform: await stageTransform(page, 'primary'),
      canvasCount: await page.locator('.document-pane-frame.is-primary-pane canvas').count(),
      zoom: await leftBar.getByRole('spinbutton', { name: PANEL_FIELDS.zoom }).inputValue(),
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

/**
 * Builds the same non-trivial adjustment on the right page every time - zoom, a fine rotation,
 * a 90° turn, brightness, contrast, grayscale and invert - and returns its capture.
 *
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<Object>}
 */
async function buildCompareAdjustment(page) {
  const bar = page.locator('.compare-transform-bar.is-compare');
  /** @param {keyof typeof PANEL_FIELDS} key @param {string} value */
  const commit = async (key, value) => {
    const input = await panelField(bar, key);
    await input.fill(value);
    await input.press('Enter');
  };
  await commit('zoom', '103.5');
  await commit('rotation', '2.3');
  await bar.getByRole('button', { name: 'Rotate right 90°' }).click();
  await commit('brightness', '130');
  await commit('contrast', '80');
  await commit('grayscale', '40');
  await (await imageControls(bar)).getByRole('checkbox', { name: 'Invert colors' }).check();
  await expect(bar.getByRole('spinbutton', { name: PANEL_FIELDS.rotation })).toHaveValue('92.3');
  await expect(await panelField(bar, 'grayscale')).toHaveValue('40');
  await expect(page.locator('.document-pane-frame.is-compare-pane canvas')).toHaveCount(1);
  return captureCompareAdjustment(page);
}

test('the toolbar reset and the panel full reset reach the same end state (both measured)', async ({ page }) => {
  await openCompare(page);
  const bar = page.locator('.compare-transform-bar.is-compare');
  // "Show to right" makes the right page the active pane, so the toolbar edits that page.
  await expect(page.locator('.toolbar .editing-tools')).toHaveClass(/editing-target-compare/);

  // The left page stays adjusted throughout; neither reset may touch it.
  const leftBar = page.locator('.compare-transform-bar.is-primary');
  await leftBar.getByRole('spinbutton', { name: PANEL_FIELDS.zoom }).fill('98');
  await leftBar.getByRole('spinbutton', { name: PANEL_FIELDS.zoom }).press('Enter');
  await (await panelField(leftBar, 'brightness')).fill('115');
  await (await panelField(leftBar, 'brightness')).press('Enter');
  await expect(page.locator('.document-pane-frame.is-primary-pane canvas')).toHaveCount(1);

  const startViaToolbar = await buildCompareAdjustment(page);
  await page.locator('.toolbar .toolbar-reset-adjustments').click();
  const afterToolbar = await captureAfterReset(page, startViaToolbar);

  const startViaPanel = await buildCompareAdjustment(page);
  await bar.getByRole('button', { name: 'Reset all (layout and image)' }).click();
  const afterPanel = await captureAfterReset(page, startViaPanel);

  const leftPage = { stageTransform: '', canvasCount: 1, zoom: '98.0', brightness: '115' };

  // Both runs started from the same, really adjusted state, so the equality below means something.
  expect(startViaPanel).toEqual(startViaToolbar);
  expect(startViaToolbar).toEqual({
    stageTransform: 'scale(1) translate(0px, 0px) rotate(2.3deg)',
    canvasCount: 1,
    fields: { zoom: '103.5', rotation: '92.3', brightness: '130', contrast: '80', grayscale: '40' },
    invert: true,
    resetsEnabled: { all: true, zoom: true, rotation: true, image: true },
    toolbar: { brightnessActive: true, contrastActive: true, valueChips: 2, resetActive: true },
    leftPage,
  });

  // The claim: the toolbar reset and the panel's full reset end in the same observable state ...
  expect(afterToolbar).toEqual(afterPanel);
  // ... and that state is the neutral page on the plain <img> fast path.
  expect(afterPanel).toEqual({
    stageTransform: '',
    canvasCount: 0,
    fields: { zoom: '100.0', rotation: '0.0', brightness: '100', contrast: '100', grayscale: '0' },
    invert: false,
    resetsEnabled: { all: false, zoom: false, rotation: false, image: false },
    toolbar: { brightnessActive: false, contrastActive: false, valueChips: 0, resetActive: false },
    leftPage,
  });
});

test("toolbarMode 'mirror' (default): the toolbar keeps its controls and shows the panel's values", async ({ page }) => {
  await openCompare(page);
  const bar = page.locator('.compare-transform-bar.is-compare');
  const tools = page.locator('.toolbar .editing-tools');
  const brightnessButton = tools.getByRole('button', { name: 'Adjust brightness' });
  const resetButton = tools.locator('.toolbar-reset-adjustments');
  // Fine tuning shown, controls still there.
  await expect(brightnessButton).toBeVisible();
  await expect(tools.getByRole('button', { name: 'Adjust contrast' })).toBeVisible();
  await expect(tools.getByRole('button', { name: 'Rotate right 90°' })).toBeVisible();
  await expect(resetButton).toBeVisible();
  await expect(resetButton).not.toHaveClass(/is-active/);

  const brightness = await panelField(bar, 'brightness');
  await brightness.fill('135');
  await brightness.press('Enter');
  await expect(brightnessButton).toHaveClass(/is-active/);
  await expect(brightnessButton.locator('.toolbar-adjustment-value')).toHaveText('135');
  await expect(brightnessButton).toHaveAttribute('title', 'Adjust brightness (135 %)');
  await expect(resetButton).toHaveClass(/is-active/);

  // Grayscale has no toolbar control of its own, yet the toolbar reset is marked for it too.
  await brightness.fill('100');
  await brightness.press('Enter');
  await expect(resetButton).not.toHaveClass(/is-active/);
  const grayscale = await panelField(bar, 'grayscale');
  await grayscale.fill('50');
  await grayscale.press('Enter');
  await expect(resetButton).toHaveClass(/is-active/);
});

test("toolbarMode 'hide': the toolbar controls give way while fine tuning is shown", async ({ page }) => {
  await openCompare(page, { siteConfig: { compare: { adjust: { toolbarMode: 'hide' } } } });
  const tools = page.locator('.toolbar .editing-tools');
  const coarse = [
    tools.getByRole('button', { name: 'Rotate left 90°' }),
    tools.getByRole('button', { name: 'Rotate right 90°' }),
    tools.getByRole('button', { name: 'Adjust brightness' }),
    tools.getByRole('button', { name: 'Adjust contrast' }),
    tools.locator('.toolbar-reset-adjustments'),
  ];
  /** @param {number} count */
  const expectCoarse = async (count) => {
    for (const control of coarse) await expect(control).toHaveCount(count);
  };
  const fineTune = page.locator('.fine-tune-toggle');
  // openCompare showed fine tuning: both pages have their panel, so the controls are gone.
  await expect(fineTune).toHaveAttribute('aria-pressed', 'true');
  await expectCoarse(0);
  // Fine tuning hidden: the controls are there.
  await fineTune.click();
  await expect(page.locator('.compare-transform-bar')).toHaveCount(0);
  await expectCoarse(1);
  // Shown again: gone again.
  await fineTune.click();
  await expectCoarse(0);

  // Outside compare mode the key has no effect, also while fine tuning stays shown.
  await page.locator('.compare-button').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toHaveCount(0);
  await expect(fineTune).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.compare-transform-bar')).toHaveCount(1);
  await expectCoarse(1);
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
  for (const pane of ['primary', 'compare']) {
    const paneBar = page.locator(`.compare-transform-bar.is-${pane}`);
    const brightness = await panelField(paneBar, 'brightness');
    await brightness.fill('120');
    await brightness.press('Enter');
    await expect(page.locator(`.document-pane-frame.is-${pane}-pane canvas`).first()).toBeVisible();
  }
  // The image panel floats over the right page: closed, it is not in the way of the drag.
  await closeImagePanel(page);
  // Zoomed on its own, the right page is larger than its pane and can be dragged around.
  const bar = page.locator('.compare-transform-bar.is-compare');
  await bar.getByRole('spinbutton', { name: PANEL_FIELDS.zoom }).fill('180');
  await bar.getByRole('spinbutton', { name: PANEL_FIELDS.zoom }).press('Enter');
  await expect(bar.getByRole('spinbutton', { name: PANEL_FIELDS.zoom })).toHaveValue('180.0');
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
