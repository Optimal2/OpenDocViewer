// File: tests/ui/compare-overlay.spec.mjs
/**
 * Overlay view of the compare mode (CompareOverlayView.jsx, CompareLayerPanel.jsx,
 * utils/compareOverlay.js): opened from the toolbar only while two pages are compared, it stacks
 * page A below page B with their own transforms. A side panel starts with the view's own
 * controls, the mode switch and the slider between the two layers, and then holds one card per
 * layer, with the settings on tabs; the layer selected there is the one that dragging and the
 * arrow keys move. Leave returns to the compare view with the calibration kept in the viewer
 * context.
 * The image adjustment is the view's own, as the alignment is: what a page has side by side
 * does not show here, and what it gets here does not show side by side. The same adjustment
 * draws the same colour in both, and the view's reset clears the view's with the layout.
 * The alignment (zoom, offset and rotation) belongs to this view and the curtain view: it is
 * saved with the page and shown only there. Its zoom and its rotation are apart from the page's
 * own zoom and rotation in the ordinary viewer: neither follows the other.
 * The side panel's edge is the thumbnail pane's (tests/ui/thumbnail-pane-edge.spec.mjs), with the
 * panel's own widths (utils/compareOverlay.js COMPARE_SIDE_PANEL_WIDTH): 288 narrowest, 480
 * widest, 352 default, hidden under 144.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';
import {
  COLOUR_SESSION, drawnPixelStats, expectSamePixels, readImageAdjustment, setImageAdjustment, showLayerTab,
} from './compareImageAdjust.mjs';
import { expectPaneRotation, expectPaneZoom, paneZone, pressInZone, stepPaneZoom, zoneControl } from './paneState.mjs';

const LEAVE = 'Leave the overlay view and return to the compare view';
const RESET_LAYERS = 'Reset both layers: zoom, rotation, position and color';

/** @param {import('@playwright/test').Page} page @param {Object=} session Defaults to the signed-PDF fixtures. */
async function openCompare(page, session = undefined) {
  await loadSession(page, { session });
  await expect(page.locator('#thumbnail-1 .thumbnail-image-stage img')).toBeVisible();
  // Single-page view: no overlay button.
  await expect(page.locator('.compare-overlay-button')).toHaveCount(0);
  await page.locator('#thumbnail-2').click({ button: 'right' });
  await page.locator('.odv-context-menu-item', { hasText: /show to right/i }).click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  // The pages are adjusted from their zones.
  await expect(page.locator('.compare-zoom-zone')).toHaveCount(2);
}

/** @param {import('@playwright/test').Page} page @param {'primary'|'compare'} target */
function layerTransform(page, target) {
  return page.locator(`.compare-overlay-layer.is-${target} .document-render-container`)
    .evaluate((node) => /** @type {HTMLElement} */ (node).style.transform);
}

/** @param {import('@playwright/test').Locator} scope @param {string} name */
function field(scope, name) {
  return scope.getByRole('spinbutton', { name });
}

/**
 * The card of one layer in the side panel: layer 1 is page A, layer 2 page B.
 * @param {import('@playwright/test').Locator} view @param {(1|2)} number
 */
function layerCard(view, number) {
  return view.locator(`.compare-side-panel .compare-layer-card[data-odv-layer="${number}"]`);
}

