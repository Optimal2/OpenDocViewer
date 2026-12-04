// File: tests/ui/selection-toolbar-actions.spec.mjs
/**
 * The actions at the start of the print selection workspace's toolbar
 * (src/components/DocumentToolbar/DocumentToolbar.jsx): "Leave", "Save" and reset. They come
 * first, before a separator and the workspace's other controls, so the way out of the workspace
 * is where the button that opened it was. Save and
 * Leave hold an icon and a text. They are laid out as a centred row like the undo and redo
 * buttons beside them: left to the inline flow, the icon rode 2 px above the middle of the
 * button, the text sat below it, and nothing separated the two.
 * - The icon and the text of Save and of Leave are centred on the button's middle line.
 * - The text follows the icon after the 6 px the workspace's other icon buttons use.
 * - The icon of the icon-only reset button is centred both ways.
 * - Every button has a 1 px frame, enabled or not (their rules named a colour variable no theme
 *   defines: an enabled button had no frame and a disabled one 3 px), and Save keeps its width
 *   when it becomes enabled. Leave, which has no fill, has a frame that shows on the toolbar.
 * - The panel layout pair is one framed group: its two buttons have no corners of their own, so
 *   the group does not show in the seam between them.
 * - The toolbar button that opens the workspace is named "Page selection".
 *
 * Layout only: the icon's box is measured, not its glyph, so the test says nothing about the
 * icon font having loaded. Save and reset are disabled when the workspace opens, and are
 * measured as they are.
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';

/**
 * Where a button's icon and text sit, relative to the button (CSS px).
 * @param {import('@playwright/test').Locator} button
 */
function measure(button) {
  return button.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const icon = node.querySelector('.material-icons').getBoundingClientRect();
    const textNode = Array.from(node.childNodes).find((child) => child.nodeType === Node.TEXT_NODE && child.textContent.trim());
    let text = null;
    if (textNode) {
      const range = document.createRange();
      range.selectNodeContents(textNode);
      text = range.getBoundingClientRect();
    }
    const middle = box.top + box.height / 2;
    return {
      iconOffMiddle: icon.top + icon.height / 2 - middle,
      textOffMiddle: text ? text.top + text.height / 2 - middle : null,
      gap: text ? text.left - icon.right : null,
      iconOffCentre: icon.left + icon.width / 2 - (box.left + box.width / 2),
      spaceBefore: icon.left - box.left,
      spaceAfter: box.right - (text || icon).right,
    };
  });
}

test('the workspace toolbar\'s Save and Leave hold their icon and text on one centred line', async ({ page }) => {
  // An empty site config keeps a developer's own public/odv.site.config.js out of the test.
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.odv-signature-overview-button')).toBeVisible();
  await page.getByRole('button', { name: 'Page selection', exact: true }).click();
  const actions = page.locator('.print-selection-toolbar-exit-actions');
  await expect(actions).toBeVisible();

  // The group is the toolbar's first child, in the order Leave, Save, reset, and a separator
  // parts it from the controls after it.
  const order = await page.locator('.toolbar--selection-workspace').evaluate((toolbar) => {
    const first = toolbar.firstElementChild;
    const names = ['leave', 'save', 'reset-draft'];
    return {
      firstIsExitGroup: first.classList.contains('print-selection-toolbar-exit-actions'),
      buttons: Array.from(first.querySelectorAll('button')).map((button) => names.find((name) => button.classList.contains(`print-selection-${name}-action`))),
      next: first.nextElementSibling?.className || '',
      after: first.nextElementSibling?.nextElementSibling?.className || '',
    };
  });
  expect(order).toEqual({
    firstIsExitGroup: true,
    buttons: ['leave', 'save', 'reset-draft'],
    next: 'separator',
    after: 'print-selection-toolbar-controls',
  });

  for (const name of ['print-selection-save-action', 'print-selection-leave-action']) {
    const button = actions.locator(`.${name}`);
    await expect(button).toBeVisible();
    const placed = await measure(button);
    expect(Math.abs(placed.iconOffMiddle), `${name}: icon on the middle line`).toBeLessThanOrEqual(0.5);
    // A text's box is as tall as its font's line, which need not be a whole number of pixels:
    // within 1 px (it was 1.5 px off, and on the other side of the middle from the icon).
    expect(Math.abs(placed.textOffMiddle), `${name}: text on the middle line`).toBeLessThanOrEqual(1);
    expect(placed.gap, `${name}: air between icon and text`).toBeCloseTo(6, 0);
    // The row is centred in the button: the same room before the icon as after the text. (At
    // the buttons' natural width this follows from their padding; it guards a later min-width.)
    expect(Math.abs(placed.spaceBefore - placed.spaceAfter), `${name}: centred row`).toBeLessThanOrEqual(1);
  }

  const reset = await measure(actions.locator('.print-selection-reset-draft-action'));
  expect(Math.abs(reset.iconOffMiddle)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(reset.iconOffCentre)).toBeLessThanOrEqual(0.5);
});

