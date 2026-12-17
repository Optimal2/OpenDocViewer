// File: tests/ui/pane-zone.spec.mjs
/**
 * The pane's zone in a real browser (src/components/DocumentViewer/CompareZoomOverlay.jsx): the
 * ring at the top-left corner of a pane that unfolds into the page's quick adjustments.
 * - One page shown: the zone has a ring of its own. At rest only the ring shows; pointing at it
 *   unfolds rotate left, rotate right, image, resolution and reset. It has no zoom: one page
 *   shown has the toolbar's zoom alone.
 * - Compare mode: each pane's zone also has zoom in, the zoom in percent and zoom out, above the
 *   rotation. A page zoomed there is laid out at the shared zoom when it is shown alone, and has
 *   its zoom again when it is compared.
 * - The resolution control is there on a PDF page only, and works once per page.
 * - The reset is the last control: it takes back the page's rotation and image (and its zoom
 *   in compare mode), and has nothing to do on an untouched page. With one page shown a zoom
 *   from compare mode is not something to take back: it does not fill the ring or light the
 *   reset, and the reset leaves it alone.
 * - Zoom and rotation write the page's own zoom and its rotation. The zoom is shown as a whole
 *   percent, in Swedish too, and the rotation buttons carry the plain rotation icons.
 * - There is no move control: the ordinary viewer shows no page offset, and a zoomed page is
 *   panned by scrolling its pane (tests/ui/compare-transform.spec.mjs).
 * - Escape folds the zone and hands focus to the ring, and a press on the ring opens it again.
 * - Compare mode, with a different page in each pane: rotation, zoom and the reset act on the
 *   page of their own pane. (Both panes showing the same page show one edit:
 *   tests/ui/page-edits-compare-and-preview.spec.mjs.)
 * - With fine tuning turned off there is no zone with one page shown.
 *
 * The zone's own percent and the pane frame's `data-odv-page-rotation` are the witnesses of what
 * the zone wrote (tests/ui/paneState.mjs): the ordinary viewer has no fine-tuning panel.
 */
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';
import { expectPaneRotation, expectPaneZoom, stepPaneZoom } from './paneState.mjs';

const zone = (page, pane = 'primary') => page.locator(`.compare-zoom-zone.is-${pane}`);
const control = (page, name, pane = 'primary') => zone(page, pane).locator(`[data-odv-zone-control="${name}"]`);

// One name in both states: the dimmed button is what says that there is nothing to reset.
const RESET = 'Reset';

/** Unfold a pane's zone and wait until its column has settled. */
async function unfold(page, pane = 'primary') {
  await zone(page, pane).locator('.odv-pane-selector').hover();
  await expect(zone(page, pane)).toHaveClass(/is-expanded/);
  await expect.poll(() => zone(page, pane).locator('.compare-zoom-overlay').evaluate((node) => {
    const style = getComputedStyle(node);
    return `${style.opacity} ${style.transform}`;
  })).toBe('1 none');
}

