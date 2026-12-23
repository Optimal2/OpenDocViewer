// File: tests/ui/compare-curtain.spec.mjs
/**
 * Curtain view of the compare mode (CompareCurtainView.jsx, utils/compareCurtain.js): the entry in
 * the compare toolbar stays disabled until the overlay view has calibrated the pages; opened from
 * the overlay view or the compare view it shows both calibrated pages with page B clipped to one
 * side of a draggable border. It has the overlay view's shell: a red Leave first in the toolbar,
 * settings and help last, and a side panel that starts with the view's own controls (the mode
 * switch and the direction of the border) and then has a card per layer; the selected
 * layer is moved by dragging the stage and with the arrow keys. Leave and Escape return to the
 * compare view, and the mode switch shows the overlay view. Both pages keep their image
 * adjustments: the curtain draws the same colour as side by side.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';
import { COLOUR_SESSION, drawnPixelStats, expectSamePixels, setImageAdjustment, showLayerTab } from './compareImageAdjust.mjs';

const CURTAIN_READY = 'Curtain: show the calibrated pages with a draggable border';
const CURTAIN_NEEDS_CALIBRATION = 'Curtain: open the overlay view first – it calibrates the two pages';
const LEAVE = 'Leave the curtain view and return to the compare view';
const LEAVE_OVERLAY = 'Leave the overlay view and return to the compare view';

/** @param {import('@playwright/test').Locator} scope @param {string} name */
function field(scope, name) {
  return scope.getByRole('spinbutton', { name });
}

/** @param {import('@playwright/test').Page} page @param {'primary'|'compare'} target */
function layerTransform(page, target) {
  return page.locator(`.compare-curtain-layer.is-${target} .document-render-container`)
    .evaluate((node) => /** @type {HTMLElement} */ (node).style.transform);
}

/** @param {import('@playwright/test').Page} page @param {Object=} session Defaults to the signed-PDF fixtures. */
async function openCompare(page, session = undefined) {
  await loadSession(page, { session });
  await expect(page.locator('#thumbnail-1 .thumbnail-image-stage img')).toBeVisible();
  await expect(page.locator('.compare-curtain-button')).toHaveCount(0);
  await page.locator('#thumbnail-2').click({ button: 'right' });
  await page.locator('.odv-context-menu-item', { hasText: /show to right/i }).click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  // The pages are adjusted from their zones.
  await expect(page.locator('.compare-zoom-zone')).toHaveCount(2);
}

/** @param {import('@playwright/test').Page} page */
function clipOfB(page) {
  return page.locator('.compare-curtain-layer.is-compare').evaluate((node) => /** @type {HTMLElement} */ (node).style.clipPath);
}

