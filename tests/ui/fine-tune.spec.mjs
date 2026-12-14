import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';
import { imageControls } from './compareImageAdjust.mjs';

const toggle = (page) => page.getByRole('button', { name: 'Fine tuning', exact: true });
const bars = (page) => page.locator('.compare-transform-bar');
const field = (scope, name) => scope.getByRole('spinbutton', { name, exact: true });
async function compare(page) {
  await page.locator('#thumbnail-2').click({ button: 'right' });
  await page.locator('.odv-context-menu-item', { hasText: /show to right/i }).click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
}
/** The alignment's offset: a field of the overlay and curtain views only. */
async function setOffset(scope, value) {
  await field(scope, 'Horizontal offset in pixels').fill(value);
  await field(scope, 'Horizontal offset in pixels').press('Enter');
}
/** A fine angle: the page's, in every view. */
async function setAngle(scope, value) {
  await field(scope, 'Rotation in degrees').fill(value);
  await field(scope, 'Rotation in degrees').press('Enter');
}

test('single and two-page toggle preserves geometry, page identity and session preference', async ({ page }, testInfo) => {
  await loadSession(page);
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await expect(page.locator('#thumbnail-1 .thumbnail-image-stage img')).toBeVisible();
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(bars(page)).toHaveCount(0);
  await toggle(page).click();
  await expect(bars(page)).toHaveCount(1);
  await setAngle(bars(page), '1.7');
  const stage = page.locator('.document-pane-frame.is-single-pane .document-render-container');
  await expect(stage).toHaveAttribute('style', /rotate\(1\.7deg\)/);
  const singleFrame = await page.locator('.document-pane-frame.is-single-pane').boundingBox();
  expect(singleFrame.height).toBeGreaterThan(100);
  expect(singleFrame.y + singleFrame.height).toBeLessThanOrEqual(901);
  await page.screenshot({ path: testInfo.outputPath('single-fine-tuning.png') });
  await toggle(page).click();
  await expect(bars(page)).toHaveCount(0);
  await expect(stage).toHaveAttribute('style', /rotate\(1\.7deg\)/);
  await page.locator('#thumbnail-3').click();
  await expect(stage).toHaveCSS('transform', 'none');
  await page.locator('#thumbnail-1').click();
  await expect(stage).toHaveAttribute('style', /rotate\(1\.7deg\)/);
  await compare(page);
  await expect(bars(page)).toHaveCount(0);
  await toggle(page).click();
  await expect(bars(page)).toHaveCount(2);
  await expect(field(page.locator('.compare-transform-bar.is-primary'), 'Rotation in degrees')).toHaveValue('1.7');
  await page.screenshot({ path: testInfo.outputPath('two-page-fine-tuning.png') });
  await setAngle(page.locator('.compare-transform-bar.is-compare'), '2.9');
  await expect(field(page.locator('.compare-transform-bar.is-primary'), 'Rotation in degrees')).toHaveValue('1.7');
  await page.locator('.compare-button').click();
  await expect(bars(page)).toHaveCount(1);
  await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(field(bars(page), 'Rotation in degrees')).toHaveValue('1.7');
  await compare(page);
  await expect(field(page.locator('.compare-transform-bar.is-compare'), 'Rotation in degrees')).toHaveValue('2.9');
});

for (const toolbarMode of ['mirror', 'hide']) {
  test(`the retired compare.adjust.toolbarMode=${toolbarMode} changes nothing: the toolbar has no rotation, shown or hidden`, async ({ page }) => {
    await loadSession(page, { siteConfig: { compare: { adjust: { toolbarMode } } } });
    await compare(page);
    // The 90° buttons are in each page's zone (tests/ui/pane-zone.spec.mjs), not in the toolbar.
    const rotation = page.getByRole('toolbar', { name: 'Document controls', exact: true })
      .locator('button[aria-label="Rotate right 90°"]');
    await expect(rotation).toHaveCount(0);
    await toggle(page).click();
    await expect(bars(page)).toHaveCount(2);
    await expect(rotation).toHaveCount(0);
    await toggle(page).click();
    await expect(rotation).toHaveCount(0);
    await expect(bars(page)).toHaveCount(0);
    await expect(page.locator('.compare-zoom-zone [data-odv-zone-control="rotate-right"]')).toHaveCount(2);
  });
}

