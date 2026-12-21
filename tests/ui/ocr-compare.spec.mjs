// File: tests/ui/ocr-compare.spec.mjs
/**
 * The pages' text is off in every compare mode, end to end in a real browser: with two pages
 * side by side, and in the overlay and curtain views, no page has a text layer, the toolbar's
 * search is a greyed button in the same place (an open search closes), and the page's context
 * menu lists no read-aloud entry. Leaving the compare mode brings all of it back as it was before.
 *
 * Run with `pdfTextLayer.enabled` (a PDF page's own text, no engine), which goes through the
 * same text layer, toolbar group and read-aloud wiring as OCR and needs no recognition time.
 * The PDFs are synthetic, built here with pdf-lib: two documents of one page each.
 */
import { test, expect } from '@playwright/test';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { loadSession } from './fixtureSession.mjs';

const PAGE_SIZE = [595.28, 841.89];
const PAGES = [
  ['The first page confirms the registration of the case.', 'It was received on the first of March.'],
  ['The second page lists the reference number 2026-4471.', 'It applies until further notice.'],
];
const SESSION = {
  session: { id: 'ui-ocr-compare' },
  documents: [
    { documentId: 'first', files: ['/ui-fixtures/synthetic-first.pdf'] },
    { documentId: 'second', files: ['/ui-fixtures/synthetic-second.pdf'] },
  ],
};
const OVERLAY = 'Overlay the two pages (transparency)';
const CURTAIN_READY = 'Curtain: show the calibrated pages with a draggable border';
const LEAVE_CURTAIN = 'Leave the curtain view and return to the compare view';

/** @param {Array<string>} lines @returns {Promise<Uint8Array>} One page of running text. */
async function buildTextPdf(lines) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage(PAGE_SIZE);
  lines.forEach((line, index) => page.drawText(line, { x: 60, y: 780 - index * 24, size: 14, font }));
  return pdf.save();
}

test('the pages\' text is off while two pages are compared, in all three compare modes, and back afterwards', async ({ page }) => {
  test.setTimeout(120000);
  const consoleErrors = [];
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });

  await loadSession(page, {
    siteConfig: { pdfTextLayer: { enabled: true } },
    session: SESSION,
    extraFixtures: new Map([
      ['synthetic-first.pdf', { body: await buildTextPdf(PAGES[0]), contentType: 'application/pdf' }],
      ['synthetic-second.pdf', { body: await buildTextPdf(PAGES[1]), contentType: 'application/pdf' }],
    ]),
  });

  // One page shown: its text layer, the toolbar's search and the read-aloud entry are there.
  const group = page.locator('.toolbar .toolbar-ocr-actions');
  const status = page.locator('.toolbar [data-odv-ocr="status"]');
  const layer = page.locator('.ocr-text-layer');
  const contextMenu = page.locator('.odv-context-menu');
  const readEntry = contextMenu.locator('[data-odv-ocr="read"]');
  await expect(status).toHaveAttribute('data-ocr-state', 'pdfText', { timeout: 60000 });
  await expect(group).toHaveCount(1);
  await expect(layer).toHaveCount(1);
  await expect(layer).toContainText('registration');
  await layer.locator('.ocr-text-layer-word').first().click({ button: 'right' });
  await expect(readEntry).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(contextMenu).toHaveCount(0);
  const placeOf = async (locator) => {
    const box = await locator.boundingBox();
    return { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) };
  };
  const settings = page.locator('.toolbar').getByRole('button', { name: 'Settings' });
  const searchPlace = await placeOf(status);
  const settingsPlace = await placeOf(settings);

  // A search is open with a match marked when the compare mode is entered.
  await status.click();
  const searchField = page.locator('.toolbar-ocr-search-input');
  await searchField.fill('registration');
  await expect(layer.locator('.ocr-text-layer-word--match-current')).toHaveCount(1);

  // Side by side: no text layer in either pane, no read-aloud entry, and the search greyed in
  // its place: the same button box, so the toolbar's end does not move.
  await page.locator('.toolbar .compare-button').click();
  const comparePane = page.locator('.document-pane-frame.is-compare-pane');
  await expect(comparePane).toBeVisible();
  await expect(page.locator('.compare-zoom-zone')).toHaveCount(2);
  await expect(comparePane.locator('.document-render-container img, .document-render-container canvas').first()).toBeVisible();
  await expect(layer).toHaveCount(0);
  await expect(group).toHaveCount(1);
  await expect(group).toHaveAttribute('data-ocr-search', 'suspended');
  await expect(searchField).toHaveCount(0);
  await expect(status).toBeDisabled();
  await expect(status).toHaveAttribute('data-ocr-state', 'suspended');
  await expect(status).toHaveAttribute('title', 'Search in the document’s text · Not available while two pages are compared');
  await expect(page.locator('.toolbar [data-odv-ocr="details"], .toolbar [data-odv-ocr="status-text"], .toolbar .toolbar-ocr-search-panel')).toHaveCount(0);
  expect(await placeOf(status)).toEqual(searchPlace);
  expect(await placeOf(settings)).toEqual(settingsPlace);
  // Greyed like every disabled toolbar button, and a press does nothing.
  expect(await status.evaluate((button) => getComputedStyle(button).cursor)).toBe('not-allowed');
  await status.click({ force: true });
  await expect(searchField).toHaveCount(0);
  await comparePane.locator('.document-render-container').click({ button: 'right' });
  await expect(contextMenu).toBeVisible();
  await expect(readEntry).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(contextMenu).toHaveCount(0);

  // The overlay view: two pages on top of each other, neither with a text layer.
  await page.getByRole('button', { name: OVERLAY }).click();
  const overlay = page.locator('.compare-overlay-view');
  await expect(overlay).toBeVisible();
  await expect(overlay.locator('.document-render-container img, .document-render-container canvas').first()).toBeVisible();
  await expect(layer).toHaveCount(0);
  await expect(page.locator('[data-odv-ocr]')).toHaveCount(0);

  // The curtain view: the same.
  await overlay.getByRole('button', { name: CURTAIN_READY }).click();
  const curtain = page.locator('.compare-curtain-view');
  await expect(curtain).toBeVisible();
  await expect(curtain.locator('.compare-curtain-layer.is-compare img, .compare-curtain-layer.is-compare canvas').first()).toBeVisible();
  await expect(layer).toHaveCount(0);
  await expect(page.locator('[data-odv-ocr]')).toHaveCount(0);

  // Back side by side: still off.
  await curtain.getByRole('button', { name: LEAVE_CURTAIN }).click();
  await expect(curtain).toHaveCount(0);
  await expect(comparePane).toBeVisible();
  await expect(layer).toHaveCount(0);
  await expect(status).toHaveAttribute('data-ocr-state', 'suspended');

  // One page again: the text layer, the search (closed, nothing marked) and read-aloud return.
  await page.locator('.toolbar .compare-button').click();
  await expect(comparePane).toHaveCount(0);
  await expect(group).toHaveAttribute('data-ocr-search', 'on');
  await expect(status).toHaveAttribute('data-ocr-state', 'pdfText', { timeout: 30000 });
  await expect(status).toBeEnabled();
  expect(await placeOf(status)).toEqual(searchPlace);
  await expect(layer).toHaveCount(1);
  await expect(layer).toContainText('registration');
  await expect(layer.locator('.ocr-text-layer-word--match, .ocr-text-layer-word--match-current')).toHaveCount(0);
  await layer.locator('.ocr-text-layer-word').first().click({ button: 'right' });
  await expect(readEntry).toHaveCount(1);
  await page.keyboard.press('Escape');

  expect(consoleErrors).toEqual([]);
});
