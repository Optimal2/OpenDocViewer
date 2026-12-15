/**
 * Shared helper for the compare overlay and curtain specs: sets and reads a page's image
 * adjustment (brightness, contrast, grayscale, invert) through the controls that hold it (the
 * layer's card in the overlay view, the page's panel in the curtain view, the floating image
 * panel in the ordinary viewer), and reads the pixel statistics of a drawn page canvas so the
 * same page can be compared between the side-by-side, overlay and curtain views.
 */
import { expect } from '@playwright/test';

/**
 * Two colour pages (public/sample.png and sample.jpg, served by the dev server: a black digit and
 * a blue bar). The signed-PDF fixtures are monochrome, so grayscale would change no pixel there;
 * colour-parity specs use this session.
 */
export const COLOUR_SESSION = {
  session: { id: 'ui-compare-colour' },
  documents: [{ documentId: 'colour', files: ['/sample.png', '/sample.jpg'] }],
};

/** The panel's image fields by accessible name (English). */
export const IMAGE_FIELDS = {
  brightness: 'Brightness in percent (100 = unchanged)',
  contrast: 'Contrast in percent (100 = unchanged)',
  grayscale: 'Grayscale in percent (0 = in color)',
};

/**
 * @typedef {Object} ImageAdjustment
 * @property {number} brightness
 * @property {number} contrast
 * @property {number} grayscale
 * @property {boolean} invert
 */

/**
 * Shows one tab of a layer's card in the overlay view's side panel (CompareLayerPanel.jsx).
 *
 * @param {import('@playwright/test').Locator} card `.compare-layer-card` of the layer.
 * @param {('Basic'|'Color')} name
 * @returns {Promise<void>}
 */
export async function showLayerTab(card, name) {
  // A tab that holds an adjustment carries a mark after its name.
  const tab = card.getByRole('tab', { name: new RegExp(`^${name}`) });
  if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click();
  await expect(card.locator('[role="tabpanel"]')).toHaveAttribute('data-odv-layer-tab', name.toLowerCase());
}

/**
 * The controls that hold a page's image adjustment. The curtain view keeps them in the page's
 * panel, `bar` itself; the overlay view on the Color tab of the layer's card, which is shown
 * here. The ordinary viewer has them in the floating image panel (ImageAdjustPanel.jsx), which
 * is opened for, or pointed at, the pane `bar` belongs to: there `bar` is the pane's zone.
 *
 * @param {import('@playwright/test').Locator} bar `.compare-transform-bar` of the page (curtain
 *   view), the layer's `.compare-layer-card` (overlay view), or the pane's `.compare-zoom-zone`
 *   (ordinary viewer). The last two say which page they stand for with `is-primary` or
 *   `is-compare`.
 * @returns {Promise<import('@playwright/test').Locator>}
 */
export async function imageControls(bar) {
  if (/\bcompare-layer-card\b/.test(String(await bar.getAttribute('class')))) {
    await showLayerTab(bar, 'Color');
    return bar;
  }
  if (await bar.locator('.compare-transform-field.is-image').count() > 0) return bar;
  const page = bar.page();
  const pane = /\bis-compare\b/.test(String(await bar.getAttribute('class'))) ? 'compare' : 'primary';
  const panel = page.locator('.image-adjust-panel');
  const pointedAt = (await panel.count()) > 0 ? await panel.getAttribute('data-odv-image-panel') : null;
  if (pointedAt !== pane) {
    // In compare mode the button shows with the zoom controls, when the pane's ring is pointed at.
    const zone = page.locator(`.compare-zoom-zone.is-${pane}`);
    if ((await zone.count()) > 0) await zone.hover();
    await page.locator(`[data-odv-image-button="${pane}"]`).click();
    await expect(panel).toHaveAttribute('data-odv-image-panel', pane);
    // A panel that was pointed at the other pane shows that pane's numbers until its fields
    // have followed: a field copies its value to its text in an effect, after the render that
    // names the pane. Two frames later the effects have run, and a value read is this pane's.
    await page.evaluate(() => new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)));
    }));
  }
  await expect(panel).toHaveAttribute('data-odv-image-panel', pane);
  return panel;
}

/**
 * Closes the floating image panel when it is open, so that it covers nothing of the page.
 *
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<void>}
 */
export async function closeImagePanel(page) {
  const close = page.locator('.image-adjust-panel .image-adjust-close');
  if ((await close.count()) > 0) await close.click();
  await expect(page.locator('.image-adjust-panel')).toHaveCount(0);
}

