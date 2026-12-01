// File: tests/ui/settings-dialog.spec.mjs
/**
 * The viewer's settings dialog (src/components/DocumentToolbar/SettingsOverlayDialog.jsx), opened
 * from the gear button at the end of the toolbar. It holds what used to be spread over the theme
 * button, the language button and the small arrows on the print and custom-size buttons:
 * - the toolbar has the gear and help in its end group, and no split button;
 * - the dialog is modal, outside the toolbar, with three categories as a tab list, and gives the
 *   focus back to the gear;
 * - every setting applies at once and survives a reload: theme and language (General), the default
 *   print scope (Printing: what the print dialog suggests), the default zoom (Viewing: the mode of
 *   the next session);
 * - the custom-size fields are low and narrow (the whole box is 64 x 30 px).
 */
import { test, expect } from '@playwright/test';
import { loadSession } from './fixtureSession.mjs';
import { closeSettings, openSettings } from './settingsDialog.mjs';

/** @param {import('@playwright/test').Page} page */
async function openViewer(page) {
  await loadSession(page);
  await expect(page.locator('.odv-signature-overview-button')).toBeVisible();
}

test('the gear opens a modal settings dialog; the toolbar has no theme button, language button or split arrow', async ({ page }) => {
  await openViewer(page);

  const gear = page.locator('.toolbar button.settings-button');
  await expect(gear).toHaveAttribute('aria-label', 'Settings');
  await expect(gear).toHaveAttribute('aria-haspopup', 'dialog');
  // The end group is the gear and help; what the dialog replaces is gone from the toolbar.
  await expect(page.locator('.toolbar-end-actions > .toolbar-menu-shell > button')).toHaveCount(2);
  await expect(page.locator('.toolbar-end-actions > .toolbar-menu-shell > button').last()).toHaveClass(/help-button/);
  await expect(page.getByRole('button', { name: 'Choose theme' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Choose language' })).toHaveCount(0);
  await expect(page.locator('.toolbar-split-button, .toolbar-split-arrow')).toHaveCount(0);

  const dialog = await openSettings(page);
  const modal = page.locator('[role="dialog"][aria-modal="true"]');
  await expect(modal).toHaveCount(1);
  await expect(modal).toHaveAccessibleName('Settings');
  // Outside the toolbar, whose button rules would restyle its controls.
  await expect(page.locator('.toolbar .odv-settings-dialog')).toHaveCount(0);
  await expect(dialog).toBeFocused();

  // Three categories as a vertical tab list; General first. The arrow keys, Home and End move
  // between them and the panel follows.
  const tabs = dialog.getByRole('tab');
  await expect(tabs.locator('span:not(.material-icons)')).toHaveText(['General', 'Printing', 'Viewing']);
  const panel = dialog.getByRole('tabpanel');
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
  await expect(panel).toHaveAttribute('data-settings-section', 'general');
  // Only the selected tab has a panel, and names it; the panel names its tab.
  const references = () => dialog.evaluate((node) => ({
    controls: Array.from(node.querySelectorAll('[role="tab"]'), (tab) => tab.getAttribute('aria-controls')),
    panels: Array.from(node.querySelectorAll('[role="tabpanel"]'), (item) => item.id),
    labelledBy: node.querySelector('[role="tabpanel"]').getAttribute('aria-labelledby'),
    tabIds: Array.from(node.querySelectorAll('[role="tab"]'), (tab) => tab.id),
  }));
  let refs = await references();
  expect(refs.controls).toEqual([refs.panels[0], null, null]);
  expect(refs.labelledBy).toBe(refs.tabIds[0]);
  await tabs.nth(0).focus();
  await page.keyboard.press('ArrowDown');
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(panel).toHaveAttribute('data-settings-section', 'print');
  refs = await references();
  expect(refs.controls).toEqual([null, refs.panels[0], null]);
  expect(refs.labelledBy).toBe(refs.tabIds[1]);
  await page.keyboard.press('End');
  await expect(tabs.nth(2)).toBeFocused();
  await expect(panel).toHaveAttribute('data-settings-section', 'view');
  await page.keyboard.press('ArrowDown');
  await expect(tabs.nth(0)).toBeFocused();
  await expect(panel).toHaveAttribute('data-settings-section', 'general');

  // Tab stays inside the dialog: from its last control it goes to its first.
  await dialog.locator('.odv-help-close-button').focus();
  await page.keyboard.press('Tab');
  await expect(dialog.locator('.odv-help-close-icon')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.locator('.odv-help-close-button')).toBeFocused();

  // The viewer's shortcuts are off behind the dialog: Page Down does not turn the page.
  // (The field reads "1 / 4"; the total can still grow while the session loads, the page must not.)
  const pageField = page.locator('.toolbar input.page-number-input').first();
  const currentPage = async () => Number.parseInt(await pageField.inputValue(), 10);
  expect(await currentPage()).toBe(1);
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(250);
  expect(await currentPage()).toBe(1);

  // Escape closes it and the focus is back on the gear; so does a click outside the dialog.
  await closeSettings(page);
  await expect(gear).toBeFocused();
  await openSettings(page);
  await page.locator('.odv-settings-backdrop').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('.odv-settings-dialog')).toHaveCount(0);
  await expect(gear).toBeFocused();
});

test('General: theme and language apply at once and survive a reload', async ({ page }) => {
  await openViewer(page);

  const dialog = await openSettings(page, 'general');
  await dialog.getByRole('radio', { name: 'Dark', exact: true }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // The dialog itself is in the new theme: a dark surface under its title.
  const surface = await dialog.evaluate((node) => getComputedStyle(node).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number));
  expect(Math.max(...surface)).toBeLessThan(110);

  await dialog.locator('select').first().selectOption('sv');
  await expect(dialog.locator('.odv-help-title')).toHaveText('Inställningar');
  await expect(dialog.getByRole('tab').locator('span:not(.material-icons)')).toHaveText(['Allmänt', 'Utskrift', 'Visning']);
  await closeSettings(page);
  await expect(page.locator('.toolbar button.settings-button')).toHaveAttribute('aria-label', 'Inställningar');

  await page.reload();
  await expect(page.locator('.odv-signature-overview-button')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.toolbar button.settings-button')).toHaveAttribute('aria-label', 'Inställningar');
  const reopened = await openSettings(page, 'general');
  await expect(reopened.locator('select').first()).toHaveValue('sv');
  await expect(reopened.locator('input[type="radio"]:checked')).toHaveValue('dark');
});

test('Printing: the default scope is what the print dialog suggests, and "Installation default" gives it back', async ({ page }) => {
  await openViewer(page);
  const printButton = page.locator('.toolbar > button.odv-btn--with-status-led').first();
  await expect(printButton).toBeEnabled({ timeout: 60000 });
  // A plain button now, named by its label and not by its status lamp.
  await expect(printButton).toHaveAccessibleName('Print');
  const printMethod = page.locator('.odv-prd-backdrop select.odv-prd-methodSelect');

  // Without an own value the installation's default applies (the packaged one: the active page).
  let dialog = await openSettings(page, 'print');
  const scope = dialog.locator('select');
  await expect(scope).toHaveValue('');
  await expect(scope.locator('option').first()).toHaveText('Installation default (Active page)');
  await scope.selectOption('all');
  await closeSettings(page);

  await printButton.click();
  await expect(printMethod).toHaveValue('all');
  await page.keyboard.press('Escape');
  await expect(page.locator('.odv-prd-backdrop')).toHaveCount(0);

  // The choice is kept across a reload, and giving it up returns to the installation's.
  await page.reload();
  await expect(page.locator('.odv-signature-overview-button')).toBeVisible();
  dialog = await openSettings(page, 'print');
  await expect(dialog.locator('select')).toHaveValue('all');
  await dialog.locator('select').selectOption('');
  await closeSettings(page);
  await expect(printButton).toBeEnabled({ timeout: 60000 });
  await printButton.click();
  await expect(printMethod).toHaveValue('active');
});

test('Viewing: the default zoom is the mode of the next session; the custom-size fields are low and narrow', async ({ page }) => {
  await openViewer(page);
  const fitWidth = page.locator('.toolbar').getByRole('button', { name: 'Fit to width', exact: true });
  const fitPage = page.locator('.toolbar').getByRole('button', { name: 'Fit to screen', exact: true });
  // The packaged default: fit to width.
  await expect(fitWidth).toHaveClass(/is-active/);

  let dialog = await openSettings(page, 'view');
  const zoom = dialog.locator('select');
  await expect(zoom).toHaveValue('');
  await expect(zoom.locator('option').first()).toHaveText('Installation default (Fit to width)');
  await zoom.selectOption('FIT_PAGE');

  // The custom-size limits: percentage fields of 64 x 30 px (the whole box), the first one shown
  // and the others behind "Advanced".
  const fields = dialog.locator('.odv-settings-number-row input');
  await expect(fields).toHaveCount(1);
  await dialog.locator('.odv-settings-disclosure').click();
  await expect(fields).toHaveCount(3);
  const sizes = await fields.evaluateAll((inputs) => inputs.map((input) => {
    const box = input.getBoundingClientRect();
    return { width: Math.round(box.width), height: Math.round(box.height) };
  }));
  expect(sizes).toEqual([{ width: 64, height: 30 }, { width: 64, height: 30 }, { width: 64, height: 30 }]);
  // A limit applies on Enter and is kept; an emptied field gives the installation's value back.
  // (Typed and erased as a user does it: the field swaps "55%" for "55" as it takes the focus.)
  await fields.first().click();
  await page.keyboard.type('55');
  await page.keyboard.press('Enter');
  await closeSettings(page);

  await page.reload();
  await expect(page.locator('.odv-signature-overview-button')).toBeVisible();
  await expect(fitPage).toHaveClass(/is-active/);
  await expect(fitWidth).not.toHaveClass(/is-active/);
  dialog = await openSettings(page, 'view');
  await expect(dialog.locator('select')).toHaveValue('FIT_PAGE');
  await expect(dialog.locator('.odv-settings-number-row input').first()).toHaveValue('55%');
  // A value typed but not confirmed is applied by a press outside the dialog (the field
  // applies on blur), and dropped by Escape.
  await dialog.locator('.odv-settings-number-row input').first().click();
  await expect(dialog.locator('.odv-settings-number-row input').first()).toHaveValue('55');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('60');
  await page.locator('.odv-settings-backdrop').click({ position: { x: 5, y: 5 } });
  await expect(page.locator('.odv-settings-dialog')).toHaveCount(0);
  dialog = await openSettings(page, 'view');
  await expect(dialog.locator('.odv-settings-number-row input').first()).toHaveValue('60%');
  await dialog.locator('.odv-settings-number-row input').first().click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('65');
  await closeSettings(page);
  dialog = await openSettings(page, 'view');
  await expect(dialog.locator('.odv-settings-number-row input').first()).toHaveValue('60%');
  await dialog.locator('.odv-settings-number-row input').first().click();
  await expect(dialog.locator('.odv-settings-number-row input').first()).toHaveValue('60');
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.press('Enter');
  await dialog.locator('select').selectOption('');
  await closeSettings(page);

  await page.reload();
  await expect(page.locator('.odv-signature-overview-button')).toBeVisible();
  await expect(fitWidth).toHaveClass(/is-active/);
  dialog = await openSettings(page, 'view');
  await expect(dialog.locator('select')).toHaveValue('');
  await expect(dialog.locator('.odv-settings-number-row input').first()).toHaveValue('');
});
