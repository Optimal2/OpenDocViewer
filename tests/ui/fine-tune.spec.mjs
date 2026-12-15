// File: tests/ui/fine-tune.spec.mjs
/**
 * Where the fine steps are, in a real browser (docs-src/compare-transform.md):
 * - The ordinary viewer has no Fine tuning toggle in its toolbar and no fine-tuning panel above
 *   its pages, with one page shown and with two, in English and in Swedish. A page is adjusted
 *   from the zone at its top-left corner (tests/ui/pane-zone.spec.mjs).
 * - Ctrl+wheel over a page changes the shared zoom and never one page's own, and a drag never
 *   moves a page.
 * - The fine steps live on in the overlay view (a card per layer) and in the curtain view (a
 *   panel per page, each with a disclosure of its own). What is set there is the alignment: the
 *   ordinary viewer shows none of it and keeps the page's own zoom.
 * - The curtain view's panel: four framed groups that each end in an icon reset, the reset of
 *   everything outside the frames, and controls that ease in when the disclosure shows them.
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
  await expect(curtain.locator('.compare-transform-controls')).toHaveCount(2);
  await expect(field(curtain.locator('.compare-transform-bar.is-primary'), 'Horizontal offset in pixels')).toHaveValue('12.0');
  await setOffset(curtain.locator('.compare-transform-bar.is-compare'), '24');
  // The fine steps: 0.1 % of zoom in the curtain view's panel.
  const curtainZoom = field(curtain.locator('.compare-transform-bar.is-compare'), 'Page zoom in percent');
  await curtain.locator('.compare-transform-bar.is-compare').getByRole('button', { name: 'Zoom in 0.1 % (Shift: 1 %)', exact: true }).click();
  await expect(curtainZoom).toHaveValue('100.1');
  await curtain.locator('.compare-transform-bar.is-compare').getByRole('button', { name: 'Zoom out 0.1 % (Shift: 1 %)', exact: true }).click();
  await expect(curtainZoom).toHaveValue('100.0');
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
  await expect(field(curtain.locator('.compare-transform-bar.is-compare'), 'Horizontal offset in pixels')).toHaveValue('24.0');
  await expect(field(curtain.locator('.compare-transform-bar.is-primary'), 'Horizontal offset in pixels')).toHaveValue('12.0');
  await expect(field(curtain.locator('.compare-transform-bar.is-compare'), 'Page zoom in percent')).toHaveValue('100.0');
});

test('site capability disables fine tuning and advanced views while simple compare remains', async ({ page }) => {
  await loadSession(page, { siteConfig: { fineTune: { enabled: false } } });
  await expect(page.locator('#thumbnail-1')).toBeVisible();
  await expect(page.locator('.fine-tune-toggle')).toHaveCount(0);
  await compare(page);
  await expect(bars(page)).toHaveCount(0);
  await expect(page.locator('.compare-curtain-button, .compare-overlay-open')).toHaveCount(0);
});

/** The curtain panel's groups by accessible name, each with the reset it ends in. */
const GROUP_RESETS = [
  ['Zoom', 'Reset zoom (100 %)'],
  ['Position', 'Reset position (X and Y to 0)'],
  ['Rotation', 'Reset rotation (0°)'],
  ['Image', 'Reset image (brightness, contrast, color)'],
];
const RESET_ALL = 'Reset all (layout and image)';

test('the curtain view\'s panel: framed groups that each end with an icon reset, the reset of everything outside them, and controls that ease in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await loadSession(page);
  await compare(page);
  // The overlay view calibrates the pages; the curtain view is opened from the toolbar after it.
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)', exact: true }).click();
  await page.locator('.compare-overlay-view .compare-overlay-close').click();
  await page.locator('.toolbar .compare-curtain-button').click();
  const curtain = page.locator('.compare-curtain-view');
  const bar = curtain.locator('.compare-transform-bar.is-primary');
  const controls = bar.locator('.compare-transform-controls');
  await expect(controls).toBeVisible();
  // Each panel has a disclosure of its own: there is no toolbar toggle for them.
  const disclosure = bar.locator('.compare-transform-toggle');
  await expect(disclosure).toHaveAttribute('aria-expanded', 'true');

  const layout = await bar.evaluate((node) => {
    const groups = [...node.querySelectorAll('.compare-transform-controls .compare-transform-group')].map((group) => {
      const style = getComputedStyle(group);
      const reset = group.lastElementChild;
      return {
        name: group.getAttribute('aria-label'),
        border: `${style.borderTopWidth} ${style.borderTopStyle}`,
        tallestControl: Math.max(...[...group.querySelectorAll('button, input[type="text"]')].map((element) => element.getBoundingClientRect().height)),
        resetIsLast: reset.matches('button.compare-transform-reset:not(.is-all)'),
        resetLabel: reset.getAttribute('aria-label'),
        resetText: reset.textContent,
      };
    });
    const all = node.querySelector('.compare-transform-controls .compare-transform-reset.is-all');
    return {
      groups,
      all: { label: all.getAttribute('aria-label'), text: all.textContent, framed: !!all.closest('.compare-transform-group'), height: all.getBoundingClientRect().height },
    };
  });
  expect(layout.groups.map((group) => [group.name, group.resetLabel])).toEqual(GROUP_RESETS);
  for (const group of layout.groups) {
    expect(group.border, group.name).toBe('1px solid');
    expect(group.resetIsLast, group.name).toBe(true);
    // An icon named by its tooltip: no label text is drawn.
    expect(group.resetText, group.name).toBe('restart_alt');
    expect(group.tallestControl, group.name).toBe(28);
  }
  // The reset of everything stands outside the frames.
  expect(layout.all).toEqual({ label: RESET_ALL, text: 'restart_alt', framed: false, height: 28 });

  // Collapsed and shown again: the controls ease in, quickly.
  await disclosure.click();
  await expect(controls).toHaveCount(0);
  await disclosure.click();
  await expect(controls).toHaveCSS('animation-name', 'odv-fine-tune-in');
  await expect(controls).toHaveCSS('animation-duration', '0.14s');
  await expect(controls).toHaveCSS('opacity', '1');
  // Reduced motion: no animation.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await disclosure.click();
  await disclosure.click();
  await expect(controls).toHaveCSS('animation-name', 'none');
});