test('one page: the ring at the top-left unfolds the quick adjustments, and each of them changes the page', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  const frame = page.locator('.document-pane-frame.is-single-pane');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();

  // One zone, with a ring of its own in the pane's top-left corner; its controls are hidden.
  await expect(page.locator('.compare-zoom-zone')).toHaveCount(1);
  const head = zone(page).locator('.odv-pane-tools-head');
  await expect(head).toBeVisible();
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  await expect(head).not.toHaveAttribute('aria-pressed', /.*/);
  await expect(zone(page).locator('.compare-zoom-overlay')).toBeHidden();
  // The ground of the zone's whole shape and of the ring at its top.
  const grounds = () => zone(page).evaluate((node) => ({
    shape: getComputedStyle(node.querySelector('.compare-zoom-frame')).backgroundColor,
    ring: getComputedStyle(node.querySelector('.odv-pane-selector')).backgroundColor,
  }));
  const plain = await grounds();
  expect(plain.ring).toBe('rgba(0, 0, 0, 0)');
  const frameBox = await frame.boundingBox();
  const headBox = await head.boundingBox();
  expect(headBox.x - frameBox.x).toBeLessThan(40);
  expect(headBox.y - frameBox.y).toBeLessThan(40);
  expect(headBox.width).toBeGreaterThanOrEqual(24);

  // Pointed at, it unfolds a column under the ring.
  await head.hover();
  await expect(zone(page)).toHaveClass(/is-expanded/);
  await expect(head).toHaveAttribute('aria-expanded', 'true');
  // The column unfolds with a short animation: it is measured once it has settled.
  await expect.poll(() => page.locator('.compare-zoom-zone .compare-zoom-overlay').evaluate((node) => {
    const style = getComputedStyle(node);
    return `${style.opacity} ${style.transform}`;
  })).toBe('1 none');
  const controls = await zone(page).locator('.compare-zoom-overlay').evaluate((node) => Array.from(node.querySelectorAll('button, .factor')).map((item) => {
    const box = item.getBoundingClientRect();
    return { label: item.getAttribute('aria-label'), y: box.y, width: box.width, height: box.height, centre: box.x + box.width / 2 };
  }));
  // No zoom: one page shown has the toolbar's zoom alone. The rotation is the first control.
  expect(controls.map((item) => item.label)).toEqual([
    'Rotate left 90°', 'Rotate right 90°', 'Color settings',
    'Increase PDF page resolution', RESET,
  ]);
  await expect(zone(page).locator('.factor')).toHaveCount(0);
  await expect(zone(page).getByRole('button', { name: 'Zoom in' })).toHaveCount(0);
  await expect(zone(page).getByRole('button', { name: 'Zoom out' })).toHaveCount(0);
  await expect(head).toHaveAttribute('aria-label', 'Adjust the page: rotation and color');
  // The whole column is inside the frame that is drawn around it, and the frame ends with it.
  const shape = await zone(page).locator('.compare-zoom-frame').boundingBox();
  const last = controls[controls.length - 1];
  expect(last.y + last.height).toBeLessThanOrEqual(shape.y + shape.height);
  expect(shape.y + shape.height - (last.y + last.height)).toBeLessThan(12);
  // The rotation buttons carry the plain rotation icons.
  await expect(control(page, 'rotate-left').locator('.material-icons')).toHaveText('rotate_left');
  await expect(control(page, 'rotate-right').locator('.material-icons')).toHaveText('rotate_right');
  // No move control: the ordinary viewer shows no page offset.
  await expect(control(page, 'move')).toHaveCount(0);
  // And no other adjustment surface: no Fine tuning toggle in the toolbar.
  await expect(page.locator('.fine-tune-toggle')).toHaveCount(0);
  for (let index = 0; index < controls.length; index += 1) {
    const item = controls[index];
    if (index > 0) expect(item.y, String(item.label)).toBeGreaterThan(controls[index - 1].y + controls[index - 1].height - 1);
    expect(Math.abs(item.centre - (headBox.x + headBox.width / 2)), String(item.label)).toBeLessThanOrEqual(1);
    expect(item.width, String(item.label)).toBeGreaterThanOrEqual(24);
    expect(item.height, String(item.label)).toBeGreaterThanOrEqual(24);
  }

  // A turn writes the page's rotation, and the zone folds when the pointer has left it.
  await control(page, 'rotate-right').click();
  await expectPaneRotation(page, 90);
  await page.mouse.move(frameBox.x + frameBox.width / 2, frameBox.y + frameBox.height / 2);
  await expect(zone(page)).not.toHaveClass(/is-expanded/);
  await expect(head).toHaveClass(/is-adjusted/);
  // An adjusted page fills the whole shape, the capsule, and not the ring inside it. The
  // ground is read once the fold has run out: until then it is on its way back from the
  // unfolded pill's own ground, and differs from the resting one whatever the page's state.
  await expect.poll(() => zone(page).evaluate((node) => node.querySelector('.compare-zoom-frame').getAnimations().length)).toBe(0);
  const filled = await grounds();
  expect(filled.shape).not.toBe(plain.shape);
  expect(filled.ring).toBe('rgba(0, 0, 0, 0)');

  // Turned back, and on to the other side.
  await head.hover();
  await expect(zone(page)).toHaveClass(/is-expanded/);
  await control(page, 'rotate-left').click();
  await expectPaneRotation(page, 0);
  await control(page, 'rotate-left').click();
  await expectPaneRotation(page, 270);

  // Escape folds the zone and hands focus to the ring; a press on the ring opens it again.
  await control(page, 'rotate-left').focus();
  await page.keyboard.press('Escape');
  await expect(zone(page)).not.toHaveClass(/is-expanded/);
  await expect(head).toBeFocused();
  await page.mouse.move(frameBox.x + frameBox.width / 2, frameBox.y + frameBox.height / 2);
  await page.keyboard.press('Enter');
  await expect(zone(page)).toHaveClass(/is-expanded/);
  await page.keyboard.press('Tab');
  await expect(control(page, 'rotate-left')).toBeFocused();
});

