// File: tests/ui/fine-tune.spec.mjs
/**
 * Where the fine steps are, in a real browser (docs-src/compare-transform.md):
 * - The ordinary viewer has no Fine tuning toggle in its toolbar and no fine-tuning panel above
 *   its pages, with one page shown and with two, in English and in Swedish. A page is adjusted
 *   from the zone at its top-left corner (tests/ui/pane-zone.spec.mjs).
 * - Ctrl+wheel over a page changes the shared zoom and never one page's own, and a drag never
 *   moves a page.
 * - The fine steps live on in the overlay view and in the curtain view: a card per layer in the
 *   side panel of each. What is set there is the alignment: the ordinary viewer shows none of
 *   it and keeps the page's own zoom.
 * - `fineTune.enabled: false` removes the zones and the overlay and curtain views; simple
 *   compare remains.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';
import { expectPaneZoom, stepPaneZoom } from './paneState.mjs';

const bars = (page) => page.locator('.compare-transform-bar');
const field = (scope, name) => scope.getByRole('spinbutton', { name, exact: true });
async function compare(page, showToRight = /show to right/i) {
  await page.locator('#thumbnail-2').click({ button: 'right' });
  await page.locator('.odv-context-menu-item', { hasText: showToRight }).click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
}
/** The alignment's offset: a field of the overlay and curtain views only. */
async function setOffset(scope, value) {
  await field(scope, 'Horizontal offset in pixels').fill(value);
  await field(scope, 'Horizontal offset in pixels').press('Enter');
}

/** The stage's laid-out width in CSS px. */
function stageWidth(page, pane) {
  return page.locator(`.document-pane-frame.is-${pane}-pane .document-render-container`)
    .evaluate((node) => parseFloat(getComputedStyle(node).width));
}

for (const [language, query, toggleName, showToRight] of [
  ['English', '', 'Fine tuning', /show to right/i],
  ['Swedish', 'lng=sv', 'Finjustering', /visa till höger/i],
]) {
  test(`${language}: the toolbar has no Fine tuning toggle and the ordinary viewer no fine-tuning panel, with one page and with two`, async ({ page }) => {
    await loadSession(page, { query });
    await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
    await expect(page.locator('#thumbnail-1 .thumbnail-image-stage img')).toBeVisible();
    const expectNone = async () => {
      await expect(page.getByRole('button', { name: toggleName, exact: true })).toHaveCount(0);
      await expect(page.locator('.fine-tune-toggle')).toHaveCount(0);
      await expect(bars(page)).toHaveCount(0);
    };
    await expectNone();
    // The page is adjusted from its zone instead.
    await expect(page.locator('.compare-zoom-zone')).toHaveCount(1);
    await compare(page, showToRight);
    await expectNone();
    await expect(page.locator('.compare-zoom-zone')).toHaveCount(2);
    // Nothing above a pane: each frame starts at the top of its container.
    for (const pane of ['primary', 'compare']) {
      const offset = await page.locator(`.document-pane-frame.is-${pane}-pane`)
        .evaluate((node) => Math.round(node.getBoundingClientRect().top - node.parentElement.getBoundingClientRect().top));
      expect(offset, pane).toBe(0);
    }
  });
}

for (const toolbarMode of ['mirror', 'hide']) {
  test(`the retired compare.adjust.toolbarMode=${toolbarMode} changes nothing: the toolbar has no rotation`, async ({ page }) => {
    await loadSession(page, { siteConfig: { compare: { adjust: { toolbarMode } } } });
    await compare(page);
    // The 90° buttons are in each page's zone (tests/ui/pane-zone.spec.mjs), not in the toolbar.
    const rotation = page.getByRole('toolbar', { name: 'Document controls', exact: true })
      .locator('button[aria-label="Rotate right 90°"]');
    await expect(rotation).toHaveCount(0);
    await expect(bars(page)).toHaveCount(0);
    await expect(page.locator('.compare-zoom-zone [data-odv-zone-control="rotate-right"]')).toHaveCount(2);
  });
}

test('Ctrl+wheel over a page changes the shared zoom and never one page\'s own, and a drag never moves the page', async ({ page }) => {
  await loadSession(page);
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await compare(page);
  const frame = page.locator('.document-pane-frame.is-compare-pane');
  const stage = frame.locator('.document-render-container');
  await expect.poll(() => stageWidth(page, 'compare')).toBeGreaterThan(100);
  // The ordinary viewer shows no page offset: a drag scrolls the pane, when there is anything
  // to scroll, and leaves the page where it is.
  const box = await frame.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 30, y + 20, { steps: 4 });
  await page.mouse.up();
  await expect(stage).toHaveCSS('transform', 'none');

  // Ctrl+wheel over the right page: both pages grow by the same factor, and neither zone's
  // percent moves.
  const before = { primary: await stageWidth(page, 'primary'), compare: await stageWidth(page, 'compare') };
  await page.mouse.move(x, y);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -100);
  await page.keyboard.up('Control');
  await expect.poll(() => stageWidth(page, 'compare')).toBeGreaterThan(before.compare);
  await expect.poll(() => stageWidth(page, 'primary')).toBeGreaterThan(before.primary);
  await expect.poll(async () => Math.abs(
    (await stageWidth(page, 'compare')) / before.compare - (await stageWidth(page, 'primary')) / before.primary,
  )).toBeLessThan(0.01);
  await expectPaneZoom(page, 100, 'primary');
  await expectPaneZoom(page, 100, 'compare');
  await expect(stage).toHaveCSS('transform', 'none');
});