test('overlay view: open from compare, calibrate, close and reopen keep the calibration', async ({ page }) => {
  await openCompare(page);

  // In the compare view page B gets a zoom of its own and a quarter turn, from its zone. Both
  // are the ordinary viewer's and stay there.
  await stepPaneZoom(page, 'compare', 100, 130);
  await pressInZone(page, 'compare', zoneControl(page, 'rotate-right', 'compare'));
  await expectPaneRotation(page, 90, 'compare');

  // Open the overlay view: full surface with its own toolbar, the main toolbar is gone.
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  await expect(view).toBeVisible();
  await expect(page.locator('.document-pane-frame')).toHaveCount(0);
  await expect(page.locator('.compare-button')).toHaveCount(0);
  await expect(page.locator('.compare-overlay-layer.is-primary img, .compare-overlay-layer.is-primary canvas').first()).toBeVisible();
  await expect(page.locator('.compare-overlay-layer.is-compare img, .compare-overlay-layer.is-compare canvas').first()).toBeVisible();

  // The toolbar's own buttons are icons alone, with the name as tooltip and accessible name.
  // Leave comes first, then reset and Print (which follows the configuration). Nothing swaps
  // the layers and nothing copies the calibration.
  const toolbarButtons = await view.locator('.compare-overlay-toolbar > button').evaluateAll((buttons) => buttons.map((button) => ({
    icons: button.querySelectorAll('.material-icons').length,
    text: Array.from(button.childNodes).filter((child) => !(child instanceof Element && child.classList.contains('material-icons')))
      .map((child) => child.textContent.trim()).join(''),
    named: !!button.getAttribute('aria-label') && button.getAttribute('title') === button.getAttribute('aria-label'),
  })));
  expect(toolbarButtons.length).toBeGreaterThanOrEqual(2);
  await expect(view.locator('.compare-overlay-swap, .compare-overlay-copy, .compare-overlay-status')).toHaveCount(0);
  for (const button of toolbarButtons) expect(button).toEqual({ icons: 1, text: '', named: true });
  await expect(view.locator('.compare-overlay-toolbar > button').first()).toHaveAttribute('aria-label', LEAVE);
  // The view's own controls are the first thing in the side panel, not a part of the toolbar.
  // The mode switch is written out: this view pressed, the curtain view beside it. Below it
  // is the slider between the two layers.
  const modeCard = view.locator('.compare-side-panel > :first-child');
  await expect(modeCard).toHaveClass(/compare-mode-card/);
  await expect(view.locator('.compare-overlay-toolbar').locator('.compare-view-mode, .compare-overlay-opacity')).toHaveCount(0);
  const modes = modeCard.locator('.compare-view-mode .compare-view-mode-option');
  await expect(modes).toHaveText(['Transparency', 'Curtain']);
  await expect(modes.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(modes.nth(1)).toHaveAttribute('aria-pressed', 'false');
  // The slider has layer 1's tag at its left end and layer 2's at its right, in the colours
  // of the layer cards' tags, and neither a name nor a number: the row is the same on both
  // sides of its middle, where the even blend is marked.
  const blendRow = modeCard.locator('.compare-overlay-opacity-group');
  await expect(blendRow).toHaveText('12');
  await expect(blendRow.locator('.material-icons, .compare-overlay-opacity-value')).toHaveCount(0);
  await expect(blendRow).toHaveAttribute('title', 'Blend between Layer 1 and Layer 2: Layer 2 at 50 %');
  await expect(blendRow.getByRole('slider')).toHaveAccessibleName('Blend between Layer 1 and Layer 2');
  await expect(blendRow.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Layer 2 at 50 %');
  const blend = await blendRow.evaluate((row) => {
    const box = (node) => node.getBoundingClientRect();
    const card = box(row.closest('.compare-mode-card'));
    const [first, second] = [...row.querySelectorAll('.compare-blend-end')];
    const mark = box(row.querySelector('.image-adjust-slider-mark'));
    const slider = box(row.querySelector('input'));
    const cardTag = (number) => getComputedStyle(document.querySelector(`.compare-layer-card[data-odv-layer="${number}"] .compare-layer-tag`)).backgroundColor;
    return {
      leftGap: Math.round((box(first).left - card.left) * 10) / 10,
      rightGap: Math.round((card.right - box(second).right) * 10) / 10,
      tagWidths: [box(first).width, box(second).width],
      sliderOffCentre: Math.abs((slider.left + slider.right) / 2 - (card.left + card.right) / 2),
      markOffCentre: Math.abs((mark.left + mark.right) / 2 - (card.left + card.right) / 2),
      tagColours: [getComputedStyle(first).backgroundColor, getComputedStyle(second).backgroundColor],
      cardTagColours: [cardTag(1), cardTag(2)],
    };
  });
  expect(blend.leftGap).toBe(blend.rightGap);
  expect(blend.tagWidths[0]).toBe(blend.tagWidths[1]);
  expect(blend.sliderOffCentre).toBeLessThanOrEqual(0.5);
  expect(blend.markOffCentre).toBeLessThanOrEqual(0.5);
  expect(blend.tagColours).toEqual(blend.cardTagColours);
  expect(blend.tagColours[0]).not.toBe(blend.tagColours[1]);
  // Nothing of the card is wider than the panel.
  expect(await view.locator('.compare-side-panel').evaluate((panel) => panel.scrollWidth - panel.clientWidth)).toBe(0);
  // Then the side panel has a card per layer.
  await expect(view.locator('.compare-side-panel .compare-layer-card')).toHaveCount(2);
  const cardA = layerCard(view, 1);
  const cardB = layerCard(view, 2);
  await expect(cardA.locator('.compare-layer-page')).toHaveText('page 1');
  await expect(cardB.locator('.compare-layer-page')).toHaveText('page 2');

  // Page B lies on top at 50 %, without the ordinary viewer's zoom and angle.
  // The order is fixed, so no card says which layer is on top. Layer 2 is the selected one at
  // first.
  const layerB = page.locator('.compare-overlay-layer.is-compare');
  await expect(layerB).toHaveClass(/is-top/);
  await expect(layerB).toHaveCSS('opacity', '0.5');
  await expect(view.locator('.compare-layer-top')).toHaveCount(0);
  await expect(cardB.locator('.compare-layer-select')).toHaveAttribute('aria-pressed', 'true');
  await expect(cardA.locator('.compare-layer-select')).toHaveAttribute('aria-pressed', 'false');
  await expect(field(cardB, 'Page zoom in percent')).toHaveValue('100.0');
  await expect(field(cardB, 'Rotation in degrees')).toHaveValue('0.0');
  expect(await layerTransform(page, 'compare')).toBe('');
  // The alignment's own zoom and angle, typed with a decimal comma.
  await field(cardB, 'Page zoom in percent').fill('101,5');
  await field(cardB, 'Page zoom in percent').press('Enter');
  await expect.poll(() => layerTransform(page, 'compare')).toBe('scale(1.015) translate(0px, 0px) rotate(0deg)');
  await field(cardB, 'Rotation in degrees').fill('0,3');
  await field(cardB, 'Rotation in degrees').press('Enter');
  await expect.poll(() => layerTransform(page, 'compare')).toBe('scale(1.015) translate(0px, 0px) rotate(0.3deg)');
  // Basic has no sliders: a value is its field, and the buttons beside it.
  await expect(cardB.getByRole('slider')).toHaveCount(0);
  expect(await layerTransform(page, 'primary')).toBe('');
  // The Basic tab now holds an adjustment, and says so.
  await expect(cardB.getByRole('tab', { name: /^Basic/ })).toHaveClass(/is-adjusted/);
  await expect(cardB.getByRole('tab', { name: /^Color/ })).not.toHaveClass(/is-adjusted/);

  // The slider between the layers: Right +1 %, Shift+Left −10 %. What it sets is the
  // opacity of layer 2; the left end is layer 1 alone and the right end layer 2 alone.
  const slider = view.locator('input.compare-overlay-opacity');
  await expect(slider).toHaveValue('50');
  await slider.focus();
  await page.keyboard.press('Home');
  await expect(layerB).toHaveCSS('opacity', '0');
  await expect(blendRow).toHaveAttribute('title', 'Blend between Layer 1 and Layer 2: Layer 2 at 0 %');
  await page.keyboard.press('End');
  await expect(layerB).toHaveCSS('opacity', '1');
  await expect(page.locator('.compare-overlay-layer.is-primary')).toHaveCSS('opacity', '1');
  // A press on the track just beside the mark is not pulled to it: only a drag is.
  const sliderBox = await slider.boundingBox();
  const perPixel = 100 / (sliderBox.width - 16);
  const middleX = sliderBox.x + sliderBox.width / 2;
  const middleY = sliderBox.y + sliderBox.height / 2;
  // Dragged from the right end to one pixel beside the mark, the value is the even blend.
  await page.mouse.move(sliderBox.x + sliderBox.width - 8, middleY);
  await page.mouse.down();
  await page.mouse.move(middleX + 30, middleY, { steps: 4 });
  await expect(slider).toHaveValue(String(Math.round(50 + 30 * perPixel)));
  await page.mouse.move(middleX + 1, middleY, { steps: 4 });
  await expect(slider).toHaveValue('50');
  await page.mouse.up();
  await expect(layerB).toHaveCSS('opacity', '0.5');
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(slider).toHaveValue('41');
  await expect(layerB).toHaveCSS('opacity', '0.41');

  // The arrow keys move the selected layer only, with no mode to switch on first.
  await view.locator('.compare-overlay-stage').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('2.0');
  await expect(field(cardB, 'Vertical offset in pixels')).toHaveValue('10.0');
  expect(await layerTransform(page, 'primary')).toBe('');

  // Drag moves the selected layer too: dx/dy are CSS px at scale 1, so 203 px at 101.5 % is 200.
  const stageBox = await view.locator('.compare-overlay-stage').boundingBox();
  const startX = Math.round(stageBox.x + stageBox.width / 2);
  const startY = Math.round(stageBox.y + stageBox.height / 2);
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 203, startY, { steps: 7 });
  await page.mouse.up();
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('202.0');

  // Leave: back to the compare view with both pages. The alignment is saved but not shown
  // there: page B has its own zoom and its quarter turn from before, and is not moved.
  await view.getByRole('button', { name: LEAVE }).click();
  await expect(view).toHaveCount(0);
  await expect(page.locator('.document-pane-frame.is-primary-pane')).toBeVisible();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  await expectPaneZoom(page, 130, 'compare');
  await expectPaneRotation(page, 90, 'compare');
  expect(await page.locator('.document-pane-frame.is-compare-pane .document-render-container')
    .evaluate((node) => /** @type {HTMLElement} */ (node).style.transform)).toBe('');

  // Reopen: the alignment and the blend are kept. Layer 2 is the selected one again.
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  await expect(view.locator('input.compare-overlay-opacity')).toHaveValue('41');
  await expect(layerB).toHaveClass(/is-top/);
  await expect(layerB).toHaveCSS('opacity', '0.41');
  await expect(cardB.locator('.compare-layer-select')).toHaveAttribute('aria-pressed', 'true');
  await expect(field(cardB, 'Page zoom in percent')).toHaveValue('101.5');
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('202.0');
  await expect(field(cardB, 'Vertical offset in pixels')).toHaveValue('10.0');
  await expect(field(cardB, 'Rotation in degrees')).toHaveValue('0.3');
  await expect.poll(() => layerTransform(page, 'compare')).toBe('scale(1.015) translate(202px, 10px) rotate(0.3deg)');

  // Reset clears both layers: the alignment with its angle. Nothing is then left to reset.
  const reset = view.getByRole('button', { name: RESET_LAYERS });
  await expect(reset).toBeEnabled();
  await reset.click();
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('0.0');
  await expect(field(cardB, 'Page zoom in percent')).toHaveValue('100.0');
  await expect(field(cardB, 'Rotation in degrees')).toHaveValue('0.0');
  await expect.poll(() => layerTransform(page, 'compare')).toBe('');
  await expect(reset).toBeDisabled();
  await expect(cardB.getByRole('tab', { name: /^Basic/ })).not.toHaveClass(/is-adjusted/);

  // Escape closes the view as well. The page's own zoom and turn in the ordinary viewer were
  // not the overlay view's to reset.
  await view.locator('.compare-overlay-stage').focus();
  await page.keyboard.press('Escape');
  await expect(view).toHaveCount(0);
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  await expectPaneZoom(page, 130, 'compare');
  await expectPaneRotation(page, 90, 'compare');
});

/**
 * Whether the page inside `selector` is drawn lying (wider than tall). The fixture pages are
 * upright, so a lying page is one drawn with a quarter turn. A turned page is drawn by a canvas,
 * whose bitmap has the turned size; an upright one is the plain image.
 * @param {import('@playwright/test').Page} page @param {string} selector
 * @returns {Promise<(boolean|null)>} null while no page surface is there.
 */
function drawnLying(page, selector) {
  return page.evaluate((scope) => {
    const canvas = /** @type {(HTMLCanvasElement|null)} */ (document.querySelector(`${scope} canvas[data-page-number]`));
    if (canvas) return canvas.width > canvas.height;
    const image = /** @type {(HTMLImageElement|null)} */ (document.querySelector(`${scope} img[data-page-number]`));
    return image && image.naturalWidth > 0 ? image.naturalWidth > image.naturalHeight : null;
  }, selector);
}

test('rotation: a turn in the ordinary viewer is not a turn in the overlay and curtain views, and the other way round', async ({ page }) => {
  await openCompare(page);
  const PANE_B = '.document-pane-frame.is-compare-pane';
  const LAYER_A = '.compare-overlay-layer.is-primary';
  const LAYER_B = '.compare-overlay-layer.is-compare';
  await expect.poll(() => drawnLying(page, PANE_B)).toBe(false);

  // Page B is turned a quarter in the compare view, from its zone. Its thumbnail follows;
  // page A's is upright and unmarked.
  const thumbA = page.locator('#thumbnail-1 .thumbnail-image-stage');
  const thumbB = page.locator('#thumbnail-2 .thumbnail-image-stage');
  await pressInZone(page, 'compare', zoneControl(page, 'rotate-right', 'compare'));
  await expectPaneRotation(page, 90, 'compare');
  await expect.poll(() => drawnLying(page, PANE_B)).toBe(true);
  await expect(thumbB.locator('img.thumbnail')).toHaveClass(/is-sideways/);
  await expect(thumbA.locator('img.thumbnail')).not.toHaveClass(/is-sideways/);

  // The overlay view: both layers are upright, and layer B's rotation reads 0.
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  const cardA = layerCard(view, 1);
  const cardB = layerCard(view, 2);
  await expect(view).toBeVisible();
  await expect(field(cardB, 'Rotation in degrees')).toHaveValue('0.0');
  await expect.poll(() => drawnLying(page, LAYER_B)).toBe(false);
  await expect.poll(() => drawnLying(page, LAYER_A)).toBe(false);
  expect(await layerTransform(page, 'compare')).toBe('');

  // Layer A is turned a quarter here, and a little more: the canvas draws the quarter turn.
  await field(cardA, 'Rotation in degrees').fill('91.5');
  await field(cardA, 'Rotation in degrees').press('Enter');
  await expect.poll(() => drawnLying(page, LAYER_A)).toBe(true);
  await expect.poll(() => layerTransform(page, 'primary')).toBe('scale(1) translate(0px, 0px) rotate(1.5deg)');
  await expect.poll(() => drawnLying(page, LAYER_B)).toBe(false);

  // The curtain view shows the same layers: A lying, B upright.
  await view.getByRole('button', { name: 'Curtain: show the calibrated pages with a draggable border' }).click();
  const curtain = page.locator('.compare-curtain-view');
  await expect(curtain).toBeVisible();
  await expect.poll(() => drawnLying(page, '.compare-curtain-layer.is-primary')).toBe(true);
  await expect.poll(() => drawnLying(page, '.compare-curtain-layer.is-compare')).toBe(false);
  // Leaving the curtain view goes to the compare view, also when it was opened from the overlay view.
  await page.keyboard.press('Escape');
  await expect(curtain).toHaveCount(0);
  await expect(view).toHaveCount(0);

  // Back in the compare view: page A is upright and reads 0, page B is still turned a quarter.
  await expect(page.locator(PANE_B)).toBeVisible();
  await expectPaneRotation(page, 0, 'primary');
  await expectPaneRotation(page, 90, 'compare');
  await expect.poll(() => drawnLying(page, '.document-pane-frame.is-primary-pane')).toBe(false);
  await expect.poll(() => drawnLying(page, PANE_B)).toBe(true);
  // Page A's stage has no fine angle left over from the overlay view.
  expect(await page.locator('.document-pane-frame.is-primary-pane .document-render-container')
    .evaluate((node) => /** @type {HTMLElement} */ (node).style.transform)).toBe('');
  // The thumbnails follow the ordinary viewer: page B's is turned, and page A's, turned only
  // in the overlay view, is upright and not marked as adjusted.
  await expect(thumbB.locator('img.thumbnail')).toHaveClass(/is-sideways/);
  await expect(thumbA.locator('img.thumbnail')).not.toHaveClass(/is-sideways/);
  await expect(thumbA.locator('.thumbnail-selection-badge.edited')).toHaveCount(0);

  // And the overlay view has kept its own: A turned, B upright.
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  await expect(view).toBeVisible();
  await expect(field(cardA, 'Rotation in degrees')).toHaveValue('91.5');
  await expect(field(cardB, 'Rotation in degrees')).toHaveValue('0.0');
  await expect.poll(() => drawnLying(page, LAYER_A)).toBe(true);
  await expect.poll(() => drawnLying(page, LAYER_B)).toBe(false);
});

test('overlay view: the layer selected in the side panel is the one the pointer and the arrow keys move', async ({ page }) => {
  await openCompare(page);
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  const stage = view.locator('.compare-overlay-stage');
  const cardA = layerCard(view, 1);
  const cardB = layerCard(view, 2);
  await expect(page.locator('.compare-overlay-layer.is-compare img, .compare-overlay-layer.is-compare canvas').first()).toBeVisible();
  await expect(stage).toHaveAttribute('data-odv-selected-layer', '2');

  // Select layer 1, the layer below: it is the one that moves, and layer 2 stays.
  await cardA.locator('.compare-layer-select').click();
  await expect(cardA).toHaveClass(/is-selected/);
  await expect(cardB).not.toHaveClass(/is-selected/);
  await expect(stage).toHaveAttribute('data-odv-selected-layer', '1');
  // The header keeps the focus, and the arrow keys move the layer from there too.
  await page.keyboard.press('ArrowLeft');
  await expect(field(cardA, 'Horizontal offset in pixels')).toHaveValue('-1.0');

  const box = await stage.boundingBox();
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 61, y + 30, { steps: 6 });
  await page.mouse.up();
  await expect(field(cardA, 'Horizontal offset in pixels')).toHaveValue('60.0');
  await expect(field(cardA, 'Vertical offset in pixels')).toHaveValue('30.0');
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('0.0');
  await expect.poll(() => layerTransform(page, 'primary')).toMatch(/translate\(60px, 30px\)/);
  expect(await layerTransform(page, 'compare')).toBe('');

  // A field's arrow keys are its own, one step of 0.1 for the rotation: they do not move
  // the layer.
  await field(cardA, 'Rotation in degrees').focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(field(cardA, 'Rotation in degrees')).toHaveValue('0.2');
  await expect(field(cardA, 'Horizontal offset in pixels')).toHaveValue('60.0');

  // The tabs keep their arrow keys as well, and each card has its own tab.
  await cardA.getByRole('tab', { name: /^Basic/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(cardA.locator('[role="tabpanel"]')).toHaveAttribute('data-odv-layer-tab', 'color');
  await expect(cardB.locator('[role="tabpanel"]')).toHaveAttribute('data-odv-layer-tab', 'basic');
  await expect(cardA.getByRole('slider', { name: 'Brightness' })).toBeVisible();
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('0.0');

  // The card's own reset clears its layer alone.
  await field(cardB, 'Vertical offset in pixels').fill('7');
  await field(cardB, 'Vertical offset in pixels').press('Enter');
  await cardA.getByRole('button', { name: 'Reset Layer 1: zoom, rotation, position and color' }).click();
  await showLayerTab(cardA, 'Basic');
  await expect(field(cardA, 'Horizontal offset in pixels')).toHaveValue('0.0');
  await expect(field(cardA, 'Rotation in degrees')).toHaveValue('0.0');
  await expect(field(cardB, 'Vertical offset in pixels')).toHaveValue('7.0');
});

test('overlay view: with "Move with the mouse" off a drag leaves the layer where it is; the keys and the fields still move it, and the choice holds in the curtain view', async ({ page }) => {
  await openCompare(page);
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  const stage = view.locator('.compare-overlay-stage');
  const cardA = layerCard(view, 1);
  const cardB = layerCard(view, 2);
  await expect(page.locator('.compare-overlay-layer.is-compare img, .compare-overlay-layer.is-compare canvas').first()).toBeVisible();
  const mouseMove = (card) => card.getByRole('checkbox', { name: 'Move with the mouse' });
  const dragStage = async (target, dx, dy) => {
    const box = await target.boundingBox();
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 6 });
    await page.mouse.up();
  };

  // Each card has the switch below its position row, on from the start.
  await expect(mouseMove(cardA)).toBeChecked();
  await expect(mouseMove(cardB)).toBeChecked();
  const rowsB = await cardB.locator('[data-odv-layer-row]').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-odv-layer-row')));
  expect(rowsB).toEqual(['zoom', 'rotation', 'position', 'mouse-move']);
  const positionBox = await cardB.locator('[data-odv-layer-row="position"] .compare-layer-offset').boundingBox();
  const switchBox = await mouseMove(cardB).boundingBox();
  expect(switchBox.y).toBeGreaterThanOrEqual(positionBox.y + positionBox.height);
  // The checkbox stands in the last column, under the rows' resets.
  const resetBox = await cardB.locator('[data-odv-reset="zoom"]').boundingBox();
  expect(Math.abs((switchBox.x + switchBox.width / 2) - (resetBox.x + resetBox.width / 2))).toBeLessThanOrEqual(1);
  // The long name does not widen the column of the short names: the fields of the three rows
  // start at the same place, and a field has the width a slider had.
  const zoomFieldBox = await field(cardB, 'Page zoom in percent').boundingBox();
  const rotationFieldBox = await field(cardB, 'Rotation in degrees').boundingBox();
  const xFieldBox = await field(cardB, 'Horizontal offset in pixels').boundingBox();
  expect([Math.round(rotationFieldBox.x), Math.round(xFieldBox.x)]).toEqual([Math.round(zoomFieldBox.x), Math.round(zoomFieldBox.x)]);
  expect(zoomFieldBox.width).toBeGreaterThan(100);

  // On: a drag moves layer 2, the selected layer.
  expect(await stage.evaluate((node) => getComputedStyle(node).cursor)).toBe('move');
  await dragStage(stage, 40, 20);
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('40.0');
  await expect(field(cardB, 'Vertical offset in pixels')).toHaveValue('20.0');

  // The switch goes off under a drag in progress (as from a second pointer): the drag is
  // dropped, and the layer is back where the drag found it.
  const stageBox = await stage.boundingBox();
  const centreX = Math.round(stageBox.x + stageBox.width / 2);
  const centreY = Math.round(stageBox.y + stageBox.height / 2);
  await page.mouse.move(centreX, centreY);
  await page.mouse.down();
  await page.mouse.move(centreX + 10, centreY + 5, { steps: 3 });
  await expect(stage).toHaveClass(/is-dragging/);
  expect(await layerTransform(page, 'compare')).toMatch(/translate\(50px, 25px\)/);
  await mouseMove(cardB).evaluate((box) => /** @type {HTMLInputElement} */ (box).click());
  await expect(mouseMove(cardB)).not.toBeChecked();
  await page.mouse.move(centreX + 50, centreY + 25, { steps: 4 });
  await expect(stage).not.toHaveClass(/is-dragging/);
  expect(await layerTransform(page, 'compare')).toMatch(/translate\(40px, 20px\)/);
  await page.mouse.up();
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('40.0');
  await expect(field(cardB, 'Vertical offset in pixels')).toHaveValue('20.0');

  // Off for layer 2: the drag leaves it, the stage has no move cursor, and nothing is dragging.
  await expect(stage).toHaveClass(/is-move-off/);
  expect(await stage.evaluate((node) => getComputedStyle(node).cursor)).toBe('default');
  await dragStage(stage, 70, 50);
  await expect(stage).not.toHaveClass(/is-dragging/);
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('40.0');
  await expect(field(cardB, 'Vertical offset in pixels')).toHaveValue('20.0');
  expect(await layerTransform(page, 'compare')).toMatch(/translate\(40px, 20px\)/);
  // The arrow keys, the field and Ctrl+wheel still act on it.
  await stage.focus();
  await page.keyboard.press('ArrowRight');
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('41.0');
  await field(cardB, 'Vertical offset in pixels').fill('25');
  await field(cardB, 'Vertical offset in pixels').press('Enter');
  await expect(field(cardB, 'Vertical offset in pixels')).toHaveValue('25.0');
  await page.mouse.move(centreX, centreY);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -100);
  await page.keyboard.up('Control');
  await expect(field(cardB, 'Page zoom in percent')).toHaveValue('101.0');
  // It is no adjustment: the switch alone would not have marked the layer, and a reset keeps it.
  await cardB.getByRole('button', { name: 'Reset Layer 2: zoom, rotation, position and color' }).click();
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('0.0');
  await expect(mouseMove(cardB)).not.toBeChecked();

  // The switch is the layer's own: layer 1 still moves when it is the selected one.
  await cardA.locator('.compare-layer-select').click();
  await expect(stage).not.toHaveClass(/is-move-off/);
  await dragStage(stage, 30, 10);
  await expect(field(cardA, 'Horizontal offset in pixels')).toHaveValue('30.0');
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('0.0');

  // The choice holds in the curtain view, where layer 2 is the selected one again.
  await view.getByRole('button', { name: 'Curtain: show the calibrated pages with a draggable border' }).click();
  const curtain = page.locator('.compare-curtain-view');
  await expect(curtain).toBeVisible();
  const curtainStage = curtain.locator('.compare-curtain-stage');
  const curtainB = layerCard(curtain, 2);
  await expect(mouseMove(curtainB)).not.toBeChecked();
  await expect(mouseMove(layerCard(curtain, 1))).toBeChecked();
  await expect(curtainStage).toHaveClass(/is-move-off/);
  // The border keeps its own drag whatever the switch says, and the layer stays.
  const curtainBox = await curtainStage.boundingBox();
  const border = curtain.getByRole('slider', { name: /Border between/ });
  const borderBox = await border.boundingBox();
  const borderY = curtainBox.y + curtainBox.height / 2;
  await page.mouse.move(borderBox.x + borderBox.width / 2, borderY);
  await page.mouse.down();
  await page.mouse.move(curtainBox.x + curtainBox.width * 0.25, borderY, { steps: 8 });
  await page.mouse.up();
  expect(Math.abs(Number(await border.getAttribute('aria-valuenow')) - 25)).toBeLessThan(1);
  await expect(field(curtainB, 'Horizontal offset in pixels')).toHaveValue('0.0');
  // Away from the border, a drag of the stage leaves the layer.
  const awayX = curtainBox.x + curtainBox.width * 0.8;
  const awayY = curtainBox.y + curtainBox.height * 0.8;
  await page.mouse.move(awayX, awayY);
  await page.mouse.down();
  await page.mouse.move(awayX + 50, awayY + 30, { steps: 6 });
  await page.mouse.up();
  await expect(field(curtainB, 'Horizontal offset in pixels')).toHaveValue('0.0');
  await expect(field(curtainB, 'Vertical offset in pixels')).toHaveValue('0.0');
  // On again: the same drag moves it.
  await mouseMove(curtainB).check();
  await expect(curtainStage).not.toHaveClass(/is-move-off/);
  await page.mouse.move(awayX, awayY);
  await page.mouse.down();
  await page.mouse.move(awayX + 50, awayY + 30, { steps: 6 });
  await page.mouse.up();
  await expect(field(curtainB, 'Horizontal offset in pixels')).toHaveValue('50.0');
  await expect(field(curtainB, 'Vertical offset in pixels')).toHaveValue('30.0');

  // The choice outlives the views: layer 1 off here, the views left and the overlay view opened again.
  await mouseMove(layerCard(curtain, 1)).uncheck();
  await curtain.getByRole('button', { name: 'Leave the curtain view and return to the compare view' }).click();
  await expect(curtain).toHaveCount(0);
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  await expect(view).toBeVisible();
  await expect(mouseMove(cardA)).not.toBeChecked();
  await expect(mouseMove(cardB)).toBeChecked();
});