test('the page\'s own Ctrl+wheel zoom is enabled only with panels visible, a drag never moves the page; hiding keeps image and layout edits', async ({ page }) => {
  await loadSession(page);
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await toggle(page).click();
  const bar = page.locator('.compare-transform-bar.is-primary');
  const frame = page.locator('.document-pane-frame.is-single-pane');
  const stage = frame.locator('.document-render-container');
  await expect(frame).toHaveAttribute('data-odv-transform-wheel', 'on');
  // The ordinary viewer shows no page offset: a drag scrolls the pane, when there is anything
  // to scroll, and leaves the page where it is.
  await expect(field(bar, 'Horizontal offset in pixels')).toHaveCount(0);
  const box = await frame.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 30, y + 20, { steps: 4 });
  await page.mouse.up();
  await expect(stage).toHaveCSS('transform', 'none');
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -100);
  await page.keyboard.up('Control');
  await expect(field(bar, 'Page zoom in percent')).toHaveValue('101.0');
  // The image is adjusted in the floating image panel, which stays open through the toggling.
  const image = await imageControls(bar);
  await field(image, 'Brightness in percent (100 = unchanged)').fill('115');
  await field(image, 'Brightness in percent (100 = unchanged)').press('Enter');
  await toggle(page).click();
  await expect(frame).not.toHaveAttribute('data-odv-transform-wheel', 'on');
  await toggle(page).click();
  await expect(field(bar, 'Page zoom in percent')).toHaveValue('101.0');
  await expect(field(image, 'Brightness in percent (100 = unchanged)')).toHaveValue('115');
  await bar.getByRole('button', { name: 'Reset all (layout and image)', exact: true }).click();
  await expect(field(bar, 'Page zoom in percent')).toHaveValue('100.0');
  await expect(field(image, 'Brightness in percent (100 = unchanged)')).toHaveValue('100');
});

test('Swedish toggle is labelled and keyboard accessible', async ({ page }) => {
  await loadSession(page, { query: 'lng=sv' });
  const button = page.getByRole('button', { name: 'Finjustering', exact: true });
  await button.focus();
  await button.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(bars(page)).toHaveCount(1);
  await button.press('Space');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(bars(page)).toHaveCount(0);
});