/**
 * Commits every image field of one page and sets the invert checkbox.
 *
 * @param {import('@playwright/test').Locator} bar What stands for the page, see imageControls.
 * @param {ImageAdjustment} values
 * @returns {Promise<void>}
 */
export async function setImageAdjustment(bar, values) {
  const scope = await imageControls(bar);
  for (const [key, name] of Object.entries(IMAGE_FIELDS)) {
    const input = scope.getByRole('spinbutton', { name });
    await input.fill(String(values[key]));
    await input.press('Enter');
    await expect(input).toHaveValue(String(values[key]));
  }
  await scope.getByRole('checkbox', { name: 'Invert colors' }).setChecked(values.invert);
  if (scope !== bar) await closeImagePanel(bar.page());
}

/**
 * Reads the image fields of one page.
 *
 * @param {import('@playwright/test').Locator} bar What stands for the page, see imageControls.
 * @returns {Promise<ImageAdjustment>}
 */
export async function readImageAdjustment(bar) {
  const scope = await imageControls(bar);
  /** @type {Record<string, number>} */
  const numbers = {};
  for (const [key, name] of Object.entries(IMAGE_FIELDS)) {
    numbers[key] = Number(await scope.getByRole('spinbutton', { name }).inputValue());
  }
  const invert = await scope.getByRole('checkbox', { name: 'Invert colors' }).isChecked();
  if (scope !== bar) await closeImagePanel(bar.page());
  return {
    brightness: numbers.brightness,
    contrast: numbers.contrast,
    grayscale: numbers.grayscale,
    invert,
  };
}

/**
 * Size and mean RGBA of the first canvas matching `selector`, or null while none is drawn. The
 * canvas holds the page after the image filter, so equal statistics mean equal colour.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string} selector
 * @returns {Promise<({ width:number, height:number, r:number, g:number, b:number, a:number }|null)>}
 */
export function canvasPixelStats(page, selector) {
  return page.evaluate((sel) => {
    const canvas = /** @type {(HTMLCanvasElement|null)} */ (document.querySelector(sel));
    if (!canvas || canvas.width < 2 || canvas.height < 2) return null;
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    const sums = [0, 0, 0, 0];
    for (let i = 0; i < data.length; i += 4) {
      sums[0] += data[i];
      sums[1] += data[i + 1];
      sums[2] += data[i + 2];
      sums[3] += data[i + 3];
    }
    const count = data.length / 4;
    // A canvas that is not drawn yet is fully transparent.
    if (sums[3] === 0) return null;
    const mean = (sum) => Math.round((sum / count) * 100) / 100;
    return {
      width: canvas.width,
      height: canvas.height,
      r: mean(sums[0]),
      g: mean(sums[1]),
      b: mean(sums[2]),
      a: mean(sums[3]),
    };
  }, selector);
}

/**
 * Waits until the canvas at `selector` is drawn with the same size and mean colour (±0.5 per
 * channel) as `expected`.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string} selector
 * @param {{ width:number, height:number, r:number, g:number, b:number, a:number }} expected
 * @returns {Promise<void>}
 */
export async function expectSamePixels(page, selector, expected) {
  await expect.poll(async () => {
    const actual = await canvasPixelStats(page, selector);
    if (!actual) return 'not drawn';
    if (actual.width !== expected.width || actual.height !== expected.height) return `size ${actual.width}x${actual.height}`;
    const off = ['r', 'g', 'b', 'a'].filter((channel) => Math.abs(actual[channel] - expected[channel]) > 0.5);
    return off.length ? `colour ${JSON.stringify(actual)}` : 'same';
  }).toBe('same');
}

/**
 * Waits for the canvas at `selector` to be drawn and returns its statistics.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string} selector
 * @returns {Promise<{ width:number, height:number, r:number, g:number, b:number, a:number }>}
 */
export async function drawnPixelStats(page, selector) {
  await expect.poll(() => canvasPixelStats(page, selector)).not.toBeNull();
  // Two equal reads in a row: the draw has settled.
  let previous = await canvasPixelStats(page, selector);
  await expect.poll(async () => {
    const current = await canvasPixelStats(page, selector);
    const settled = JSON.stringify(current) === JSON.stringify(previous);
    previous = current;
    return settled;
  }).toBe(true);
  return /** @type {{ width:number, height:number, r:number, g:number, b:number, a:number }} */ (previous);
}