test('overlay view: the side panel is dragged, hidden and shown like the thumbnail pane', async ({ page }) => {
  await openCompare(page);
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  const panel = view.locator('.compare-side-panel');
  const handle = view.locator('.thumbnail-pane-edge-handle');
  const stage = view.locator('.compare-overlay-stage');
  const panelWidth = async () => ((await panel.count()) === 0 ? 0 : Math.round((await panel.boundingBox()).width));
  const pressAndMove = async (dx) => {
    const box = await handle.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 8 });
    return { y, half: box.width / 2 };
  };

  await expect.poll(panelWidth).toBe(352);
  // Layer 2 holds the longest values a row can show, for the narrowest width below.
  const cardB = layerCard(view, 2);
  await field(cardB, 'Rotation in degrees').fill('-180');
  await field(cardB, 'Rotation in degrees').press('Enter');
  await field(cardB, 'Page zoom in percent').fill('800');
  await field(cardB, 'Page zoom in percent').press('Enter');
  await expect(field(cardB, 'Rotation in degrees')).toHaveValue('-180.0');
  await expect(field(cardB, 'Page zoom in percent')).toHaveValue('800.0');
  await expect(handle).toHaveAttribute('aria-label', 'Layer panel width');
  await expect(handle).toHaveAttribute('aria-valuenow', '352');
  // Both cards fit in the default width without a horizontal scroll.
  expect(await panel.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  const stageBefore = await stage.boundingBox();

  // Dragged wider, the stage gives up the width; the widest is 480.
  await pressAndMove(80);
  await page.mouse.up();
  await expect.poll(panelWidth).toBe(432);
  await expect.poll(async () => Math.round((await stage.boundingBox()).width)).toBe(Math.round(stageBefore.width) - 80);
  await pressAndMove(600);
  await page.mouse.up();
  await expect.poll(panelWidth).toBe(480);

  // Narrower than the narrowest it holds 288, dimmed; past the collapse point it snaps away.
  const press = await pressAndMove(-280);
  await expect.poll(panelWidth).toBe(288);
  await expect(panel).toHaveClass(/is-collapse-hint/);
  // At the narrowest the values are still shown whole and the row still ends inside the card:
  // the field is what gives way, and the position's fields give up their unit for the value.
  for (const name of ['Rotation in degrees', 'Page zoom in percent']) {
    expect(await field(cardB, name).evaluate((input) => input.scrollWidth <= input.clientWidth), name).toBe(true);
  }
  const narrowRow = await cardB.locator('.compare-layer-rows').evaluate((rows) => {
    const inner = rows.getBoundingClientRect().right - parseFloat(getComputedStyle(rows).paddingRight);
    const reset = rows.querySelector('[data-odv-reset="rotation"]').getBoundingClientRect();
    const display = (selector) => getComputedStyle(rows.querySelector(selector)).display;
    return {
      overhang: Math.round((reset.right - inner) * 10) / 10,
      units: [
        display('[data-odv-layer-row="zoom"] .compare-transform-unit'),
        display('[data-odv-layer-axis="x"] .compare-transform-unit'),
        display('[data-odv-layer-axis="x"] .compare-transform-prefix'),
      ],
    };
  });
  expect(narrowRow.overhang).toBeLessThanOrEqual(0.5);
  expect(narrowRow.units).toEqual(['flex', 'none', 'flex']);
  await page.mouse.move(60 + press.half, press.y, { steps: 4 });
  await expect(panel).toHaveCount(0);
  await page.mouse.up();
  await expect(handle).toHaveAttribute('aria-valuenow', '0');
  // Hidden, the pages stay and the stage has the panel's width too.
  await expect(stage).toBeVisible();
  expect((await stage.boundingBox()).width).toBeGreaterThan(stageBefore.width + 250);

  // The show button brings the panel back at the width it had before the drag that hid it.
  await view.getByRole('button', { name: 'Show the layer panel' }).click();
  await expect.poll(panelWidth).toBe(480);
  await handle.dblclick();
  await expect.poll(panelWidth).toBe(352);

  // The width outlives the view: to the curtain view and back, and out to the compare view.
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(panelWidth).toBe(368);
  await view.locator('.compare-overlay-curtain').click();
  const curtain = page.locator('.compare-curtain-view');
  await expect(curtain).toBeVisible();
  // The curtain view shows the same panel at the same width, and a change there comes back.
  const curtainPanelWidth = async () => Math.round((await curtain.locator('.compare-side-panel').boundingBox()).width);
  await expect.poll(curtainPanelWidth).toBe(368);
  await curtain.locator('.thumbnail-pane-edge-handle').focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(curtainPanelWidth).toBe(384);
  await curtain.locator('.compare-curtain-overlay').click();
  await expect(view).toBeVisible();
  await expect.poll(panelWidth).toBe(384);
  await handle.focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(panelWidth).toBe(368);
  await view.getByRole('button', { name: LEAVE }).click();
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  await expect.poll(panelWidth).toBe(368);
});

