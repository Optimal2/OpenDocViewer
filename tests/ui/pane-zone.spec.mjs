// File: tests/ui/pane-zone.spec.mjs
/**
 * The pane's zone in a real browser (src/components/DocumentViewer/CompareZoomOverlay.jsx): the
 * ring at the top-left corner of a pane that unfolds into the page's quick adjustments.
 * - One page shown: the zone has a ring of its own. At rest only the ring shows; pointing at it
 *   unfolds zoom in, the zoom in percent, zoom out, rotate left, rotate right, image, resolution
 *   and reset.
 * - The resolution control is there on a PDF page only, and works once per page.
 * - The reset is the last control: it takes back the page's zoom, rotation and image, and has
 *   nothing to do on an untouched page.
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
import { expectPaneRotation, expectPaneZoom } from './paneState.mjs';

const zone = (page, pane = 'primary') => page.locator(`.compare-zoom-zone.is-${pane}`);
const control = (page, name, pane = 'primary') => zone(page, pane).locator(`[data-odv-zone-control="${name}"]`);

const RESET = 'Reset the page: zoom, rotation and image';
const NOTHING_TO_RESET = 'Nothing to reset: the page has no adjustments';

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
  expect(controls.map((item) => item.label)).toEqual([
    'Increase pane zoom', 'Pane zoom 100%', 'Decrease pane zoom',
    'Rotate left 90°', 'Rotate right 90°', expect.stringMatching(/^Image:/),
    'Increase PDF page resolution', NOTHING_TO_RESET,
  ]);
  // The whole column is inside the frame that is drawn around it.
  const shape = await zone(page).locator('.compare-zoom-frame').boundingBox();
  const last = controls[controls.length - 1];
  expect(last.y + last.height).toBeLessThanOrEqual(shape.y + shape.height);
  // The zoom is a whole percent, with no multiplier left on screen.
  await expect(zone(page).locator('.factor')).toHaveText('100%');
  // The rotation buttons carry the plain rotation icons.
  await expect(control(page, 'rotate-left').locator('.material-icons')).toHaveText('rotate_left');
  await expect(control(page, 'rotate-right').locator('.material-icons')).toHaveText('rotate_right');
  // The percent fits the column: it is not wider than the buttons above and below it.
  expect(controls[1].width).toBeLessThanOrEqual(controls[0].width + 4);
  // No move control: the ordinary viewer shows no page offset.
  await expect(control(page, 'move')).toHaveCount(0);
  // And no other adjustment surface: no Fine tuning toggle in the toolbar, no panel above the page.
  await expect(page.locator('.fine-tune-toggle')).toHaveCount(0);
  await expect(page.locator('.compare-transform-bar')).toHaveCount(0);
  for (let index = 0; index < controls.length; index += 1) {
    const item = controls[index];
    if (index > 0) expect(item.y, String(item.label)).toBeGreaterThan(controls[index - 1].y + controls[index - 1].height - 1);
    expect(Math.abs(item.centre - (headBox.x + headBox.width / 2)), String(item.label)).toBeLessThanOrEqual(1);
    if (index !== 1) {
      expect(item.width, String(item.label)).toBeGreaterThanOrEqual(24);
      expect(item.height, String(item.label)).toBeGreaterThanOrEqual(24);
    }
  }

  // Zoom writes the page's own zoom, and the zone folds when the pointer has left it.
  await zone(page).getByRole('button', { name: 'Increase pane zoom' }).click();
  await expectPaneZoom(page, 110);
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

  // Zoom out again, and rotation.
  await head.hover();
  await expect(zone(page)).toHaveClass(/is-expanded/);
  await zone(page).getByRole('button', { name: 'Decrease pane zoom' }).click();
  await expectPaneZoom(page, 100);
  await control(page, 'rotate-right').click();
  await expectPaneRotation(page, 90);
  await control(page, 'rotate-left').click();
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
  await expect(zone(page).getByRole('button', { name: 'Increase pane zoom' })).toBeFocused();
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

  await zone(page, 'compare').getByRole('button', { name: 'Increase pane zoom' }).click();
  await zone(page, 'compare').getByRole('button', { name: 'Increase pane zoom' }).click();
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

test('the reset is the last control: it takes back zoom, rotation and image, and then has nothing to do', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  const frame = page.locator('.document-pane-frame.is-single-pane');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();
  const head = zone(page).locator('.odv-pane-tools-head');
  const reset = control(page, 'reset');

  // An untouched page: the reset says there is nothing to take back, and a press does nothing.
  await unfold(page);
  await expect(reset).toHaveAttribute('aria-label', NOTHING_TO_RESET);
  await expect(reset).toHaveAttribute('aria-disabled', 'true');
  // It stays a focusable button: `aria-disabled`, not `disabled`. (Playwright reads both as
  // disabled, so the press is forced.)
  expect(await reset.evaluate((node) => node.disabled)).toBe(false);
  await reset.click({ force: true });
  await expectPaneZoom(page, 100);
  // It is the last control of the column.
  expect(await zone(page).locator('.compare-zoom-overlay').evaluate((node) => {
    const buttons = node.querySelectorAll('button');
    return buttons[buttons.length - 1].getAttribute('data-odv-zone-control');
  })).toBe('reset');

  // Zoom, a quarter turn and a darker image.
  await zone(page).getByRole('button', { name: 'Increase pane zoom' }).click();
  await control(page, 'rotate-right').click();
  await zone(page).locator('[data-odv-image-button]').click();
  const panel = page.locator('.image-adjust-panel');
  await expect(panel).toBeVisible();
  const brightness = panel.locator('[data-odv-image-row="brightness"] input[type="range"]');
  await brightness.fill('140');
  await expect(brightness).toHaveValue('140');
  await expectPaneZoom(page, 110);
  await expectPaneRotation(page, 90);
  await expect(head).toHaveClass(/is-adjusted/);
  await expect(zone(page).locator('[data-odv-image-button]')).toHaveClass(/is-adjusted/);

  // One press takes all three back; the keyboard focus that pressed it stays on the control.
  await unfold(page);
  await expect(reset).toHaveAttribute('aria-label', RESET);
  await expect(reset).not.toHaveAttribute('aria-disabled', /.*/);
  await reset.focus();
  await page.keyboard.press('Enter');
  await expectPaneZoom(page, 100);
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
  await unfold(page);
  const factor = zone(page).locator('.factor');
  await zone(page).getByRole('button', { name: 'Öka panelens zoom' }).click();
  await zone(page).getByRole('button', { name: 'Öka panelens zoom' }).click();
  await expect(factor).toHaveText('120%');
  await expect(factor).toHaveAttribute('aria-label', /^Panelens zoom 120\s%$/);
  await zone(page).getByRole('button', { name: 'Minska panelens zoom' }).click();
  await zone(page).getByRole('button', { name: 'Minska panelens zoom' }).click();
  await zone(page).getByRole('button', { name: 'Minska panelens zoom' }).click();
  await expect(factor).toHaveText('90%');
  await expect(factor).toHaveAttribute('aria-label', /^Panelens zoom 90\s%$/);
});

test('with fine tuning turned off there is no zone with one page shown', async ({ page }) => {
  await loadSession(page, { siteConfig: { fineTune: { enabled: false } } });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await expect(page.locator('.compare-zoom-zone')).toHaveCount(0);
  await expect(page.locator('.odv-pane-tools-head')).toHaveCount(0);
});