for (const normalVisible of [false, true]) {
  test(`fullscreen controls preserve normal visibility (${normalVisible}) and calibration`, async ({ page }) => {
    await loadSession(page);
    await compare(page);
    await toggle(page).click();
    // The ordinary viewer's own zoom of the right page: it is not the alignment's zoom.
    const paneZoom = field(page.locator('.compare-transform-bar.is-compare'), 'Page zoom in percent');
    await paneZoom.fill('130');
    await paneZoom.press('Enter');
    await expect(paneZoom).toHaveValue('130.0');
    if (!normalVisible) await toggle(page).click();
    await page.getByRole('button', { name: 'Overlay the two pages (transparency)', exact: true }).click();
    const overlay = page.locator('.compare-overlay-view');
    // The overlay view has a card per layer in its side panel, whatever the toggle says.
    await expect(overlay.locator('.compare-layer-card')).toHaveCount(2);
    await expect(field(overlay.locator('.compare-layer-card.is-compare'), 'Page zoom in percent')).toHaveValue('100.0');
    await setOffset(overlay.locator('.compare-layer-card.is-primary'), '12');
    await overlay.locator('.compare-overlay-close').click();
    await expect(toggle(page)).toHaveAttribute('aria-pressed', String(normalVisible));
    await page.locator('.toolbar .compare-curtain-button').click();
    const curtain = page.locator('.compare-curtain-view');
    await expect(curtain.locator('.compare-transform-controls')).toHaveCount(2);
    await expect(field(curtain.locator('.compare-transform-bar.is-primary'), 'Horizontal offset in pixels')).toHaveValue('12.0');
    await setOffset(curtain.locator('.compare-transform-bar.is-compare'), '24');
    const slider = curtain.getByRole('slider', { name: /Border between/ });
    await slider.focus();
    const before = Number(await slider.getAttribute('aria-valuenow'));
    await slider.press('ArrowDown');
    await expect(slider).toHaveAttribute('aria-valuenow', String(before + 1));
    await curtain.locator('.compare-curtain-close').click();
    await expect(toggle(page)).toHaveAttribute('aria-pressed', String(normalVisible));
    // The alignment is saved but not shown in the ordinary viewer: its panel has no offset, the
    // page is not moved, and the page's own zoom is as it was left.
    if (!normalVisible) await toggle(page).click();
    const compareBar = page.locator('.compare-transform-bar.is-compare');
    await expect(field(compareBar, 'Horizontal offset in pixels')).toHaveCount(0);
    await expect(field(compareBar, 'Page zoom in percent')).toHaveValue('130.0');
    await expect(page.locator('.document-pane-frame.is-compare-pane .document-render-container')).toHaveCSS('transform', 'none');
    // Shown again where it belongs.
    await page.locator('.toolbar .compare-curtain-button').click();
    await expect(field(curtain.locator('.compare-transform-bar.is-compare'), 'Horizontal offset in pixels')).toHaveValue('24.0');
    await expect(field(curtain.locator('.compare-transform-bar.is-primary'), 'Horizontal offset in pixels')).toHaveValue('12.0');
    await expect(field(curtain.locator('.compare-transform-bar.is-compare'), 'Page zoom in percent')).toHaveValue('100.0');
  });
}

test('site capability disables fine tuning and advanced views while simple compare remains', async ({ page }) => {
  await loadSession(page, { siteConfig: { fineTune: { enabled: false } } });
  await expect(page.locator('#thumbnail-1')).toBeVisible();
  await expect(toggle(page)).toHaveCount(0);
  await compare(page);
  await expect(bars(page)).toHaveCount(0);
  await expect(page.locator('.compare-curtain-button, .compare-overlay-open')).toHaveCount(0);
});

/** The panel's groups by accessible name, each with the reset it ends in. The image adjustments
 *  are not a group of the ordinary viewer's panel: they are in the floating image panel. Nor is
 *  the position: the alignment is shown in the overlay and curtain views only. */
const GROUP_RESETS = [
  ['Zoom', 'Reset zoom (100 %)'],
  ['Rotation', 'Reset rotation (0°)'],
];
const IMAGE_RESET = 'Reset image (brightness, contrast, color)';
const RESET_ALL = 'Reset all (layout and image)';

/**
 * Where the panel's parts are and how they are drawn.
 * @param {import('@playwright/test').Locator} bar
 */
function panelLayout(bar) {
  return bar.evaluate((node) => {
    const box = (element) => {
      const rect = element.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, height: rect.height };
    };
    const controls = node.querySelector('.compare-transform-controls');
    const all = controls.querySelector('.compare-transform-reset.is-all');
    return {
      bar: box(node),
      controls: box(controls),
      clipTop: node.parentElement.getBoundingClientRect().top,
      groups: [...controls.querySelectorAll('.compare-transform-group')].map((group) => {
        const style = getComputedStyle(group);
        const reset = group.lastElementChild;
        return {
          name: group.getAttribute('aria-label'),
          ...box(group),
          border: `${style.borderTopWidth} ${style.borderTopStyle}`,
          tallestControl: Math.max(...[...group.querySelectorAll('button, input[type="text"]')].map((element) => element.getBoundingClientRect().height)),
          resetIsLast: reset.matches('button.compare-transform-reset:not(.is-all)'),
          resetLabel: reset.getAttribute('aria-label'),
          resetText: reset.textContent,
        };
      }),
      all: { ...box(all), label: all.getAttribute('aria-label'), text: all.textContent, framed: !!all.closest('.compare-transform-group') },
    };
  });
}