test('overlay view: a row ends with its step buttons and its reset, the rotation does not come round, and a tab keeps its width', async ({ page }) => {
  await openCompare(page);
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  await expect(view).toBeVisible();
  const cardB = layerCard(view, 2);
  const step = (name) => cardB.locator(`[data-odv-layer-step="${name}"]`);
  const reset = (name) => cardB.locator(`[data-odv-reset="${name}"]`);
  // Nothing is adjusted yet, so no row has anything to reset: the buttons are there, greyed.
  for (const name of ['zoom', 'rotation', 'position']) await expect(reset(name)).toBeDisabled();
  /** Left edge and width of the card's two tabs, to a tenth. */
  const tabPlaces = () => cardB.getByRole('tab').evaluateAll((tabs) => tabs
    .map((tab) => tab.getBoundingClientRect())
    .map((box) => [Math.round(box.left * 10) / 10, Math.round(box.width * 10) / 10]));
  const tabsAtRest = await tabPlaces();

  // Zoom: one percent a press, from the two buttons at the end of the row.
  await step('zoom-in').click();
  await expect(field(cardB, 'Page zoom in percent')).toHaveValue('101.0');
  await step('zoom-out').click();
  await step('zoom-out').click();
  await expect(field(cardB, 'Page zoom in percent')).toHaveValue('99.0');
  await expect.poll(() => layerTransform(page, 'compare')).toBe('scale(0.99) translate(0px, 0px) rotate(0deg)');
  // The buttons are 24 px, the repository's floor for a pointer target, and stand a row apart.
  const places = await cardB.locator('.compare-layer-step').evaluateAll((buttons) => buttons.map((button) => {
    const box = button.getBoundingClientRect();
    return { top: Math.round(box.top), bottom: Math.round(box.bottom), width: Math.round(box.width), height: Math.round(box.height) };
  }));
  expect(places).toHaveLength(4);
  for (const place of places) expect([place.width, place.height]).toEqual([24, 24]);
  expect(places[2].top - places[0].bottom).toBeGreaterThanOrEqual(8);
  // A row's reset is the same size and ends the row: after the steps, twice their distance
  // from them, and in one column for the three rows.
  const resetPlaces = await cardB.locator('.compare-layer-row-reset').evaluateAll((buttons) => buttons.map((button) => {
    const box = button.getBoundingClientRect();
    return { left: Math.round(box.left), width: Math.round(box.width), height: Math.round(box.height) };
  }));
  expect(resetPlaces).toHaveLength(3);
  for (const place of resetPlaces) expect([place.width, place.height, place.left]).toEqual([24, 24, resetPlaces[0].left]);
  const stepToReset = await cardB.locator('[data-odv-layer-row="zoom"]').evaluate((row) => {
    const [out, zoomIn, rowReset] = [...row.querySelectorAll('button')].map((button) => button.getBoundingClientRect());
    return { betweenSteps: Math.round(zoomIn.left - out.right), toReset: Math.round(rowReset.left - zoomIn.right) };
  });
  expect(stepToReset).toEqual({ betweenSteps: 4, toReset: 8 });
  // The zoom is off its neutral value now, so its reset is lit, and no other.
  await expect(reset('zoom')).toBeEnabled();
  await expect(reset('rotation')).toBeDisabled();

  // The tab now holds an adjustment and is marked, and the tabs are where they were. They
  // also stay there when the other tab is the shown one.
  await expect(cardB.getByRole('tab', { name: /^Basic/ })).toHaveClass(/is-adjusted/);
  expect(await tabPlaces()).toEqual(tabsAtRest);
  await showLayerTab(cardB, 'Color');
  expect(await tabPlaces()).toEqual(tabsAtRest);
  // Color ends its rows in the same column: a reset for each value, greyed at the neutral one.
  const colourResets = await cardB.locator('.compare-layer-row-reset').evaluateAll((buttons) => buttons.map((button) => (
    [button.getAttribute('data-odv-reset'), Math.round(button.getBoundingClientRect().left), button.disabled]
  )));
  expect(colourResets).toEqual(['brightness', 'contrast', 'grayscale'].map((name) => [name, resetPlaces[0].left, true]));
  await field(cardB, 'Brightness in percent (100 = unchanged)').fill('130');
  await field(cardB, 'Brightness in percent (100 = unchanged)').press('Enter');
  await expect(reset('brightness')).toBeEnabled();
  await reset('brightness').click();
  await expect(field(cardB, 'Brightness in percent (100 = unchanged)')).toHaveValue('100');
  await expect(reset('brightness')).toBeDisabled();
  await showLayerTab(cardB, 'Basic');

  // The tab's name stands in the middle of the tab, with the mark as without it.
  const tabMargins = await cardB.getByRole('tab').evaluateAll((tabs) => tabs.map((tab) => {
    const name = tab.querySelector('.compare-layer-tab-name').getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    return Math.round((name.left - box.left) - (box.right - name.right));
  }));
  expect(tabMargins).toEqual([0, 0]);

  // The position row: X's field and Y's field on one line. The first starts where the fields
  // of the rows above start, the second ends where the step buttons end, and the two are
  // equally wide. The fields show as fields, and the name of the row stands apart from them.
  const positionRow = cardB.locator('[data-odv-layer-row="position"]');
  const boxOf = async (locator) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error('not laid out');
    return box;
  };
  const nameBox = await boxOf(positionRow.locator('.image-adjust-name'));
  const xBox = await boxOf(positionRow.locator('[data-odv-layer-axis="x"]'));
  const yBox = await boxOf(positionRow.locator('[data-odv-layer-axis="y"]'));
  const zoomBox = await boxOf(field(cardB, 'Page zoom in percent'));
  const zoomStepsBox = await boxOf(cardB.locator('[data-odv-layer-row="zoom"] .compare-layer-steps'));
  await expect(positionRow.locator('.compare-layer-axis-divider')).toHaveCount(0);
  expect(xBox.x - (nameBox.x + nameBox.width)).toBeGreaterThanOrEqual(8);
  expect(Math.abs(xBox.x - zoomBox.x)).toBeLessThanOrEqual(0.5);
  expect(Math.abs((yBox.x + yBox.width) - (zoomStepsBox.x + zoomStepsBox.width))).toBeLessThanOrEqual(0.5);
  expect(Math.abs(xBox.width - yBox.width)).toBeLessThanOrEqual(0.5);
  expect(yBox.x - (xBox.x + xBox.width)).toBeGreaterThanOrEqual(4);
  expect(Math.round(xBox.y)).toBe(Math.round(yBox.y));
  const xField = field(cardB, 'Horizontal offset in pixels');
  // The axis stands inside the field's frame, before the value, and the unit after it: both
  // dimmed, both in the room the input keeps for them, and the value centred between them.
  const inside = (locator) => locator.evaluate((holder) => {
    const input = holder.querySelector('input');
    const box = input.getBoundingClientRect();
    const style = getComputedStyle(input);
    const lead = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
    const trail = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
    const place = (selector) => {
      const node = holder.querySelector(selector);
      if (!node) return null;
      const rect = node.getBoundingClientRect();
      return {
        text: node.textContent,
        inFrame: rect.left >= box.left && rect.right <= box.right,
        clearOfValue: rect.right <= lead + 0.5 || rect.left >= trail - 0.5,
        opacity: getComputedStyle(node).opacity,
        pointer: getComputedStyle(node).pointerEvents,
      };
    };
    return { align: style.textAlign, prefix: place('.compare-transform-prefix'), unit: place('.compare-transform-unit') };
  });
  const dimmed = (text) => ({ text, inFrame: true, clearOfValue: true, opacity: '0.65', pointer: 'none' });
  expect(await inside(positionRow.locator('[data-odv-layer-axis="x"]'))).toEqual({ align: 'center', prefix: dimmed('X'), unit: dimmed('px') });
  expect(await inside(positionRow.locator('[data-odv-layer-axis="y"]'))).toEqual({ align: 'center', prefix: dimmed('Y'), unit: dimmed('px') });
  expect(await inside(cardB.locator('[data-odv-layer-row="zoom"]'))).toEqual({ align: 'center', prefix: null, unit: dimmed('%') });
  expect(await inside(cardB.locator('[data-odv-layer-row="rotation"]'))).toEqual({ align: 'center', prefix: null, unit: dimmed('°') });
  // The zoom and the rotation show as fields too, with the frame the position's fields have.
  const frameOf = (locator) => locator.evaluate((input) => {
    const style = getComputedStyle(input);
    return [style.borderTopColor, style.backgroundColor];
  });
  expect(await frameOf(field(cardB, 'Page zoom in percent'))).toEqual(await frameOf(xField));
  expect(await frameOf(field(cardB, 'Rotation in degrees'))).toEqual(await frameOf(xField));
  // A press on what stands in the frame lands in the field.
  await positionRow.locator('[data-odv-layer-axis="x"] .compare-transform-unit').click({ force: true });
  await expect(xField).toBeFocused();
  // At the panel's default width a position field shows a negative four-digit offset whole.
  await xField.fill('-1234.5');
  await xField.press('Enter');
  await expect(xField).toHaveValue('-1234.5');
  expect(await xField.evaluate((input) => input.scrollWidth <= input.clientWidth)).toBe(true);
  await expect(reset('position')).toBeEnabled();
  await reset('position').click();
  await expect(xField).toHaveValue('0.0');
  await expect(reset('position')).toBeDisabled();
  const borderOf = (locator) => locator.evaluate((input) => getComputedStyle(input).borderTopColor);
  const framed = await borderOf(xField);
  expect(framed).not.toBe('rgba(0, 0, 0, 0)');
  // A value that cannot be read is marked in red, in this field as in the others.
  await xField.fill('abc');
  await xField.press('Enter');
  await expect(xField).toHaveAttribute('aria-invalid', 'true');
  expect(await borderOf(xField)).toBe('rgb(198, 40, 40)');
  await xField.fill('0');
  await xField.press('Enter');
  await expect(xField).not.toHaveAttribute('aria-invalid', 'true');
  expect(await borderOf(xField)).toBe(framed);

  // Rotation: a quarter turn a press, and it keeps the fine angle.
  await field(cardB, 'Rotation in degrees').fill('0.5');
  await field(cardB, 'Rotation in degrees').press('Enter');
  await step('rotate-right').click();
  await expect(field(cardB, 'Rotation in degrees')).toHaveValue('90.5');
  await step('rotate-left').click();
  await expect(field(cardB, 'Rotation in degrees')).toHaveValue('0.5');
  // The separate row of quarter-turn buttons is gone.
  await expect(view.locator('[data-odv-layer-row="quarter"]')).toHaveCount(0);

  // The rotation stops at the end it is taken to: -180 is not shown as 180, and a further
  // step does not come out at the other end.
  const rotationField = field(cardB, 'Rotation in degrees');
  await rotationField.fill('-179.9');
  await rotationField.press('Enter');
  await rotationField.press('ArrowDown');
  await expect(rotationField).toHaveValue('-180.0');
  // The longest value the field holds, a negative three-digit angle, is shown whole.
  expect(await rotationField.evaluate((input) => input.scrollWidth <= input.clientWidth)).toBe(true);
  await rotationField.press('ArrowDown');
  await expect(rotationField).toHaveValue('-180.0');
  await rotationField.press('ArrowUp');
  await expect(rotationField).toHaveValue('-179.9');
  await rotationField.fill('179.9');
  await rotationField.press('Enter');
  await rotationField.press('ArrowUp');
  await expect(rotationField).toHaveValue('180.0');
  await rotationField.press('ArrowUp');
  await expect(rotationField).toHaveValue('180.0');

  // A row's reset clears that row's value and leaves the others: first the rotation, then
  // the zoom, and with nothing left the tab loses its mark.
  await reset('rotation').click();
  await expect(rotationField).toHaveValue('0.0');
  await expect(reset('rotation')).toBeDisabled();
  await expect(field(cardB, 'Page zoom in percent')).toHaveValue('99.0');
  await expect(cardB.getByRole('tab', { name: /^Basic/ })).toHaveClass(/is-adjusted/);
  await reset('zoom').click();
  await expect(field(cardB, 'Page zoom in percent')).toHaveValue('100.0');
  await expect(reset('zoom')).toBeDisabled();
  await expect(cardB.getByRole('tab', { name: /^Basic/ })).not.toHaveClass(/is-adjusted/);
  expect(await layerTransform(page, 'compare')).toBe('');

  // The position's fields keep their unit down to a panel of 336 px, where a field with its
  // unit still holds a negative three-digit offset, and give it up below that.
  const handle = view.locator('.thumbnail-pane-edge-handle');
  const unitShown = () => cardB.locator('[data-odv-layer-axis="x"] .compare-transform-unit')
    .evaluate((unit) => getComputedStyle(unit).display !== 'none');
  await handle.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(handle).toHaveAttribute('aria-valuenow', '336');
  expect(await unitShown()).toBe(true);
  await field(cardB, 'Horizontal offset in pixels').fill('-123.4');
  await field(cardB, 'Horizontal offset in pixels').press('Enter');
  expect(await field(cardB, 'Horizontal offset in pixels').evaluate((input) => input.scrollWidth <= input.clientWidth)).toBe(true);
  await handle.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(handle).toHaveAttribute('aria-valuenow', '320');
  expect(await unitShown()).toBe(false);
  expect(await field(cardB, 'Horizontal offset in pixels').evaluate((input) => input.scrollWidth <= input.clientWidth)).toBe(true);
});

