// File: tests/ui/settingsDialog.mjs
/**
 * Shared helpers for the Playwright UI specs that go through the toolbar's settings dialog
 * (src/components/DocumentToolbar/SettingsOverlayDialog.jsx). The categories are addressed by
 * their id ('general', 'print', 'view'), not by their label, so the helpers work in either
 * interface language.
 */
import { expect } from '@playwright/test';

/**
 * Open the settings dialog from the gear button, optionally on a category.
 * @param {import('@playwright/test').Page} page
 * @param {('general'|'print'|'view'|null)} [category]  null keeps the category the dialog opens on.
 * @returns {Promise<import('@playwright/test').Locator>}  The dialog.
 */
export async function openSettings(page, category = null) {
  await page.locator('.toolbar button.settings-button').click();
  const dialog = page.locator('.odv-settings-dialog');
  await expect(dialog).toBeVisible();
  if (category) {
    await dialog.locator(`[role="tab"][data-settings-tab="${category}"]`).click();
    await expect(dialog.locator('[role="tabpanel"]')).toHaveAttribute('data-settings-section', category);
  }
  return dialog;
}

/**
 * Close the settings dialog with Escape and wait until it is gone.
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<void>}
 */
export async function closeSettings(page) {
  await page.keyboard.press('Escape');
  await expect(page.locator('.odv-settings-dialog')).toHaveCount(0);
}