test('curtain view: disabled until calibrated, opened from overlay and compare, drag and keys move the border', async ({ page }) => {
  await openCompare(page);

  // No calibration yet: the compare toolbar entry is disabled and explains why.
  const entry = page.locator('.toolbar .compare-curtain-button');
  await expect(entry).toHaveAttribute('aria-disabled', 'true');
  await expect(entry).toHaveAttribute('title', CURTAIN_NEEDS_CALIBRATION);
  await entry.click({ force: true });
  await expect(page.locator('.compare-curtain-view')).toHaveCount(0);

  // The overlay view calibrates; the Curtain option of its mode switch opens the curtain.
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const overlay = page.locator('.compare-overlay-view');
  await expect(overlay).toBeVisible();
  await overlay.locator('.compare-layer-card.is-compare').getByRole('spinbutton', { name: 'Rotation in degrees' }).fill('0.5');
  await overlay.locator('.compare-layer-card.is-compare').getByRole('spinbutton', { name: 'Rotation in degrees' }).press('Enter');
  /** The mode switch and its two options: left edge, top and width of each, to a tenth. */
  const switchPlace = (view) => view.locator('.compare-view-mode, .compare-view-mode-option').evaluateAll((nodes) => nodes
    .map((node) => node.getBoundingClientRect())
    .map((box) => [Math.round(box.left * 10) / 10, Math.round(box.top * 10) / 10, Math.round(box.width * 10) / 10]));
  /** A box as whole pixels. */
  const boxOf = async (locator) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error('not laid out');
    return { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) };
  };
  const switchInOverlay = await switchPlace(overlay);
  expect(switchInOverlay).toHaveLength(3);
  // Each option keeps room for its own text written as heavy as the pressed option's, which is
  // what gives the switch one width with either option pressed.
  const reserved = await overlay.locator('.compare-view-mode-option').evaluateAll((options) => options.map((option) => {
    const after = getComputedStyle(option, '::after');
    return { content: after.content, weight: after.fontWeight, visibility: after.visibility, height: after.height };
  }));
  const pressedWeight = await overlay.locator('.compare-view-mode-option.is-active').evaluate((option) => getComputedStyle(option).fontWeight);
  expect(reserved).toEqual([
    { content: '"Transparency"', weight: pressedWeight, visibility: 'hidden', height: '0px' },
    { content: '"Curtain"', weight: pressedWeight, visibility: 'hidden', height: '0px' },
  ]);
  // The switch is the first thing in the side panel, with the slider below it.
  const cardInOverlay = await boxOf(overlay.locator('.compare-mode-card'));
  const switchBoxInOverlay = await boxOf(overlay.locator('.compare-view-mode'));
  const sliderBox = await boxOf(overlay.locator('.compare-overlay-opacity-group'));
  expect(sliderBox.y).toBeGreaterThanOrEqual(switchBoxInOverlay.y + switchBoxInOverlay.height);
  const layerCardsInOverlay = await boxOf(overlay.locator('.compare-layer-card').first());
  await overlay.getByRole('button', { name: CURTAIN_READY }).click();

  const curtain = page.locator('.compare-curtain-view');
  await expect(curtain).toBeVisible();
  await expect(overlay).toHaveCount(0);
  // The switch and its options are in the same place here, with the other option pressed, and
  // the view's card is as large: the layer cards below it have not moved. The direction of the
  // border stands where the slider did.
  expect(await switchPlace(curtain)).toEqual(switchInOverlay);
  expect(await boxOf(curtain.locator('.compare-mode-card'))).toEqual(cardInOverlay);
  expect(await boxOf(curtain.locator('.compare-layer-card').first())).toEqual(layerCardsInOverlay);
  // It is a switch as wide as the one above it, with neither icon nor name before it.
  const directionBox = await boxOf(curtain.locator('.compare-curtain-mode'));
  expect(directionBox.y).toBeGreaterThanOrEqual(switchBoxInOverlay.y + switchBoxInOverlay.height);
  expect([directionBox.x, directionBox.width]).toEqual([switchBoxInOverlay.x, switchBoxInOverlay.width]);
  await expect(curtain.locator('.compare-mode-card .material-icons')).toHaveCount(0);
  await expect(curtain.locator('.compare-curtain-print')).toBeVisible();
  await expect(page.locator('.document-pane-frame')).toHaveCount(0);
  await expect(page.locator('.compare-curtain-layer.is-primary img, .compare-curtain-layer.is-primary canvas').first()).toBeVisible();
  await expect(page.locator('.compare-curtain-layer.is-compare img, .compare-curtain-layer.is-compare canvas').first()).toBeVisible();
  await expect.poll(() => page.locator('.compare-curtain-layer.is-compare .document-render-container')
    .evaluate((node) => /** @type {HTMLElement} */ (node).style.transform)).toBe('scale(1) translate(0px, 0px) rotate(0.5deg)');
  await expect(curtain.locator('.compare-curtain-label.is-primary')).toHaveText('A · page 1');
  await expect(curtain.locator('.compare-curtain-label.is-compare')).toHaveText('B · page 2');

  // The toolbar is the overlay view's: Leave first and red, then reset and Print, and settings
  // and help at the end.
  const toolbar = curtain.locator('.compare-curtain-toolbar');
  const ownButtons = toolbar.locator(':scope > button');
  await expect(ownButtons).toHaveCount(3);
  // Each of them is an icon alone, with its name as tooltip and accessible name.
  const toolbarButtons = await ownButtons.evaluateAll((buttons) => buttons.map((button) => ({
    icons: button.querySelectorAll('.material-icons').length,
    text: Array.from(button.childNodes).filter((child) => !(child instanceof Element && child.classList.contains('material-icons')))
      .map((child) => child.textContent.trim()).join(''),
    named: !!button.getAttribute('aria-label') && button.getAttribute('title') === button.getAttribute('aria-label'),
  })));
  for (const button of toolbarButtons) expect(button).toEqual({ icons: 1, text: '', named: true });
  const leave = ownButtons.first();
  await expect(leave).toHaveAttribute('aria-label', LEAVE);
  await expect(leave).toHaveCSS('background-color', 'rgb(220, 38, 38)');
  await expect(toolbar.locator('.compare-view-mode, .compare-curtain-mode')).toHaveCount(0);
  // The view's own controls are the first thing in the side panel: the mode switch, written
  // out, and below it the direction of the border, a switch of the same kind.
  const modeCard = curtain.locator('.compare-side-panel > :first-child');
  await expect(modeCard).toHaveClass(/compare-mode-card/);
  const modes = modeCard.locator('.compare-view-mode .compare-view-mode-option');
  await expect(modes).toHaveText(['Transparency', 'Curtain']);
  await expect(modes.nth(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(modes.nth(1)).toHaveAttribute('aria-pressed', 'true');
  const directions = modeCard.locator('.compare-curtain-mode button');
  await expect(directions).toHaveText(['Horizontal', 'Vertical']);
  await expect(directions.nth(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(directions.nth(1)).toHaveAttribute('aria-pressed', 'true');
  // The two switches look the same: the pressed option of one has the fill, the text colour and
  // the weight of the pressed option of the other, and so have the two that are not pressed.
  const look = (locator) => locator.evaluate((node) => {
    const style = getComputedStyle(node);
    return [style.backgroundColor, style.color, style.fontWeight, style.height];
  });
  expect(await look(directions.nth(1))).toEqual(await look(modes.nth(1)));
  expect(await look(directions.nth(0))).toEqual(await look(modes.nth(0)));
  expect(await look(directions.nth(1))).not.toEqual(await look(directions.nth(0)));
  expect(await curtain.locator('.compare-side-panel').evaluate((panel) => panel.scrollWidth - panel.clientWidth)).toBe(0);
  // Settings and help: the last two buttons, at the right end of the row.
  const viewport = page.viewportSize();
  const helpBox = await toolbar.locator('.help-button').boundingBox();
  const gearBox = await toolbar.locator('.settings-button').boundingBox();
  if (!viewport || !helpBox || !gearBox) throw new Error('toolbar end not laid out');
  expect(viewport.width - (helpBox.x + helpBox.width)).toBeLessThan(24);
  expect(gearBox.x + gearBox.width).toBeLessThanOrEqual(helpBox.x);
  // The settings open over the view; Escape closes the dialog and not the view.
  await toolbar.locator('.settings-button').click();
  await expect(page.locator('.odv-settings-backdrop')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.odv-settings-backdrop')).toHaveCount(0);
  await expect(curtain).toBeVisible();

  // The side panel is the overlay view's: a card per layer with what was set there. Nothing
  // stands between the toolbar and the row of panel and stage. Layer 2 (page B, above) is the
  // selected one.
  await expect(curtain.locator(':scope > *')).toHaveCount(2);
  await expect(curtain.locator(':scope > .compare-overlay-body > *')).toHaveCount(3);
  await expect(curtain.locator('.compare-side-panel .compare-layer-card')).toHaveCount(2);
  const cardA = curtain.locator('.compare-layer-card.is-primary');
  const cardB = curtain.locator('.compare-layer-card.is-compare');
  await expect(cardA.locator('.compare-layer-page')).toHaveText('page 1');
  await expect(cardB.locator('.compare-layer-page')).toHaveText('page 2');
  await expect(field(cardB, 'Rotation in degrees')).toHaveValue('0.5');
  await expect(cardB.locator('.compare-layer-select')).toHaveAttribute('aria-pressed', 'true');
  await expect(cardA.locator('.compare-layer-select')).toHaveAttribute('aria-pressed', 'false');
  await expect(curtain.locator('.compare-layer-top')).toHaveCount(0);
  // The panel takes its width from the stage, which still fills the rest of the row.
  const panelBox = await curtain.locator('.compare-side-panel').boundingBox();
  const laidOut = await curtain.locator('.compare-curtain-stage').boundingBox();
  if (!panelBox || !laidOut) throw new Error('curtain view not laid out');
  expect(panelBox.width).toBe(352);
  expect(laidOut.x).toBeGreaterThan(panelBox.x + panelBox.width);
  expect(laidOut.width).toBeGreaterThan(400);
  await expect(curtain.getByRole('button', { name: 'Print the curtain view as one page' })).toBeEnabled();
  expect(await clipOfB(page)).toBe('inset(0% 0% 0% 50%)');

  // Keyboard on the border: Right +1 %, Shift+Left −10 %. It has focus when the view opens
  // (here the settings dialog gave the focus back to its button).
  const border = curtain.getByRole('slider', { name: /Border between/ });
  await border.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(border).toHaveAttribute('aria-valuenow', '41');
  expect(await clipOfB(page)).toBe('inset(0% 0% 0% 41%)');

  // Drag the border to a quarter of the stage.
  const stageBox = await curtain.locator('.compare-curtain-stage').boundingBox();
  const borderBox = await border.boundingBox();
  if (!stageBox || !borderBox) throw new Error('curtain stage not laid out');
  const startX = borderBox.x + borderBox.width / 2;
  const y = stageBox.y + stageBox.height / 2;
  await page.mouse.move(startX, y);
  await page.mouse.down();
  await page.mouse.move(stageBox.x + stageBox.width * 0.25, y, { steps: 8 });
  await page.mouse.up();
  const dragged = Number(await border.getAttribute('aria-valuenow'));
  expect(Math.abs(dragged - 25)).toBeLessThan(1);

  // Horizontal mode: own position (50 %), page B below the line.
  await curtain.getByRole('button', { name: 'Horizontal' }).click();
  await expect(directions.nth(0)).toHaveAttribute('aria-pressed', 'true');
  // Chromium serializes inset(50% 0% 0% 0%) in its shortest form.
  expect(await clipOfB(page)).toBe('inset(50% 0% 0%)');
  await curtain.getByRole('button', { name: 'Vertical' }).click();
  await expect(border).toHaveAttribute('aria-valuenow', String(dragged));

  // Dragging the stage away from the border moves the selected layer, and the border stays.
  const beforeDrag = await layerTransform(page, 'compare');
  expect(beforeDrag).toBe('scale(1) translate(0px, 0px) rotate(0.5deg)');
  const grabX = stageBox.x + stageBox.width * 0.7;
  const grabY = stageBox.y + stageBox.height * 0.6;
  await page.mouse.move(grabX, grabY);
  await page.mouse.down();
  await page.mouse.move(grabX + 30, grabY + 12, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => layerTransform(page, 'compare')).toBe('scale(1) translate(30px, 12px) rotate(0.5deg)');
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('30.0');
  await expect(field(cardB, 'Vertical offset in pixels')).toHaveValue('12.0');
  expect(await layerTransform(page, 'primary')).toBe('');
  await expect(border).toHaveAttribute('aria-valuenow', String(dragged));
  // The press gave the stage the focus: the arrow keys move the layer now, 1 px and Shift 10 px.
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Shift+ArrowUp');
  await expect.poll(() => layerTransform(page, 'compare')).toBe('scale(1) translate(29px, 2px) rotate(0.5deg)');
  await expect(border).toHaveAttribute('aria-valuenow', String(dragged));
  // Ctrl+wheel over the stage zooms the selected layer 1 %.
  await page.mouse.move(grabX, grabY);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -100);
  await page.keyboard.up('Control');
  await expect(field(cardB, 'Page zoom in percent')).toHaveValue('101.0');
  // The other layer is picked in the panel and moved the same way.
  await cardA.locator('.compare-layer-select').click();
  await curtain.locator('.compare-curtain-stage').focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => layerTransform(page, 'primary')).toBe('scale(1) translate(0px, 1px) rotate(0deg)');
  // A press on the border takes the keys back: the arrows move the border again.
  const borderNow = await border.boundingBox();
  if (!borderNow) throw new Error('border not laid out');
  await page.mouse.click(borderNow.x + borderNow.width / 2, stageBox.y + stageBox.height * 0.3);
  await expect(border).toBeFocused();
  const pressed = Number(await border.getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowRight');
  await expect(border).toHaveAttribute('aria-valuenow', String(pressed + 1));
  await expect.poll(() => layerTransform(page, 'primary')).toBe('scale(1) translate(0px, 1px) rotate(0deg)');

  // The reset in the toolbar clears both layers.
  await toolbar.getByRole('button', { name: 'Reset both layers: zoom, rotation, position and color' }).click();
  await expect.poll(() => layerTransform(page, 'compare')).toBe('');
  await expect.poll(() => layerTransform(page, 'primary')).toBe('');
  await expect(toolbar.getByRole('button', { name: 'Reset both layers: zoom, rotation, position and color' })).toBeDisabled();
  await field(cardB, 'Rotation in degrees').fill('0.5');
  await field(cardB, 'Rotation in degrees').press('Enter');

  // The mode switch shows the overlay view, with what was set here; and back again.
  await modes.nth(0).click();
  await expect(curtain).toHaveCount(0);
  await expect(overlay).toBeVisible();
  await expect(field(overlay.locator('.compare-layer-card.is-compare'), 'Rotation in degrees')).toHaveValue('0.5');
  await overlay.getByRole('button', { name: CURTAIN_READY }).click();
  await expect(curtain).toBeVisible();
  // The border starts over with the view: its position is the view's own.
  await expect(border).toHaveAttribute('aria-valuenow', '50');
  await expect(border).toBeFocused();

  // Escape leaves for the compare view, also when the curtain was opened from the overlay view.
  await page.keyboard.press('Escape');
  await expect(curtain).toHaveCount(0);
  await expect(overlay).toHaveCount(0);
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();

  // Now the compare toolbar entry is enabled. Leave returns to the compare view.
  await expect(entry).toHaveAttribute('aria-disabled', 'false');
  await entry.click();
  await expect(curtain).toBeVisible();
  await curtain.getByRole('button', { name: LEAVE }).click();
  await expect(curtain).toHaveCount(0);
  await expect(page.locator('.compare-overlay-view')).toHaveCount(0);
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();

  // Opened from the compare view, the mode switch opens the overlay view in its place; its
  // Leave returns to the compare view.
  await entry.click();
  await expect(curtain).toBeVisible();
  await curtain.locator('.compare-curtain-overlay').click();
  await expect(curtain).toHaveCount(0);
  await expect(overlay).toBeVisible();
  await overlay.getByRole('button', { name: LEAVE_OVERLAY }).click();
  await expect(overlay).toHaveCount(0);
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
});

test('curtain view: both pages show the same colour as side by side for the same adjustment, after calibration', async ({ page }) => {
  await openCompare(page, COLOUR_SESSION);
  // Non-neutral and different per page, so a page drawn without its adjustment cannot match.
  const adjustments = {
    primary: { brightness: 120, contrast: 90, grayscale: 30, invert: true },
    compare: { brightness: 80, contrast: 130, grayscale: 60, invert: false },
  };
  /** @type {Record<string, Object>} */
  const side = {};
  for (const pane of /** @type {const} */ (['primary', 'compare'])) {
    // The pane's zone stands for the page: the image is set in the floating image panel.
    const zone = page.locator(`.compare-zoom-zone.is-${pane}`);
    await setImageAdjustment(zone, adjustments[pane]);
    await expect(page.locator(`.document-pane-frame.is-${pane}-pane canvas`)).toHaveCount(1);
  }
  for (const pane of ['primary', 'compare']) {
    side[pane] = await drawnPixelStats(page, `.document-pane-frame.is-${pane}-pane canvas`);
  }
  expect(side.primary).not.toEqual(side.compare);

  // The overlay and curtain views have an image adjustment of their own: the same one is set
  // on the layers. Then calibrate in the overlay view, and open the curtain from there.
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const overlay = page.locator('.compare-overlay-view');
  await expect(overlay).toBeVisible();
  for (const pane of /** @type {const} */ (['primary', 'compare'])) {
    await setImageAdjustment(overlay.locator(`.compare-layer-card.is-${pane}`), adjustments[pane]);
    await showLayerTab(overlay.locator(`.compare-layer-card.is-${pane}`), 'Basic');
  }
  await overlay.locator('.compare-layer-card.is-compare').getByRole('spinbutton', { name: 'Rotation in degrees' }).fill('0.5');
  await overlay.locator('.compare-layer-card.is-compare').getByRole('spinbutton', { name: 'Rotation in degrees' }).press('Enter');
  await overlay.getByRole('button', { name: CURTAIN_READY }).click();
  await expect(page.locator('.compare-curtain-view')).toBeVisible();

  await expectSamePixels(page, '.compare-curtain-layer.is-primary canvas', side.primary);
  await expectSamePixels(page, '.compare-curtain-layer.is-compare canvas', side.compare);
});

test('curtain view: Print opens the one shared print dialog for the composed page', async ({ page }) => {
  await openCompare(page);
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  await page.locator('.compare-overlay-view').getByRole('button', { name: CURTAIN_READY }).click();
  const curtain = page.locator('.compare-curtain-view');
  await expect(curtain).toBeVisible();

  await curtain.getByRole('button', { name: 'Print the curtain view as one page' }).click();
  const dialog = page.locator('.odv-prd-backdrop');
  await expect(dialog).toHaveCount(1);
  await expect(curtain.locator('.odv-prd-backdrop')).toBeVisible();
  await expect(dialog.locator('.odv-prd-summary')).toHaveText('Prepare the curtain view of pages 1 and 2 as one page.');
  await expect(dialog.locator('input[name="activeScope"]')).toHaveCount(0);

  // Escape closes the dialog first; the curtain view stays.
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(curtain).toBeVisible();
});