test('overlay view of one page over itself: the layers are adjusted apart, and the page keeps layer A\'s alignment', async ({ page }) => {
  await loadSession(page);
  await expect(page.locator('#thumbnail-1 .thumbnail-image-stage img')).toBeVisible();
  // Compare mode from the toolbar opens with the same page in both panes.
  await page.locator('.toolbar .compare-button').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  await expect(view).toBeVisible();
  await expect(page.locator('.compare-overlay-layer.is-compare img, .compare-overlay-layer.is-compare canvas').first()).toBeVisible();

  // Dragging moves the selected layer (B, on top) and leaves the layer below where it is.
  const stageBox = await view.locator('.compare-overlay-stage').boundingBox();
  const startX = Math.round(stageBox.x + stageBox.width / 2);
  const startY = Math.round(stageBox.y + stageBox.height / 2);
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 120, startY + 40, { steps: 7 });
  await page.mouse.up();
  const cardA = layerCard(view, 1);
  const cardB = layerCard(view, 2);
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('120.0');
  await expect(field(cardB, 'Vertical offset in pixels')).toHaveValue('40.0');
  await expect(field(cardA, 'Horizontal offset in pixels')).toHaveValue('0.0');
  await expect.poll(() => layerTransform(page, 'compare')).toMatch(/translate\(120px, 40px\)/);
  expect(await layerTransform(page, 'primary')).toBe('');

  // The same holds for the image, on the cards' Color tabs: B's own, A untouched.
  const neutral = { brightness: 100, contrast: 100, grayscale: 0, invert: false };
  const changedB = { brightness: 140, contrast: 100, grayscale: 0, invert: true };
  await setImageAdjustment(cardB, changedB);
  expect(await readImageAdjustment(cardB)).toEqual(changedB);
  expect(await readImageAdjustment(cardA)).toEqual(neutral);
  await expect(cardB.getByRole('tab', { name: /^Color/ })).toHaveClass(/is-adjusted/);
  await expect(cardA.getByRole('tab', { name: /^Color/ })).not.toHaveClass(/is-adjusted/);

  // And the other way: a change to A is not B's.
  await showLayerTab(cardA, 'Basic');
  await showLayerTab(cardB, 'Basic');
  await field(cardA, 'Rotation in degrees').fill('1.5');
  await field(cardA, 'Rotation in degrees').press('Enter');
  await expect(field(cardA, 'Rotation in degrees')).toHaveValue('1.5');
  await expect(field(cardB, 'Rotation in degrees')).toHaveValue('0.0');
  await expect(field(cardB, 'Horizontal offset in pixels')).toHaveValue('120.0');

  // Closed, both panes show the one page again. The image set on layer B and the angle were
  // the overlay view's: the panes show neither.
  await view.getByRole('button', { name: LEAVE }).click();
  await expect(view).toHaveCount(0);
  for (const pane of /** @type {const} */ (['primary', 'compare'])) {
    await expectPaneRotation(page, 0, pane);
    expect(await readImageAdjustment(paneZone(page, pane)), pane).toEqual(neutral);
  }
  // Layer A's alignment is the page's: opened again, neither layer has layer B's offset.
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  await expect(view).toBeVisible();
  for (const card of [cardA, cardB]) {
    await expect(field(card, 'Rotation in degrees')).toHaveValue('1.5');
    await expect(field(card, 'Horizontal offset in pixels')).toHaveValue('0.0');
    await expect(field(card, 'Vertical offset in pixels')).toHaveValue('0.0');
  }
});

