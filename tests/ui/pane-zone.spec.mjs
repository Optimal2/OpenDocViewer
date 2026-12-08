// File: tests/ui/pane-zone.spec.mjs
/**
 * The pane's zone in a real browser (src/components/DocumentViewer/CompareZoomOverlay.jsx): the
 * ring at the top-left corner of a pane that unfolds into the page's quick adjustments.
 * - One page shown: the zone has a ring of its own. At rest only the ring shows; pointing at it
 *   unfolds zoom in, the factor, zoom out, rotate left, rotate right, move and image.
 * - Zoom and rotation write the page's transform, the same one the fine-tuning panel shows.
 * - The move control is dragged: the page follows the pointer and the zone stays open for as long
 *   as it is held. With focus it takes the arrow keys, and the viewer's own arrow keys stay out.
 * - Escape folds the zone and hands focus to the ring, and a press on the ring opens it again.
 * - Compare mode, with a different page in each pane: rotation and move act on the page of
 *   their own pane. (Both panes showing the same page show one edit:
 *   tests/ui/page-edits-compare-and-preview.spec.mjs.)
 * - With fine tuning turned off there is no zone with one page shown.
 *
 * The fine-tuning panel's fields are the witnesses of what the zone wrote.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';

const zone = (page, pane = 'primary') => page.locator(`.compare-zoom-zone.is-${pane}`);
const control = (page, name, pane = 'primary') => zone(page, pane).locator(`[data-odv-zone-control="${name}"]`);
const bar = (page, pane = 'primary') => page.locator(`.compare-transform-bar.is-${pane}`);
const field = (page, name, pane = 'primary') => bar(page, pane).getByRole('spinbutton', { name });

const ZOOM = 'Page zoom in percent';
const ROTATION = 'Rotation in degrees';
const DX = 'Horizontal offset in pixels';
const DY = 'Vertical offset in pixels';

/**
 * Presses the pane's move control and moves the pointer; leaves the button down.
 * @param {import('@playwright/test').Page} page
 * @param {('primary'|'compare')} pane
 * @param {number} dx
 * @param {number} dy
 */
async function pressAndMove(page, pane, dx, dy) {
  await zone(page, pane).hover();
  const box = await control(page, 'move', pane).boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
}

test('one page: the ring at the top-left unfolds the quick adjustments, and each of them changes the page', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  const frame = page.locator('.document-pane-frame.is-single-pane');
  await expect(frame.locator('img[data-page-number]')).toBeVisible();
  await page.locator('.toolbar .fine-tune-toggle').click();
  await expect(bar(page)).toBeVisible();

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
    'Increase pane zoom', expect.stringMatching(/^Pane zoom factor ×\d+\.\d$/), 'Decrease pane zoom',
    'Rotate left 90°', 'Rotate right 90°', expect.stringMatching(/^Move the page/), expect.stringMatching(/^Image:/),
  ]);
  for (let index = 0; index < controls.length; index += 1) {
    const item = controls[index];
    if (index > 0) expect(item.y, String(item.label)).toBeGreaterThan(controls[index - 1].y + controls[index - 1].height - 1);
    expect(Math.abs(item.centre - (headBox.x + headBox.width / 2)), String(item.label)).toBeLessThanOrEqual(1);
    if (index !== 1) {
      expect(item.width, String(item.label)).toBeGreaterThanOrEqual(24);
      expect(item.height, String(item.label)).toBeGreaterThanOrEqual(24);
    }
  }

  // Dragged from the move control the page follows, and the zone stays open far from its box.
  await pressAndMove(page, 'primary', 120, 60);
  await expect(field(page, DX)).toHaveValue('120.0');
  await expect(field(page, DY)).toHaveValue('60.0');
  await expect(zone(page)).toHaveClass(/is-expanded/);
  await expect(control(page, 'move')).toHaveClass(/is-moving/);
  await page.mouse.up();
  await expect(control(page, 'move')).not.toHaveClass(/is-moving/);
  await expect(zone(page)).not.toHaveClass(/is-expanded/);
  await expect(field(page, DX)).toHaveValue('120.0');
  await expect(head).toHaveClass(/is-adjusted/);
  // An adjusted page fills the whole shape, the capsule, and not the ring inside it. The
  // ground is read once the fold has run out: until then it is on its way back from the
  // unfolded pill's own ground, and differs from the resting one whatever the page's state.
  await expect.poll(() => zone(page).evaluate((node) => node.querySelector('.compare-zoom-frame').getAnimations().length)).toBe(0);
  const filled = await grounds();
  expect(filled.shape).not.toBe(plain.shape);
  expect(filled.ring).toBe('rgba(0, 0, 0, 0)');

  // The arrow keys on the move control, with the page number as the witness that the viewer's
  // own arrow keys stay out.
  const current = page.locator('#thumbnail-1');
  await expect(current).toHaveAttribute('aria-current', 'page');
  await head.hover();
  await expect(zone(page)).toHaveClass(/is-expanded/);
  await control(page, 'move').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(field(page, DX)).toHaveValue('119.0');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(field(page, DY)).toHaveValue('70.0');
  await expect(current).toHaveAttribute('aria-current', 'page');

  // Zoom and rotation.
  await zone(page).getByRole('button', { name: 'Increase pane zoom' }).click();
  await expect(field(page, ZOOM)).toHaveValue('110.0');
  await control(page, 'rotate-right').click();
  await expect(field(page, ROTATION)).toHaveValue('90.0');
  await control(page, 'rotate-left').click();
  await control(page, 'rotate-left').click();
  await expect(field(page, ROTATION)).toHaveValue('-90.0');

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

test('compare mode: rotation and move act on the page of their own pane', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await page.locator('.toolbar .compare-button').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane')).toBeVisible();
  await page.locator('.toolbar .fine-tune-toggle').click();
  await expect(bar(page, 'compare')).toBeVisible();
  // Compare mode opens with the same page in both panes; the right pane, which is the active
  // one, gets page 2.
  await page.locator('#thumbnail-2').click();
  await expect(page.locator('.document-pane-frame.is-compare-pane [data-page-number="2"]')).toBeVisible();

  // Each pane's zone opens from its marker ring; neither has a ring of its own.
  await expect(page.locator('.compare-zoom-zone')).toHaveCount(2);
  await expect(page.locator('.odv-pane-tools-head')).toHaveCount(0);

  await zone(page, 'compare').hover();
  await control(page, 'rotate-right', 'compare').click();
  await expect(field(page, ROTATION, 'compare')).toHaveValue('90.0');
  await expect(field(page, ROTATION, 'primary')).toHaveValue('0.0');

  await pressAndMove(page, 'compare', -80, 40);
  await page.mouse.up();
  await expect(field(page, DX, 'compare')).toHaveValue('-80.0');
  await expect(field(page, DY, 'compare')).toHaveValue('40.0');
  await expect(field(page, DX, 'primary')).toHaveValue('0.0');

  await zone(page, 'primary').hover();
  await control(page, 'rotate-left', 'primary').click();
  await expect(field(page, ROTATION, 'primary')).toHaveValue('-90.0');
  await expect(field(page, ROTATION, 'compare')).toHaveValue('90.0');
});

test('with fine tuning turned off there is no zone with one page shown', async ({ page }) => {
  await loadSession(page, { siteConfig: { fineTune: { enabled: false } } });
  await expect(page.locator('.document-pane-frame.is-single-pane img[data-page-number]')).toBeVisible();
  await expect(page.locator('.compare-zoom-zone')).toHaveCount(0);
  await expect(page.locator('.odv-pane-tools-head')).toHaveCount(0);
});