test('the pane zoom is compare mode\'s: a page zoomed there is shown at the shared zoom alone, and has its zoom again when compared', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  const single = page.locator('.document-pane-frame.is-single-pane');
  await expect(single.locator('img[data-page-number]')).toBeVisible();
  await expect(page.locator('.toolbar .page-navigation-group')).toHaveAttribute('aria-busy', 'false');
  /** The laid-out width of the page stage of a pane frame: the size the pane scrolls over. */
  const stageWidth = (frame) => frame.locator('.document-render-container')
    .evaluate((node) => parseFloat(getComputedStyle(node).width));
  await expect.poll(() => stageWidth(single)).toBeGreaterThan(100);
  const aloneBefore = await stageWidth(single);

  // Compare mode opens with page 1 in both panes. Each zone has its zoom, above the rotation.
  await page.locator('.toolbar .compare-button').click();
  const left = page.locator('.document-pane-frame.is-primary-pane');
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  for (const pane of ['primary', 'compare']) {
    await unfold(page, pane);
    expect(await zone(page, pane).locator('.compare-zoom-overlay').evaluate((node) => Array.from(node.querySelectorAll('button, .factor'))
      .slice(0, 4).map((item) => item.getAttribute('aria-label')))).toEqual(['Zoom in', 'Pane zoom 100%', 'Zoom out', 'Rotate left 90°']);
  }
  await expect.poll(() => stageWidth(left)).toBeGreaterThan(100);
  const comparedBefore = await stageWidth(left);
  await stepPaneZoom(page, 'primary', 100, 130);
  await expect.poll(async () => Math.abs(await stageWidth(left) - comparedBefore * 1.3)).toBeLessThan(0.5);

  // Shown alone, the page is laid out as it was before it was zoomed, and its zone has no zoom.
  await page.locator('.toolbar .compare-button').click();
  await expect(single).toBeVisible();
  await expect.poll(async () => Math.abs(await stageWidth(single) - aloneBefore)).toBeLessThan(0.5);
  await expect(zone(page).locator('.factor')).toHaveCount(0);
  await expect(zone(page).getByRole('button', { name: 'Zoom in' })).toHaveCount(0);
  // The zoom is not on screen here, so it is nothing to take back: the ring is not filled, the
  // reset has nothing to do, and the page's thumbnail is not marked as adjusted.
  await expect(zone(page).locator('.odv-pane-tools-head')).not.toHaveClass(/is-adjusted/);
  await unfold(page);
  await expect(control(page, 'reset')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('#thumbnail-1 .thumbnail-selection-badge.edited')).toHaveCount(0);
  // A turn made here is taken back by the reset, which leaves the zoom of compare mode alone.
  await control(page, 'rotate-right').click();
  await expectPaneRotation(page, 90);
  await expect(control(page, 'reset')).not.toHaveAttribute('aria-disabled', /.*/);
  await control(page, 'reset').click();
  await expectPaneRotation(page, 0);
  await expect(control(page, 'reset')).toHaveAttribute('aria-disabled', 'true');

  // Compared again, the page has the zoom it was given.
  await page.locator('.toolbar .compare-button').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  await expectPaneZoom(page, 130, 'primary');
  await expect.poll(async () => Math.abs(await stageWidth(left) - comparedBefore * 1.3)).toBeLessThan(0.5);
  // The zoom coming back with compare mode is not a zoom step: the pane is not scrolled to keep
  // a middle that belonged to another pane size, it opens at the page's top-left corner.
  expect(await left.locator('.document-render-viewport').evaluate((node) => [node.scrollLeft, node.scrollTop])).toEqual([0, 0]);
  // In compare mode the zoom is on screen, and the pane's reset takes it back.
  await unfold(page, 'primary');
  await expect(control(page, 'reset', 'primary')).not.toHaveAttribute('aria-disabled', /.*/);
  await control(page, 'reset', 'primary').click();
  await expectPaneZoom(page, 100, 'primary');
  await expect(control(page, 'reset', 'primary')).toHaveAttribute('aria-disabled', 'true');
});

