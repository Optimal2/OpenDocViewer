// File: tests/ui/paneState.mjs
/**
 * Shared helper for specs that change a page in the ordinary viewer and read the result back.
 * The ordinary viewer has no numeric fields for a page's own zoom and rotation: the zone at the
 * pane's top-left corner (src/components/DocumentViewer/CompareZoomOverlay.jsx) changes them and
 * shows the zoom in percent, and the pane's frame says which way its page is turned
 * (`data-odv-page-rotation`, DocumentViewerRender.jsx). The zoom is compare mode's: with one
 * page shown the zone has no zoom, so the zoom helpers are for a pane of compare mode.
 */
import { expect } from '@playwright/test';

/**
 * The zone of a pane: the one shown page's (`primary`), or a pane's of compare mode.
 * @param {import('@playwright/test').Page} page
 * @param {('primary'|'compare')} [pane]
 * @returns {import('@playwright/test').Locator}
 */
export function paneZone(page, pane = 'primary') {
  return page.locator(`.compare-zoom-zone.is-${pane}`);
}

/**
 * One control of a pane's zone by its `data-odv-zone-control` name (`rotate-left`,
 * `rotate-right`, `resolution`, `reset`).
 * @param {import('@playwright/test').Page} page
 * @param {string} name
 * @param {('primary'|'compare')} [pane]
 * @returns {import('@playwright/test').Locator}
 */
export function zoneControl(page, name, pane = 'primary') {
  return paneZone(page, pane).locator(`[data-odv-zone-control="${name}"]`);
}

/**
 * The frame of a pane: the one shown page's or the left pane's (`primary`), or the right pane's.
 * @param {import('@playwright/test').Page} page
 * @param {('primary'|'compare')} [pane]
 * @returns {import('@playwright/test').Locator}
 */
export function paneFrame(page, pane = 'primary') {
  return page.locator(pane === 'compare'
    ? '.document-pane-frame.is-compare-pane'
    : '.document-pane-frame:not(.is-compare-pane)');
}

/**
 * The page's own zoom as the pane's zone shows it, in whole percent. The value is in the zone's
 * column, which is hidden while the zone is folded: its text is read either way.
 * @param {import('@playwright/test').Page} page
 * @param {number} percent
 * @param {('primary'|'compare')} [pane]
 * @returns {Promise<void>}
 */
export async function expectPaneZoom(page, percent, pane = 'primary') {
  await expect(paneZone(page, pane).locator('.factor'), `zoom of the ${pane} pane's page`).toHaveText(`${percent}%`);
}

/**
 * The rotation the pane shows its page with, in degrees from 0 to below 360 (a quarter turn to
 * the left reads 270).
 * @param {import('@playwright/test').Page} page
 * @param {number} degrees
 * @param {('primary'|'compare')} [pane]
 * @returns {Promise<void>}
 */
export async function expectPaneRotation(page, degrees, pane = 'primary') {
  await expect(paneFrame(page, pane), `rotation of the ${pane} pane's page`)
    .toHaveAttribute('data-odv-page-rotation', String(degrees));
}

/**
 * Presses a control in the pane's zone, which is pointed at first so that it unfolds. The zone
 * folds again when the pointer is no longer over it, so pointing and finding the control ready
 * are one step that is tried again. Only the check is tried again, never the press: a press
 * that was slow to be reported must not be made twice.
 * @param {import('@playwright/test').Page} page
 * @param {('primary'|'compare')} pane
 * @param {import('@playwright/test').Locator} button
 * @returns {Promise<void>}
 */
export async function pressInZone(page, pane, button) {
  await expect(async () => {
    await paneZone(page, pane).hover();
    await button.click({ trial: true, timeout: 3000 });
  }).toPass({ timeout: 30000 });
  await button.click();
}

/**
 * Steps the page's own zoom from one whole percent to another with the zone's zoom buttons
 * (10 % a press), and waits for each step to show.
 * @param {import('@playwright/test').Page} page
 * @param {('primary'|'compare')} pane
 * @param {number} from
 * @param {number} to
 * @returns {Promise<void>}
 */
export async function stepPaneZoom(page, pane, from, to) {
  const name = to > from ? 'Zoom in' : 'Zoom out';
  const step = to > from ? 10 : -10;
  for (let percent = from; percent !== to; percent += step) {
    await pressInZone(page, pane, paneZone(page, pane).getByRole('button', { name }));
    await expectPaneZoom(page, percent + step, pane);
  }
}