/** Non-neutral starting adjustments set in the compare view, one per page. */
const START_A = { brightness: 120, contrast: 90, grayscale: 30, invert: true };
const START_B = { brightness: 80, contrast: 130, grayscale: 60, invert: false };

/**
 * Sets START_A and START_B on the two pages of the compare view, in the floating image panel.
 * @param {import('@playwright/test').Page} page
 */
async function adjustBothPagesInCompare(page) {
  for (const [pane, values] of /** @type {const} */ ([['primary', START_A], ['compare', START_B]])) {
    await setImageAdjustment(paneZone(page, pane), values);
    await expect(page.locator(`.document-pane-frame.is-${pane}-pane canvas`)).toHaveCount(1);
  }
}

test('overlay view: the colour set side by side does not show here, and the same adjustment set here gives the same colour', async ({ page }) => {
  await openCompare(page, COLOUR_SESSION);
  await adjustBothPagesInCompare(page);
  const sideA = await drawnPixelStats(page, '.document-pane-frame.is-primary-pane canvas');
  const sideB = await drawnPixelStats(page, '.document-pane-frame.is-compare-pane canvas');
  // The two pages carry different adjustments, so their colour differs.
  expect(sideA).not.toEqual(sideB);

  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  await expect(view).toBeVisible();
  // The layers open unadjusted: a page without an adjustment is drawn as its image, not on a
  // canvas, and no Color tab holds anything.
  await expect(page.locator('.compare-overlay-layer.is-primary img').first()).toBeVisible();
  await expect(page.locator('.compare-overlay-layer canvas')).toHaveCount(0);
  await expect(view.locator('.compare-layer-tab.is-adjusted')).toHaveCount(0);

  // The same adjustment set on the layers draws the same colour as side by side.
  await setImageAdjustment(layerCard(view, 1), START_A);
  await setImageAdjustment(layerCard(view, 2), START_B);
  await expectSamePixels(page, '.compare-overlay-layer.is-primary canvas', sideA);
  await expectSamePixels(page, '.compare-overlay-layer.is-compare canvas', sideB);
});