test('the panel has no switch of its own; each group is framed and ends with its icon reset, without taller rows', async ({ page }) => {
  await loadSession(page);
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await toggle(page).click();
  const bar = bars(page);
  // The toolbar toggle is the one switch: no disclosure button and no summary in the panel.
  await expect(bar.locator('.compare-transform-toggle, .compare-transform-summary')).toHaveCount(0);
  await expect(bar.locator('.compare-transform-controls')).toBeVisible();
  // Measure the panel at rest: it slides a few pixels while it eases in.
  await bar.evaluate((node) => Promise.all(node.getAnimations({ subtree: true }).map((animation) => animation.finished)));

  // In a window too narrow for one row the panel wraps: the last group is not on the first row.
  // The widths are set here, far from the point where the row breaks, since that point depends
  // on the machine's fonts.
  await page.setViewportSize({ width: 600, height: 900 });
  await expect.poll(async () => {
    const layout = await panelLayout(bar);
    return layout.groups[layout.groups.length - 1].top > layout.groups[0].bottom;
  }).toBe(true);
  const wrapped = await panelLayout(bar);
  expect(wrapped.groups.map((group) => [group.name, group.resetLabel])).toEqual(GROUP_RESETS);
  for (const group of wrapped.groups) {
    expect(group.border, group.name).toBe('1px solid');
    expect(group.resetIsLast, group.name).toBe(true);
    // An icon named by its tooltip: no label text is drawn.
    expect(group.resetText, group.name).toBe('restart_alt');
    expect(group.tallestControl, group.name).toBe(28);
    // The frame lies inside the container that clips the panel.
    expect(group.top, group.name).toBeGreaterThanOrEqual(wrapped.clipTop);
  }
  const last = wrapped.groups[wrapped.groups.length - 1];
  expect(last.top).toBeGreaterThan(wrapped.groups[0].bottom);
  // The reset of everything stands outside the frames and wraps together with the last group:
  // it is on that group's row, to the right of it, never on a row of its own.
  expect(wrapped.all).toMatchObject({ label: RESET_ALL, text: 'restart_alt', framed: false, height: 28 });
  expect(wrapped.all.top).toBeGreaterThan(last.top);
  expect(wrapped.all.bottom).toBeLessThan(last.bottom);
  expect(wrapped.all.left).toBeGreaterThan(last.right);

  // In a wide window everything is on one row, and the frames add nothing to its height: the
  // row is as high as the bare 28 px controls, with 3 px of room above it for the frames.
  await page.setViewportSize({ width: 1700, height: 900 });
  await expect.poll(async () => {
    const layout = await panelLayout(bar);
    return layout.all.top - layout.groups[0].top;
  }).toBe(3);
  const single = await panelLayout(bar);
  for (const group of single.groups) expect(group.top, group.name).toBe(single.groups[0].top);
  expect(single.controls.height).toBe(28);
  expect(single.bar.height).toBe(31);
  expect(single.groups[0].height).toBe(34);
});