test('compare mode: rotation and zoom act on the page of their own pane', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await page.locator('.toolbar .compare-button').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  // Compare mode opens with the same page in both panes; the right pane, which is the active
  // one, gets page 2.
  await page.locator('#thumbnail-2').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane [data-page-number="2"]')).toBeVisible();

  // Each pane's zone opens from its marker ring; neither has a ring of its own.
  await expect(page.locator('.compare-zoom-zone')).toHaveCount(2);
  await expect(page.locator('.odv-pane-tools-head')).toHaveCount(0);

  await zone(page, 'compare').hover();
  await control(page, 'rotate-right', 'compare').click();
  await expectPaneRotation(page, 90, 'compare');
  await expectPaneRotation(page, 0, 'primary');

  await zone(page, 'compare').getByRole('button', { name: 'Zoom in' }).click();
  await zone(page, 'compare').getByRole('button', { name: 'Zoom in' }).click();
  await expectPaneZoom(page, 120, 'compare');
  await expectPaneZoom(page, 100, 'primary');
  await expect(control(page, 'move', 'compare')).toHaveCount(0);

  await zone(page, 'primary').hover();
  await control(page, 'rotate-left', 'primary').click();
  await expectPaneRotation(page, 270, 'primary');
  await expectPaneRotation(page, 90, 'compare');

  // The reset of a pane takes back that pane's page, and leaves the other page as it is.
  await control(page, 'reset', 'primary').click();
  await expectPaneRotation(page, 0, 'primary');
  await expectPaneRotation(page, 90, 'compare');
  await expectPaneZoom(page, 120, 'compare');
  await expect(control(page, 'reset', 'primary')).toHaveAttribute('aria-disabled', 'true');
  await unfold(page, 'compare');
  await expect(control(page, 'reset', 'compare')).not.toHaveAttribute('aria-disabled', /.*/);
  await control(page, 'reset', 'compare').click();
  await expectPaneRotation(page, 0, 'compare');
  await expectPaneZoom(page, 100, 'compare');
});

