// File: tests/ui/scrollbars.spec.mjs
/**
 * The viewer's scrollbar (src/styles/theme.css): a slim pill in the theme's text colour with no
 * lane of its own. Measured on the thumbnail list, whose bar stands beside the pane's drag edge:
 * the lane is 12px wide, the part of it the thumb does not cover shows the list's own ground, and
 * the thumb keeps 3:1 against that ground in the light and the dark theme.
 *
 * Headless Chromium hides scrollbars by default, so this file launches its browser with them shown.
 */
import { test, expect } from '@playwright/test';
import { decode as decodePng } from 'fast-png';
import { loadSession } from './fixtureSession.mjs';
import { closeSettings, openSettings } from './settingsDialog.mjs';

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

/** @param {Array<number>} rgb  0..255 per channel. */
function luminance(rgb) {
  return rgb.slice(0, 3)
    .map((channel) => { const c = channel / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; })
    .reduce((sum, c, index) => sum + c * [0.2126, 0.7152, 0.0722][index], 0);
}

/** @param {Array<number>} a @param {Array<number>} b */
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** @param {import('@playwright/test').Page} page @param {('Dark'|'Light')} name */
async function chooseTheme(page, name) {
  const settings = await openSettings(page, 'general');
  await settings.getByRole('radio', { name, exact: true }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', name.toLowerCase());
  await closeSettings(page);
}

/**
 * The thumbnail list's vertical bar: its width, the list's ground, and the painted colours down
 * the middle of the lane with the list scrolled to its top (thumb first, bare lane under it).
 * @param {import('@playwright/test').Page} page
 */
async function measureBar(page) {
  const list = page.locator('.thumbnails-container');
  await expect(list).toBeVisible();
  const layout = await list.evaluate((node) => {
    node.scrollTop = 0;
    const box = node.getBoundingClientRect();
    return {
      scrolls: node.scrollHeight > node.clientHeight,
      bar: node.offsetWidth - node.clientWidth,
      ground: getComputedStyle(node).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number),
      right: box.right, top: box.top, height: box.height,
    };
  });
  // Clear of the list, so the thumb is in its resting colour.
  await page.mouse.move(700, 450);
  const clip = { x: Math.round(layout.right - layout.bar / 2), y: Math.round(layout.top), width: 1, height: Math.floor(layout.height) };
  const png = decodePng(await page.screenshot({ clip }));
  const pixel = (row) => Array.from(png.data.slice(row * png.channels, row * png.channels + 3));
  return { ...layout, thumb: pixel(Math.round(png.height * 0.1)), lane: pixel(png.height - 4) };
}

test('the scrollbar is a slim pill on the surface it belongs to, readable in the light and the dark theme', async ({ page }) => {
  await loadSession(page);
  await expect(page.locator('.odv-signature-overview-button')).toBeVisible();

  for (const theme of ['Light', 'Dark']) {
    await chooseTheme(page, theme);
    const bar = await measureBar(page);
    expect(bar.scrolls, 'the fixture has more thumbnails than the list has room for').toBe(true);
    expect(bar.bar, `${theme}: the lane's width`).toBe(12);
    // No lane of its own: under the thumb the bar shows the list's ground.
    for (const [index, channel] of bar.lane.entries()) {
      expect(Math.abs(channel - bar.ground[index]), `${theme}: bare lane ${bar.lane} against ground ${bar.ground}`).toBeLessThanOrEqual(2);
    }
    expect(contrast(bar.thumb, bar.ground), `${theme}: thumb ${bar.thumb} on ground ${bar.ground}`).toBeGreaterThanOrEqual(3);
  }
});