test('the overlay and curtain views hold the fine steps and the alignment; the ordinary viewer shows none of it and keeps the page\'s own zoom', async ({ page }) => {
  await loadSession(page);
  await compare(page);
  // The ordinary viewer's own zoom of the right page: it is not the alignment's zoom.
  await stepPaneZoom(page, 'compare', 100, 130);
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)', exact: true }).click();
  const overlay = page.locator('.compare-overlay-view');
  // The overlay view has a card per layer in its side panel.
  await expect(overlay.locator('.compare-layer-card')).toHaveCount(2);
  await expect(field(overlay.locator('.compare-layer-card.is-compare'), 'Page zoom in percent')).toHaveValue('100.0');
  await setOffset(overlay.locator('.compare-layer-card.is-primary'), '12');
  await overlay.locator('.compare-overlay-close').click();
  await expect(bars(page)).toHaveCount(0);
  await page.locator('.toolbar .compare-curtain-button').click();
  const curtain = page.locator('.compare-curtain-view');
  // The curtain view has the same card per layer, and no panel above its stage.
  await expect(curtain.locator('.compare-layer-card')).toHaveCount(2);
  await expect(curtain.locator('.compare-transform-controls')).toHaveCount(0);
  const curtainA = curtain.locator('.compare-layer-card.is-primary');
  const curtainB = curtain.locator('.compare-layer-card.is-compare');
  await expect(field(curtainA, 'Horizontal offset in pixels')).toHaveValue('12.0');
  await setOffset(curtainB, '24');
  // The fine steps: 0.1 % of zoom from the field's arrow keys, 0.1 degrees of rotation typed.
  const curtainZoom = field(curtainB, 'Page zoom in percent');
  await curtainZoom.press('ArrowUp');
  await expect(curtainZoom).toHaveValue('100.1');
  await expect.poll(() => curtain.locator('.compare-curtain-layer.is-compare .document-render-container')
    .evaluate((node) => /** @type {HTMLElement} */ (node).style.transform)).toBe('scale(1.001) translate(24px, 0px) rotate(0deg)');
  await curtainZoom.press('ArrowDown');
  await expect(curtainZoom).toHaveValue('100.0');
  await field(curtainB, 'Rotation in degrees').fill('0.1');
  await field(curtainB, 'Rotation in degrees').press('Enter');
  await expect.poll(() => curtain.locator('.compare-curtain-layer.is-compare .document-render-container')
    .evaluate((node) => /** @type {HTMLElement} */ (node).style.transform)).toBe('scale(1) translate(24px, 0px) rotate(0.1deg)');
  await field(curtainB, 'Rotation in degrees').fill('0');
  await field(curtainB, 'Rotation in degrees').press('Enter');
  const slider = curtain.getByRole('slider', { name: /Border between/ });
  await slider.focus();
  const before = Number(await slider.getAttribute('aria-valuenow'));
  await slider.press('ArrowDown');
  await expect(slider).toHaveAttribute('aria-valuenow', String(before + 1));
  await curtain.locator('.compare-curtain-close').click();
  // The alignment is saved but not shown in the ordinary viewer: there is no panel, the page is
  // not moved, and the page's own zoom is as it was left.
  await expect(bars(page)).toHaveCount(0);
  await expectPaneZoom(page, 130, 'compare');
  await expect(page.locator('.document-pane-frame.is-compare-pane .document-render-container')).toHaveCSS('transform', 'none');
  // Shown again where it belongs.
  await page.locator('.toolbar .compare-curtain-button').click();
  await expect(field(curtainB, 'Horizontal offset in pixels')).toHaveValue('24.0');
  await expect(field(curtainA, 'Horizontal offset in pixels')).toHaveValue('12.0');
  await expect(field(curtainB, 'Page zoom in percent')).toHaveValue('100.0');
});

test('site capability disables fine tuning and advanced views while simple compare remains', async ({ page }) => {
  await loadSession(page, { siteConfig: { fineTune: { enabled: false } } });
  await expect(page.locator('#thumbnail-1')).toBeVisible();
  await expect(page.locator('.fine-tune-toggle')).toHaveCount(0);
  await compare(page);
  await expect(bars(page)).toHaveCount(0);
  await expect(page.locator('.compare-curtain-button, .compare-overlay-open')).toHaveCount(0);
});