test('each group resets itself and nothing else; the reset of everything clears what is left', async ({ page }) => {
  await loadSession(page);
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await toggle(page).click();
  const bar = bars(page);
  // The image is in the floating image panel, with a reset of its own in the panel's header.
  const image = await imageControls(bar);
  const reset = (name) => (name === IMAGE_RESET ? image : bar).getByRole('button', { name, exact: true });
  const allResets = [...GROUP_RESETS.map(([, label]) => label), IMAGE_RESET, RESET_ALL];
  const names = {
    zoom: 'Page zoom in percent',
    rotation: 'Rotation in degrees',
    brightness: 'Brightness in percent (100 = unchanged)',
  };
  const values = async () => {
    const out = {};
    for (const [key, name] of Object.entries(names)) out[key] = await field(key === 'brightness' ? image : bar, name).inputValue();
    return out;
  };
  // Nothing adjusted: nothing to reset.
  for (const name of allResets) await expect(reset(name)).toBeDisabled();

  for (const [key, value] of [['zoom', '103.5'], ['rotation', '2.3'], ['brightness', '130']]) {
    await field(key === 'brightness' ? image : bar, names[key]).fill(value);
    await field(key === 'brightness' ? image : bar, names[key]).press('Enter');
  }
  await expect.poll(values).toEqual({ zoom: '103.5', rotation: '2.3', brightness: '130' });
  for (const name of allResets) await expect(reset(name)).toBeEnabled();

  await reset('Reset zoom (100 %)').click();
  await expect.poll(values).toEqual({ zoom: '100.0', rotation: '2.3', brightness: '130' });
  await expect(reset('Reset zoom (100 %)')).toBeDisabled();

  await reset(IMAGE_RESET).click();
  await expect.poll(values).toEqual({ zoom: '100.0', rotation: '2.3', brightness: '100' });
  // The page is still turned: the reset of everything is what is left to press.
  await expect(reset('Reset rotation (0°)')).toBeEnabled();
  await expect(reset(RESET_ALL)).toBeEnabled();

  await reset(RESET_ALL).click();
  await expect.poll(values).toEqual({ zoom: '100.0', rotation: '0.0', brightness: '100' });
  for (const name of allResets) await expect(reset(name)).toBeDisabled();
});

test('the panel eases in and out when it is shown and hidden, and not at all with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await loadSession(page);
  const frame = page.locator('.document-pane-frame.is-single-pane');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();
  // Note what the panel looks like at the moment it starts to leave: it is gone 110 ms later.
  await page.evaluate(() => {
    window.__odvLeavingPanels = [];
    new MutationObserver(() => {
      const leaving = document.querySelector('.compare-transform-bar.is-leaving');
      if (!leaving || window.__odvLeavingPanels.length > 0) return;
      const style = getComputedStyle(leaving.querySelector('.compare-transform-controls'));
      // Out of the flow: the page below is already at the top of the pane, where it ends up.
      const container = leaving.parentElement;
      const pane = container.querySelector('.document-pane-frame');
      window.__odvLeavingPanels.push({
        animation: style.animationName,
        duration: style.animationDuration,
        inert: leaving.hasAttribute('inert'),
        position: getComputedStyle(leaving).position,
        pageBelowTop: Math.round(pane.getBoundingClientRect().top - container.getBoundingClientRect().top),
      });
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  });

  await toggle(page).click();
  const controls = bars(page).locator('.compare-transform-controls');
  await expect(controls).toHaveCSS('animation-name', 'odv-fine-tune-in');
  // Quick: well under a quarter of a second, so nobody waits for it.
  await expect(controls).toHaveCSS('animation-duration', '0.14s');
  await expect(controls).toHaveCSS('opacity', '1');
  await expect(frame).toHaveAttribute('data-odv-transform-wheel', 'on');
  // Shown, the panel is in the flow and the page lies below it.
  const pageBelowTop = () => frame.evaluate((node) => Math.round(node.getBoundingClientRect().top - node.parentElement.getBoundingClientRect().top));
  expect(await pageBelowTop()).toBeGreaterThan(28);

  await toggle(page).click();
  // Hidden takes effect at once for the page's gestures and for its place: the leaving panel
  // fades out over the page instead of holding it down, and is gone a moment later.
  await expect(frame).not.toHaveAttribute('data-odv-transform-wheel', 'on');
  await expect(bars(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.__odvLeavingPanels)).toEqual([
    { animation: 'odv-fine-tune-out', duration: '0.11s', inert: true, position: 'absolute', pageBelowTop: 0 },
  ]);
  expect(await pageBelowTop()).toBe(0);

  // Reduced motion: no animation in, and no lingering panel on the way out.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => { window.__odvLeavingPanels = []; });
  await toggle(page).click();
  await expect(controls).toHaveCSS('animation-name', 'none');
  await toggle(page).click();
  await expect(bars(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.__odvLeavingPanels)).toEqual([]);
});