/**
 * The frame of every button matched by a selector, and its width (CSS px).
 * @param {import('@playwright/test').Page} page
 * @param {string} selector
 */
function frames(page, selector) {
  return page.locator(selector).evaluateAll((buttons) => buttons.map((button) => {
    const style = getComputedStyle(button);
    const sides = ['Top', 'Right', 'Bottom', 'Left'];
    return {
      name: button.className,
      disabled: button.disabled,
      widths: sides.map((side) => style[`border${side}Width`]),
      styles: sides.map((side) => style[`border${side}Style`]),
      colour: style.borderTopColor,
      width: button.getBoundingClientRect().width,
    };
  }));
}

test('every button of the workspace toolbar has a 1 px frame, enabled or not, and Leave has one that shows', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.odv-signature-overview-button')).toBeVisible();
  const opener = page.getByRole('button', { name: 'Page selection', exact: true });
  // The short name is the button's name; the tooltip explains it.
  await expect(opener).toHaveAttribute('title', 'Page selection: manage the pages shown and printed');
  await opener.click();
  const toolbar = page.locator('.toolbar--selection-workspace');
  await expect(toolbar).toBeVisible();
  const BUTTONS = '.toolbar--selection-workspace .print-selection-primary, .toolbar--selection-workspace .print-selection-secondary';

  // At rest undo, redo, reset and Save are disabled, and Leave is enabled.
  const atRest = await frames(page, BUTTONS);
  expect(atRest).toHaveLength(5);
  expect(atRest.filter((button) => button.disabled)).toHaveLength(4);
  for (const button of atRest) {
    expect(button.widths, `${button.name}: frame width`).toEqual(['1px', '1px', '1px', '1px']);
    expect(button.styles, `${button.name}: frame style`).toEqual(['solid', 'solid', 'solid', 'solid']);
  }

  // Leave has no fill, so its frame is what shows it as a button: it must stand out from what is
  // behind it, the toolbar at rest and its own light fill (drawn over the toolbar) under the pointer.
  const leaveFrameContrast = () => toolbar.evaluate((node) => {
    // [red, green, blue, alpha] in 0..1 from `rgb()`, `rgba()` or `color(srgb ...)`.
    const parse = (colour) => {
      const parts = (colour.match(/[\d.]+/g) || []).map(Number);
      const unit = colour.startsWith('color(') ? parts.slice(0, 3) : parts.slice(0, 3).map((part) => part / 255);
      return [...unit, parts.length > 3 ? parts[3] : 1];
    };
    const over = (top, below) => below.slice(0, 3).map((channel, index) => top[index] * top[3] + channel * (1 - top[3]));
    const luminance = (colour) => {
      const [red, green, blue] = colour.map((part) => (part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const leaveStyle = getComputedStyle(node.querySelector('.print-selection-leave-action'));
    const surface = parse(getComputedStyle(node).backgroundColor);
    const behind = luminance(over(parse(leaveStyle.backgroundColor), surface));
    const frame = luminance(over(parse(leaveStyle.borderTopColor), surface));
    return (Math.max(frame, behind) + 0.05) / (Math.min(frame, behind) + 0.05);
  });
  expect(await leaveFrameContrast(), 'Leave: frame against the toolbar').toBeGreaterThanOrEqual(3);
  await toolbar.locator('.print-selection-leave-action').hover();
  // The fill fades in over 0.3 s.
  await expect.poll(async () => toolbar.locator('.print-selection-leave-action')
    .evaluate((node) => getComputedStyle(node).backgroundColor)).not.toMatch(/, 0\)$|\/ 0\)$|^transparent$/);
  await page.waitForTimeout(400);
  expect(await leaveFrameContrast(), 'Leave: frame against its hover fill').toBeGreaterThanOrEqual(3);
  await page.mouse.move(700, 500);

  // A change enables undo, reset and Save. Their frames stay 1 px, so Save keeps its width.
  await page.locator('.print-selection-panel-right .print-selection-tile').first().click();
  await page.getByRole('button', { name: /remove selected/i }).click();
  await expect(toolbar.locator('.print-selection-save-action')).toBeEnabled();
  const changed = await frames(page, BUTTONS);
  expect(changed.filter((button) => button.disabled)).toHaveLength(1);
  for (const button of changed) {
    expect(button.widths, `${button.name}: frame width, after a change`).toEqual(['1px', '1px', '1px', '1px']);
    expect(button.styles, `${button.name}: frame style, after a change`).toEqual(['solid', 'solid', 'solid', 'solid']);
  }
  const widthOf = (list, name) => list.find((button) => button.name.includes(name)).width;
  for (const name of ['print-selection-save-action', 'print-selection-reset-draft-action']) {
    expect(widthOf(changed, name), `${name}: same width enabled as disabled`).toBeCloseTo(widthOf(atRest, name), 1);
  }
});