test('overlay view: the image adjustment is the view\'s own in both directions, kept with the page, and reset clears layout and image of both layers', async ({ page }) => {
  await openCompare(page);
  await adjustBothPagesInCompare(page);
  const neutral = { brightness: 100, contrast: 100, grayscale: 0, invert: false };

  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  const cardA = layerCard(view, 1);
  const cardB = layerCard(view, 2);
  // What the pages have side by side is not what the layers open with: they are neutral here.
  await expect(cardA.getByRole('tab', { name: /^Color/ })).not.toHaveClass(/is-adjusted/);
  expect(await readImageAdjustment(cardA)).toEqual(neutral);
  expect(await readImageAdjustment(cardB)).toEqual(neutral);
  // With nothing of the view's own to clear, the reset of both layers has nothing to do.
  await expect(view.getByRole('button', { name: RESET_LAYERS })).toBeDisabled();

  // Change all four image fields on both layers, plus the layout of B.
  const changedA = { brightness: 150, contrast: 60, grayscale: 0, invert: false };
  const changedB = { brightness: 110, contrast: 105, grayscale: 100, invert: true };
  await setImageAdjustment(cardA, changedA);
  await setImageAdjustment(cardB, changedB);
  await showLayerTab(cardB, 'Basic');
  await cardB.getByRole('spinbutton', { name: 'Rotation in degrees' }).fill('-2');
  await cardB.getByRole('spinbutton', { name: 'Rotation in degrees' }).press('Enter');
  expect(await readImageAdjustment(cardA)).toEqual(changedA);
  expect(await readImageAdjustment(cardB)).toEqual(changedB);
  // The sliders show the same numbers as the fields.
  await expect(cardA.getByRole('slider', { name: 'Brightness' })).toHaveValue(String(changedA.brightness));
  await expect(cardB.getByRole('slider', { name: 'Grayscale' })).toHaveValue(String(changedB.grayscale));

  // Side by side the pages have what they had there: nothing of the view's came along.
  await view.getByRole('button', { name: LEAVE }).click();
  await expect(view).toHaveCount(0);
  expect(await readImageAdjustment(paneZone(page, 'primary'))).toEqual(START_A);
  expect(await readImageAdjustment(paneZone(page, 'compare'))).toEqual(START_B);
  // A change made side by side is not the view's either, and the view has kept its own.
  const laterA = { brightness: 70, contrast: 100, grayscale: 0, invert: false };
  await setImageAdjustment(paneZone(page, 'primary'), laterA);
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  await expect(view).toBeVisible();
  expect(await readImageAdjustment(cardA)).toEqual(changedA);
  expect(await readImageAdjustment(cardB)).toEqual(changedB);
  // The curtain view is the same kind of view: it shows the same adjustment.
  await view.locator('.compare-overlay-curtain').click();
  const curtain = page.locator('.compare-curtain-view');
  await expect(curtain).toBeVisible();
  expect(await readImageAdjustment(layerCard(curtain, 1))).toEqual(changedA);
  expect(await readImageAdjustment(layerCard(curtain, 2))).toEqual(changedB);
  await curtain.locator('.compare-curtain-overlay').click();
  await expect(view).toBeVisible();

  // Reset clears both layers to the neutral values: layout and image.
  await view.getByRole('button', { name: RESET_LAYERS }).click();
  await expect.poll(() => readImageAdjustment(cardA)).toEqual(neutral);
  await expect.poll(() => readImageAdjustment(cardB)).toEqual(neutral);
  await showLayerTab(cardB, 'Basic');
  await expect(cardB.getByRole('spinbutton', { name: 'Rotation in degrees' })).toHaveValue('0.0');
  await expect.poll(() => layerTransform(page, 'compare')).toBe('');
  await expect(view.locator('.compare-layer-tab.is-adjusted')).toHaveCount(0);

  // The reset was the view's: back in the compare view the pages still have their own.
  await view.getByRole('button', { name: LEAVE }).click();
  await expect(view).toHaveCount(0);
  expect(await readImageAdjustment(paneZone(page, 'primary'))).toEqual(laterA);
  expect(await readImageAdjustment(paneZone(page, 'compare'))).toEqual(START_B);
});

test('overlay and curtain views: a press on the stage followed by Shift shows no frame; the keyboard\'s focus ring is the selected layer\'s colour', async ({ page }) => {
  await openCompare(page);
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  await expect(view).toBeVisible();
  /** @param {import('@playwright/test').Locator} stage */
  const ring = (stage) => stage.evaluate((node) => {
    const style = getComputedStyle(node);
    const probe = document.createElement('span');
    document.body.appendChild(probe);
    const colourOf = (name) => { probe.style.color = `var(${name})`; return getComputedStyle(probe).color; };
    const colours = { 1: colourOf('--thumbnail-primary-color'), 2: colourOf('--thumbnail-compare-color') };
    probe.remove();
    return {
      focused: document.activeElement === node,
      browserRing: node.matches(':focus-visible'),
      outline: style.outlineStyle === 'none' ? 'none' : `${style.outlineStyle} ${style.outlineWidth}`,
      layer: style.outlineStyle === 'none' ? 0 : Number(Object.keys(colours).find((key) => colours[key] === style.outlineColor) || -1),
    };
  });
  /** Presses on the stage, moves the selected layer a little and holds Shift. */
  const pressDragAndShift = async (stage) => {
    const box = await stage.boundingBox();
    // Off the middle both ways: the curtain's border runs through the middle of its stage.
    const x = Math.round(box.x + box.width * 0.3);
    const y = Math.round(box.y + box.height * 0.75);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 24, y + 8, { steps: 4 });
    await page.mouse.up();
    // (Whether the browser would show its ring here depends on what was done before the
    // press: after a key it goes on saying so, also when the pointer is used again.)
    expect(await ring(stage)).toMatchObject({ focused: true, outline: 'none', layer: 0 });
    await page.keyboard.down('Shift');
    // The browser would show its ring now (a key was pressed): the stage leaves it out.
    const held = await ring(stage);
    await page.keyboard.press('ArrowRight');
    const stepped = await ring(stage);
    await page.keyboard.up('Shift');
    expect(held).toEqual({ focused: true, browserRing: true, outline: 'none', layer: 0 });
    expect(stepped).toEqual(held);
    expect(await ring(stage)).toEqual(held);
  };
  /** Brings the focus to the stage with the Tab key, from the last control of the side panel. */
  const tabToStage = async (scope, stage) => {
    await scope.locator('.compare-side-panel input[type="checkbox"]').last().focus();
    for (let i = 0; i < 6 && !(await ring(stage)).focused; i += 1) await page.keyboard.press('Tab');
  };

  const stage = view.locator('.compare-overlay-stage');
  // With either layer selected.
  for (const number of /** @type {const} */ ([1, 2])) {
    await layerCard(view, number).locator('.compare-layer-select').click();
    await expect(stage).toHaveAttribute('data-odv-selected-layer', String(number));
    await pressDragAndShift(stage);
  }
  // Reached with the keyboard, the stage shows its ring, in the colour of the selected layer.
  await tabToStage(view, stage);
  expect(await ring(stage)).toEqual({ focused: true, browserRing: true, outline: 'solid 2px', layer: 2 });
  await layerCard(view, 1).locator('.compare-layer-select').focus();
  await page.keyboard.press('Enter');
  await tabToStage(view, stage);
  expect(await ring(stage)).toEqual({ focused: true, browserRing: true, outline: 'solid 2px', layer: 1 });
  // A press on the stage takes the ring away again.
  await pressDragAndShift(stage);

  // The curtain view's stage is the same.
  await view.locator('.compare-overlay-curtain').click();
  const curtain = page.locator('.compare-curtain-view');
  await expect(curtain).toBeVisible();
  const curtainStage = curtain.locator('.compare-curtain-stage');
  await pressDragAndShift(curtainStage);
  // The curtain view opens with layer 2 selected, whichever layer the overlay view had.
  await expect(curtainStage).toHaveAttribute('data-odv-selected-layer', '2');
  await tabToStage(curtain, curtainStage);
  expect(await ring(curtainStage)).toEqual({ focused: true, browserRing: true, outline: 'solid 2px', layer: 2 });
});