test('the reset is the last control: it takes back rotation and image, and then has nothing to do', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  const frame = page.locator('.document-pane-frame.is-single-pane');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();
  const head = zone(page).locator('.odv-pane-tools-head');
  const reset = control(page, 'reset');

  // An untouched page: the reset is dimmed, which says that there is nothing to take back, and
  // a press does nothing.
  await unfold(page);
  await expect(reset).toHaveAttribute('aria-label', RESET);
  await expect(reset).toHaveAttribute('aria-disabled', 'true');
  // It stays a focusable button: `aria-disabled`, not `disabled`. (Playwright reads both as
  // disabled, so the press is forced.)
  expect(await reset.evaluate((node) => node.disabled)).toBe(false);
  await reset.click({ force: true });
  await expectPaneRotation(page, 0);
  // It is the last control of the column.
  expect(await zone(page).locator('.compare-zoom-overlay').evaluate((node) => {
    const buttons = node.querySelectorAll('button');
    return buttons[buttons.length - 1].getAttribute('data-odv-zone-control');
  })).toBe('reset');

  // A quarter turn and a brighter image. (The zoom that the reset also takes back is compare
  // mode's: the test above this one.)
  await control(page, 'rotate-right').click();
  await zone(page).locator('[data-odv-image-button]').click();
  const panel = page.locator('.image-adjust-panel');
  await expect(panel).toBeVisible();
  const brightness = panel.locator('[data-odv-image-row="brightness"] input[type="range"]');
  await brightness.fill('140');
  await expect(brightness).toHaveValue('140');
  await expectPaneRotation(page, 90);
  await expect(head).toHaveClass(/is-adjusted/);
  await expect(zone(page).locator('[data-odv-image-button]')).toHaveClass(/is-adjusted/);

  // One press takes both back; the keyboard focus that pressed it stays on the control.
  await unfold(page);
  await expect(reset).toHaveAttribute('aria-label', RESET);
  await expect(reset).not.toHaveAttribute('aria-disabled', /.*/);
  await reset.focus();
  await page.keyboard.press('Enter');
  await expectPaneRotation(page, 0);
  await expect(brightness).toHaveValue('100');
  await expect(head).not.toHaveClass(/is-adjusted/);
  await expect(zone(page).locator('[data-odv-image-button]')).not.toHaveClass(/is-adjusted/);
  await expect(reset).toHaveAttribute('aria-disabled', 'true');
  await expect(reset).toBeFocused();
  await expect(zone(page)).toHaveClass(/is-expanded/);
});