test('the panel layout pair is one framed group with nothing showing between its two buttons', async ({ page }) => {
  await loadSession(page, { siteConfig: {} });
  await expect(page.locator('.odv-signature-overview-button')).toBeVisible();
  await page.getByRole('button', { name: 'Page selection', exact: true }).click();
  const group = page.locator('.toolbar--selection-workspace .print-selection-panel-mode-actions');
  await expect(group).toBeVisible();

  const pair = await group.evaluate((node) => {
    const style = getComputedStyle(node);
    const box = node.getBoundingClientRect();
    const buttons = Array.from(node.querySelectorAll(':scope > button'));
    return {
      frame: [style.borderTopWidth, style.borderTopStyle],
      background: style.backgroundColor,
      // The room inside the group's frame.
      inner: { left: box.left + 1, right: box.right - 1, top: box.top + 1, bottom: box.bottom - 1 },
      buttons: buttons.map((button) => {
        const buttonStyle = getComputedStyle(button);
        const rect = button.getBoundingClientRect();
        return {
          active: button.classList.contains('is-active'),
          radius: buttonStyle.borderRadius,
          shadow: buttonStyle.boxShadow,
          background: buttonStyle.backgroundColor,
          left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
        };
      }),
    };
  });
  expect(pair.frame).toEqual(['1px', 'solid']);
  expect(pair.buttons).toHaveLength(2);
  for (const button of pair.buttons) {
    // The group rounds the pair. A button with corners of its own shows the group in the seam.
    expect(button.radius).toBe('0px');
    expect(button.shadow).toBe('none');
    expect(button.top).toBeCloseTo(pair.inner.top, 1);
    expect(button.bottom).toBeCloseTo(pair.inner.bottom, 1);
  }
  // The two halves fill the group edge to edge and meet without a gap.
  expect(pair.buttons[0].left).toBeCloseTo(pair.inner.left, 1);
  expect(pair.buttons[0].right).toBeCloseTo(pair.buttons[1].left, 1);
  expect(pair.buttons[1].right).toBeCloseTo(pair.inner.right, 1);
  // What the group has behind them is the surface of a half that is not active, nothing darker.
  expect(pair.background).toBe(pair.buttons.find((button) => !button.active).background);

  // A toolbar button lifts 1 px under the pointer. Inside the clipped group that would cut its
  // top and bare the group below it.
  const second = group.locator('button').nth(1);
  await second.hover();
  await expect(second).toHaveCSS('transform', 'none');
});