test('overlay view: the toolbar ends with settings and help where the ordinary one has them, Leave is red, and the shown tab is framed in its layer\'s colour', async ({ page }) => {
  await openCompare(page);
  /** Where a button is: its distance from the window's right edge, its top and its size. */
  const place = async (selector) => {
    const box = await page.locator(selector).boundingBox();
    return {
      fromRight: Math.round(page.viewportSize().width - (box.x + box.width)),
      top: Math.round(box.y),
      width: Math.round(box.width),
      height: Math.round(box.height),
    };
  };
  const ordinary = { settings: await place('.toolbar .settings-button'), help: await place('.toolbar .help-button') };

  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  await expect(view).toBeVisible();
  const toolbar = view.locator('.compare-overlay-toolbar');
  // The same two buttons, in the same place.
  expect(await place('.compare-overlay-toolbar .settings-button')).toEqual(ordinary.settings);
  expect(await place('.compare-overlay-toolbar .help-button')).toEqual(ordinary.help);

  // Settings open over the view. Escape closes the dialog and not the view, and focus is back
  // on the gear.
  await toolbar.locator('.settings-button').click();
  const settings = page.locator('.odv-settings-backdrop');
  await expect(settings).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(settings).toHaveCount(0);
  await expect(view).toBeVisible();
  await expect(toolbar.locator('.settings-button')).toBeFocused();

  // The help menu has the manual and About. The manual opens over the view and closes back to it.
  await toolbar.locator('.help-button').click();
  await expect(page.getByRole('menuitem', { name: 'About OpenDocViewer' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'Manual', exact: true }).click();
  const manual = page.locator('.odv-help-backdrop--manual');
  await expect(manual).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(manual).toHaveCount(0);
  await expect(view).toBeVisible();
  await expect(toolbar.locator('.help-button')).toBeFocused();
  // An open help menu takes Escape for itself too.
  await toolbar.locator('.help-button').click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(view).toBeVisible();

  // Leave has a red fill; the buttons beside it have the toolbar's own.
  const leave = toolbar.getByRole('button', { name: LEAVE });
  await expect(leave).toHaveCSS('background-color', 'rgb(220, 38, 38)');
  await expect(leave).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(toolbar.locator('.compare-overlay-reset')).not.toHaveCSS('background-color', 'rgb(220, 38, 38)');

  // The shown tab of each card is framed in the layer's colour: one border of one width on the
  // three sides that do not meet the rows, and no band laid inside it.
  for (const number of /** @type {const} */ ([1, 2])) {
    const card = layerCard(view, number);
    const frame = await card.evaluate((node) => {
      const read = (tab) => {
        const style = getComputedStyle(tab);
        return {
          colors: [style.borderTopColor, style.borderLeftColor, style.borderRightColor],
          widths: [style.borderTopWidth, style.borderLeftWidth, style.borderRightWidth],
          bottom: style.borderBottomStyle,
          shadow: style.boxShadow,
        };
      };
      return {
        accent: getComputedStyle(node.querySelector('.compare-layer-tag')).backgroundColor,
        shown: read(node.querySelector('.compare-layer-tab[aria-selected="true"]')),
        other: read(node.querySelector('.compare-layer-tab[aria-selected="false"]')),
      };
    });
    expect(frame.shown.colors, `layer ${number}`).toEqual([frame.accent, frame.accent, frame.accent]);
    expect(new Set(frame.shown.widths).size, `layer ${number}`).toBe(1);
    expect(frame.shown.bottom, `layer ${number}`).toBe('none');
    expect(frame.shown.shadow, `layer ${number}`).toBe('none');
    // The tab that is not shown has no frame to see.
    expect(frame.other.colors, `layer ${number}`).toEqual(['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)']);
  }
  // The two layers have different colours, so the frames tell them apart.
  expect(await layerCard(view, 1).locator('.compare-layer-tag').evaluate((node) => getComputedStyle(node).backgroundColor))
    .not.toBe(await layerCard(view, 2).locator('.compare-layer-tag').evaluate((node) => getComputedStyle(node).backgroundColor));
});

test('overlay view: a Color slider marks its neutral value and pulls a dragged value to it, and the keys step past it', async ({ page }) => {
  await openCompare(page);
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  await expect(view).toBeVisible();
  const cardB = layerCard(view, 2);
  await showLayerTab(cardB, 'Color');
  const row = (name) => cardB.locator(`[data-odv-layer-row="${name}"]`);
  const slider = row('brightness').getByRole('slider');
  const value = field(cardB, 'Brightness in percent (100 = unchanged)');

  // Brightness and contrast have their neutral value in the middle of the range, and a mark
  // there. Grayscale has it at the end, where the slider stops by itself: no mark.
  await expect(row('brightness').locator('.image-adjust-slider-mark')).toHaveCount(1);
  await expect(row('contrast').locator('.image-adjust-slider-mark')).toHaveCount(1);
  await expect(row('grayscale').locator('.image-adjust-slider-mark')).toHaveCount(0);
  const places = await row('brightness').locator('.image-adjust-slider-wrap').evaluate((wrap) => {
    const input = wrap.querySelector('input').getBoundingClientRect();
    const mark = wrap.querySelector('.image-adjust-slider-mark');
    const box = mark.getBoundingClientRect();
    const style = getComputedStyle(mark);
    return {
      offCentre: Math.abs((box.left + box.width / 2) - (input.left + input.width / 2)),
      offMiddle: Math.abs((box.top + box.height / 2) - (input.top + input.height / 2)),
      width: box.width,
      inside: box.top >= input.top && box.bottom <= input.bottom,
      pointer: style.pointerEvents,
      shown: style.backgroundColor !== 'rgba(0, 0, 0, 0)',
      // The mark lies behind the slider, so the thumb covers it at the neutral value.
      behind: Number(style.zIndex) < Number(getComputedStyle(wrap.querySelector('input')).zIndex),
    };
  });
  expect(places.offCentre).toBeLessThanOrEqual(0.5);
  expect(places.offMiddle).toBeLessThanOrEqual(0.5);
  expect(places).toMatchObject({ width: 2, inside: true, pointer: 'none', shown: true, behind: true });

  // In forced colours (Windows high contrast) the mark is drawn in the text colour: a mixed
  // colour is replaced by the page's background there and would not be seen.
  await page.emulateMedia({ forcedColors: 'active' });
  const forced = await row('brightness').locator('.image-adjust-slider-mark').evaluate((mark) => {
    const probe = document.createElement('span');
    probe.style.cssText = 'background: CanvasText; color: Canvas;';
    document.body.appendChild(probe);
    const colours = { mark: getComputedStyle(mark).backgroundColor, text: getComputedStyle(probe).backgroundColor, page: getComputedStyle(probe).color };
    probe.remove();
    return colours;
  });
  expect(forced.mark).toBe(forced.text);
  expect(forced.mark).not.toBe(forced.page);
  await page.emulateMedia({ forcedColors: null });

  // A drag with the mouse. The thumb is at the middle, on the mark. What a pixel is worth
  // follows from the slider's width, so the values are reckoned from it and not written out:
  // the thumb's centre travels the width less the thumb's own 16 px.
  const box = await slider.boundingBox();
  const perPixel = 200 / (box.width - 16);
  // The test drags 30 px to one side and 6 px to the other: the slider must have room for
  // the first, and the second must lie outside the pull of two pixels.
  expect(box.width - 16).toBeGreaterThan(70);
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x + 30, middle.y, { steps: 6 });
  const far = Number(await slider.inputValue());
  expect(Math.abs(far - (100 + 30 * perPixel))).toBeLessThanOrEqual(3);
  await expect(value).toHaveValue(String(far));
  // Back to within two pixels of the mark, the button still held: the value is the neutral one.
  await page.mouse.move(middle.x + 1.5, middle.y, { steps: 6 });
  await expect(slider).toHaveValue('100');
  await expect(value).toHaveValue('100');
  await page.mouse.move(middle.x - 1.5, middle.y);
  await expect(slider).toHaveValue('100');
  // The pull is slight: six pixels off the mark the value is the dragged one again.
  await page.mouse.move(middle.x - 6, middle.y, { steps: 3 });
  const near = Number(await slider.inputValue());
  expect(Math.abs(near - (100 - 6 * perPixel))).toBeLessThanOrEqual(3);
  expect(near).toBeLessThan(100);
  // Let go inside the pull: the value rests at the neutral one, and the row has nothing to reset.
  await page.mouse.move(middle.x + 1, middle.y, { steps: 3 });
  await page.mouse.up();
  await expect(slider).toHaveValue('100');
  await expect(cardB.locator('[data-odv-reset="brightness"]')).toBeDisabled();

  // The keys are not pulled: one step leaves the neutral value, and two the other way pass it.
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveValue('101');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(slider).toHaveValue('99');
  await expect(value).toHaveValue('99');
  // A typed value near the neutral one is kept as typed.
  await value.fill('102');
  await value.press('Enter');
  await expect(slider).toHaveValue('102');
  // A press on the track beside the mark is the pointer too: it lands on the neutral value.
  // The thumb is taken out of the way first, since a press on the thumb moves nothing.
  await value.fill('160');
  await value.press('Enter');
  await expect(slider).toHaveValue('160');
  await page.mouse.click(middle.x - 1, middle.y);
  await expect(slider).toHaveValue('100');

  // Grayscale is not pulled to its end: a value dragged just off it is kept.
  const gray = row('grayscale').getByRole('slider');
  const grayBox = await gray.boundingBox();
  await page.mouse.move(grayBox.x + 8, grayBox.y + grayBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(grayBox.x + 8 + 3, grayBox.y + grayBox.height / 2, { steps: 3 });
  await page.mouse.up();
  const grayValue = Number(await gray.inputValue());
  expect(grayValue).toBeGreaterThan(0);
  expect(Math.abs(grayValue - (3 * 100) / (grayBox.width - 16))).toBeLessThanOrEqual(2);
});

test('overlay button leaves with compare mode', async ({ page }) => {
  await openCompare(page);
  await expect(page.locator('.compare-overlay-button')).toHaveCount(1);
  await page.locator('.compare-button').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toHaveCount(0);
  await expect(page.locator('.compare-overlay-button')).toHaveCount(0);
});

test('overlay view: Print opens the one shared print dialog for the composed page', async ({ page }) => {
  await openCompare(page);
  await page.getByRole('button', { name: 'Overlay the two pages (transparency)' }).click();
  const view = page.locator('.compare-overlay-view');
  await expect(view).toBeVisible();

  const print = view.getByRole('button', { name: 'Print the overlay view as one page' });
  await expect(print).toBeEnabled();
  await expect(print).toHaveAttribute('title', 'Print the overlay view as one page');
  await print.click();

  // The same dialog as the toolbar's, in its compare-view mode: one page, no page or scope choice.
  const dialog = page.locator('.odv-prd-backdrop');
  await expect(dialog).toHaveCount(1);
  await expect(view.locator('.odv-prd-backdrop')).toBeVisible();
  await expect(dialog.locator('.odv-prd-summary')).toHaveText('Prepare the overlay view of pages 1 and 2 as one page.');
  await expect(dialog.locator('input[name="activeScope"]')).toHaveCount(0);
  await expect(dialog.locator('#odv-prd-pages-header')).toHaveCount(0);

  // Cancel keeps the view.
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(view).toBeVisible();

  // Back in the compare view the toolbar opens the same dialog for the side-by-side print.
  await view.getByRole('button', { name: LEAVE }).click();
  await expect(view).toHaveCount(0);
  await page.locator('.toolbar > button.odv-btn--with-status-led').first().click();
  await expect(page.locator('.odv-prd-backdrop')).toHaveCount(1);
  await expect(page.locator('.odv-prd-backdrop input[name="activeScope"]')).toHaveCount(2);
  await expect(page.locator('.odv-prd-backdrop .odv-prd-summary')).not.toContainText('overlay view');
});