test('the resolution control is there on a PDF page only, and works once per page', async ({ page }) => {
  // Page 1 is a PDF page, page 2 a PNG image.
  await loadSession(page, {
    siteConfig: {},
    session: {
      session: { id: 'ui-pane-zone-resolution' },
      documents: [
        { documentId: 'doc-pdf', files: ['/ui-fixtures/unsigned.pdf'] },
        { documentId: 'doc-png', files: ['/ui-fixtures/zone-image.png'] },
      ],
    },
    extraFixtures: new Map([['zone-image.png', { body: readFileSync('public/sample.png'), contentType: 'image/png' }]]),
  });
  const frame = page.locator('.document-pane-frame.is-single-pane');
  await expect(frame.locator('img[data-page-number="1"]')).toBeVisible();
  const resolution = control(page, 'resolution');

  // The PDF page: the control stands between the image button and the reset.
  await unfold(page);
  await expect(resolution).toBeVisible();
  await expect(resolution).toHaveAttribute('aria-label', 'Increase PDF page resolution');
  await expect(resolution).not.toHaveAttribute('aria-disabled', /.*/);
  expect(await zone(page).locator('.compare-zoom-overlay').evaluate((node) => Array.from(node.querySelectorAll('button'))
    .slice(-3).map((button) => button.getAttribute('data-odv-zone-control') || (button.hasAttribute('data-odv-image-button') ? 'image' : ''))))
    .toEqual(['image', 'resolution', 'reset']);
  const before = await frame.locator('img[data-page-number="1"]').evaluate((node) => node.naturalWidth);

  // A press renders the page once more; after it the control has nothing more to do.
  await resolution.click();
  await expect(resolution).toHaveAttribute('data-odv-resolution-boost', /^(done|maxed)$/);
  await expect(resolution).toHaveAttribute('aria-disabled', 'true');
  const state = await resolution.getAttribute('data-odv-resolution-boost');
  if (state === 'done') {
    await expect(resolution).toHaveClass(/is-on/);
    await expect.poll(() => frame.locator('img[data-page-number="1"]').evaluate((node) => node.naturalWidth)).toBeGreaterThan(before);
  }
  // The reset does not take a raised resolution back: the page has no adjustment.
  await expect(control(page, 'reset')).toHaveAttribute('aria-disabled', 'true');

  // The PNG page: no resolution control, and the reset is still the last control.
  await page.locator('#thumbnail-2').click();
  await expect(frame.locator('img[data-page-number="2"]')).toBeVisible();
  await unfold(page);
  await expect(resolution).toHaveCount(0);
  await expect(control(page, 'reset')).toBeVisible();
  await expect(zone(page).locator('[data-odv-image-button]')).toBeVisible();

  // Back on the PDF page the control is there again, and remembers that it was used.
  await page.locator('#thumbnail-1').click();
  await expect(frame.locator('[data-page-number="1"]')).toBeVisible();
  await unfold(page);
  await expect(resolution).toHaveAttribute('data-odv-resolution-boost', state);

  // Compare mode, the PDF page left and the PNG page right: each pane's zone follows the page
  // that pane shows, so only the left one has the control.
  await page.locator('#thumbnail-2').click({ button: 'right' });
  await page.locator('.odv-context-menu-item', { hasText: /show to right/i }).click();
  await expect(page.locator('.document-pane-frame.is-compare-pane [data-page-number="2"]')).toBeVisible();
  await expect(control(page, 'resolution', 'primary')).toHaveCount(1);
  await expect(control(page, 'resolution', 'primary')).toHaveAttribute('data-odv-resolution-boost', state);
  await expect(control(page, 'resolution', 'compare')).toHaveCount(0);
  await expect(control(page, 'reset', 'compare')).toHaveCount(1);
  // The other way round: the PNG page left, the PDF page right. Compare mode is left first,
  // since a thumbnail click in compare mode goes to the active pane.
  await page.locator('.compare-button').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toHaveCount(0);
  await page.locator('#thumbnail-2').click();
  await expect(frame.locator('img[data-page-number="2"]')).toBeVisible();
  await page.locator('#thumbnail-1').click({ button: 'right' });
  await page.locator('.odv-context-menu-item', { hasText: /show to right/i }).click();
  await expect(page.locator('.document-pane-frame.is-primary-pane [data-page-number="2"]')).toBeVisible();
  await expect(page.locator('.document-pane-frame.is-compare-pane [data-page-number="1"]')).toBeVisible();
  await expect(control(page, 'resolution', 'primary')).toHaveCount(0);
  await expect(control(page, 'resolution', 'compare')).toHaveCount(1);
  await expect(control(page, 'resolution', 'compare')).toHaveAttribute('data-odv-resolution-boost', state);
});

test('Swedish: the zone reads its zoom out as percent with a space before the sign', async ({ page }) => {
  await loadSession(page, { query: 'lng=sv', siteConfig: {} });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  // One page shown: the ring says what the zone holds, and that is not a zoom.
  await expect(zone(page).locator('.odv-pane-tools-head')).toHaveAttribute('aria-label', 'Justera sidan: rotation och färg');
  // The zoom is compare mode's.
  await page.locator('.toolbar .compare-button').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  await unfold(page);
  const factor = zone(page).locator('.factor');
  await zone(page).getByRole('button', { name: 'Zooma in' }).click();
  await zone(page).getByRole('button', { name: 'Zooma in' }).click();
  await expect(factor).toHaveText('120%');
  await expect(factor).toHaveAttribute('aria-label', /^Panelens zoom 120\s%$/);
  await zone(page).getByRole('button', { name: 'Zooma ut' }).click();
  await zone(page).getByRole('button', { name: 'Zooma ut' }).click();
  await zone(page).getByRole('button', { name: 'Zooma ut' }).click();
  await expect(factor).toHaveText('90%');
  await expect(factor).toHaveAttribute('aria-label', /^Panelens zoom 90\s%$/);
});

test('with fine tuning turned off there is no zone with one page shown', async ({ page }) => {
  await loadSession(page, { siteConfig: { fineTune: { enabled: false } } });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await expect(page.locator('.compare-zoom-zone')).toHaveCount(0);
  await expect(page.locator('.odv-pane-tools-head')).toHaveCount(0);
});
