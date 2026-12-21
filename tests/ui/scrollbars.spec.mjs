// File: tests/ui/scrollbars.spec.mjs
/**
 * The viewer's scrollbar (src/styles/theme.css): a slim pill in the theme's text colour with no
 * lane of its own. Measured on the thumbnail list, whose bar stands beside the pane's drag edge:
 * the lane is 12px wide, the part of it the thumb does not cover shows the list's own ground, and
 * the thumb keeps 3:1 against that ground in the light and the dark theme. The pill spans the
 * list's content: it starts level with the first row and, at the end of the list, ends level
 * with the last. A press in the lane beside the pill's end, where the lane is shortened, does
 * not scroll the list a page the wrong way.
 *
 * Headless Chromium hides scrollbars by default, so this file launches its browser with them shown.
 */
import { test, expect } from '@playwright/test';
import { decode as decodePng } from 'fast-png';
import { DEFAULT_SESSION, loadSession } from './fixtureSession.mjs';
import { closeSettings, openSettings } from './settingsDialog.mjs';

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

/** @param {Array<number>} rgb  0..255 per channel. */
function luminance(rgb) {
  return rgb.slice(0, 3)
    .map((channel) => { const c = channel / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; })
    .reduce((sum, c, index) => sum + c * [0.2126, 0.7152, 0.0722][index], 0);
}

/** @param {Array<number>} a @param {Array<number>} b */
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** @param {import('@playwright/test').Page} page @param {('Dark'|'Light')} name */
async function chooseTheme(page, name) {
  const settings = await openSettings(page, 'general');
  await settings.getByRole('radio', { name, exact: true }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', name.toLowerCase());
  await closeSettings(page);
}

/**
 * The thumbnail list's vertical bar: its width, the list's ground, and the painted colours down
 * the middle of the lane with the list scrolled to its top (thumb first, bare lane under it).
 * @param {import('@playwright/test').Page} page
 */
async function measureBar(page) {
  const list = page.locator('.thumbnails-container');
  await expect(list).toBeVisible();
  const layout = await list.evaluate((node) => {
    node.scrollTop = 0;
    const box = node.getBoundingClientRect();
    return {
      scrolls: node.scrollHeight > node.clientHeight,
      bar: node.offsetWidth - node.clientWidth,
      ground: getComputedStyle(node).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number),
      right: box.right, top: box.top, height: box.height,
    };
  });
  // Clear of the list, so the thumb is in its resting colour.
  await page.mouse.move(700, 450);
  const clip = { x: Math.round(layout.right - layout.bar / 2), y: Math.round(layout.top), width: 1, height: Math.floor(layout.height) };
  const png = decodePng(await page.screenshot({ clip }));
  const pixel = (row) => Array.from(png.data.slice(row * png.channels, row * png.channels + 3));
  return { ...layout, thumb: pixel(Math.round(png.height * 0.1)), lane: pixel(png.height - 4) };
}

/**
 * Where the pill is painted in the thumbnail list's lane, and where the list's content is, all
 * counted in pixels from the list's top edge: the pill's first row with the list at its top and
 * its last row with the list at its end, and where the content starts and ends then. The content
 * starts with the first row's (its page, or the document heading over it) and ends with the last
 * row's, or with the End marker after it where documents are shown as groups. The marker reaches
 * the list's bottom edge (it stands below the box of the rows, so the list's bottom padding is
 * not added under it), so there the pill ends its own 3px of air short of the content's end.
 * @param {import('@playwright/test').Page} page
 */
async function measurePillEnds(page) {
  const list = page.locator('.thumbnails-container');
  await expect(list).toBeVisible();
  const paintedRows = async () => {
    const layout = await list.evaluate((node) => {
      const box = node.getBoundingClientRect();
      return {
        bar: node.offsetWidth - node.clientWidth,
        ground: getComputedStyle(node).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number),
        right: box.right, top: box.top, height: box.height,
      };
    });
    await page.mouse.move(700, 450);
    const clip = { x: Math.round(layout.right - layout.bar / 2), y: Math.round(layout.top), width: 1, height: Math.floor(layout.height) };
    const png = decodePng(await page.screenshot({ clip }));
    const rows = [];
    for (let row = 0; row < png.height; row += 1) {
      const pixel = Array.from(png.data.slice(row * png.channels, row * png.channels + 3));
      // Half-covered rows at the pill's round ends count from the first clearly painted one.
      if (pixel.some((channel, index) => Math.abs(channel - layout.ground[index]) > 24)) rows.push(row);
    }
    return rows;
  };
  const edge = (which) => list.evaluate((node, name) => {
    const rows = node.querySelectorAll('.thumbnail-row-shell');
    const box = node.getBoundingClientRect();
    if (name === 'first') return rows[0].firstElementChild.getBoundingClientRect().top - box.top;
    const last = node.querySelector('.end-of-strip') || rows[rows.length - 1].lastElementChild;
    return last.getBoundingClientRect().bottom - box.top;
  }, which);

  await list.evaluate((node) => { node.scrollTop = 0; });
  const atTop = await paintedRows();
  const contentTop = await edge('first');
  await list.evaluate((node) => { node.scrollTop = node.scrollHeight; });
  // The last rows are drawn once the list has come to its end.
  await expect.poll(() => list.evaluate((node) => Math.round(node.scrollHeight - node.clientHeight - node.scrollTop))).toBeLessThanOrEqual(1);
  const atEnd = await paintedRows();
  const contentBottom = await edge('last');
  const grouped = await list.locator('.end-of-strip').count();
  await list.evaluate((node) => { node.scrollTop = 0; });
  return { pillTop: atTop[0], contentTop, pillBottom: atEnd[atEnd.length - 1] + 1, contentBottom, grouped: grouped > 0 };
}

// One document with every page twice: no document headings, no End marker, and more pages than
// the list has room for.
const ALL_FILES = DEFAULT_SESSION.documents.flatMap((document) => document.files);
const ONE_DOCUMENT_SESSION = {
  session: { id: 'ui-scrollbar-one-document' },
  documents: [{ documentId: 'doc-a', files: [...ALL_FILES, ...ALL_FILES] }],
};

for (const [name, session, grouped, pages] of [
  ['documents shown as groups', DEFAULT_SESSION, true, ALL_FILES.length],
  ['one document', ONE_DOCUMENT_SESSION, false, 2 * ALL_FILES.length],
]) {
  test(`the pill spans the content of the thumbnail list, ${name}: level with the first row at the top, with the last content at the end`, async ({ page }) => {
    await loadSession(page, { session });
    await expect(page.locator('.thumbnails-container .thumbnail-row-shell').first()).toBeVisible();
    // Every page is in the list before its end is measured (the field reads "1 / 8"), and the
    // End marker, which is drawn when the loading is over, is part of what is measured.
    await expect(page.locator('.toolbar input.page-number-input').first()).toHaveValue(new RegExp(`/ ${pages}$`));
    await expect(page.locator('.thumbnails-container .end-of-strip')).toHaveCount(grouped ? 1 : 0);
    const scrolls = await page.locator('.thumbnails-container').evaluate((node) => node.scrollHeight > node.clientHeight);
    expect(scrolls, 'the session has more thumbnails than the list has room for').toBe(true);
    const ends = await measurePillEnds(page);
    expect(ends.grouped).toBe(grouped);
    // The content starts below the list's top edge, and the pill with it, not at the edge.
    expect(ends.contentTop).toBeGreaterThanOrEqual(8);
    expect(Math.abs(ends.pillTop - ends.contentTop), `pill from ${ends.pillTop}, content from ${ends.contentTop}`).toBeLessThanOrEqual(1);
    // At the end: level with the last row's content, or the pill's 3px of air short of the End
    // marker, which reaches the list's bottom edge.
    const air = grouped ? 3 : 0;
    expect(Math.abs(ends.contentBottom - air - ends.pillBottom), `pill to ${ends.pillBottom}, content to ${ends.contentBottom}`).toBeLessThanOrEqual(1);
  });
}

test('a press in the lane above the pill at the list\'s top leaves the list there; the lane\'s two ends step towards their own end', async ({ page }) => {
  await loadSession(page, { session: ONE_DOCUMENT_SESSION });
  const list = page.locator('.thumbnails-container');
  await expect(list.locator('.thumbnail-row-shell').first()).toBeVisible();
  await expect(page.locator('.toolbar input.page-number-input').first()).toHaveValue(new RegExp(`/ ${2 * ALL_FILES.length}$`));
  const lane = await list.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return {
      x: box.right - (node.offsetWidth - node.clientWidth) / 2,
      top: box.top, bottom: box.bottom, page: node.clientHeight, max: node.scrollHeight - node.clientHeight,
    };
  });
  expect(lane.max, 'the list scrolls well over a page').toBeGreaterThan(1.5 * lane.page);
  const scrollTop = () => list.evaluate((node) => Math.round(node.scrollTop));
  /** Press in the lane at `y` with the list at `from`, and give where the list comes to rest. */
  const pressAt = async (from, y) => {
    await list.evaluate((node, value) => { node.scrollTop = value; }, from);
    await expect.poll(scrollTop).toBe(Math.round(from));
    await page.mouse.move(lane.x, y);
    await page.mouse.down();
    await page.mouse.up();
    // A step or a page is scrolled smoothly: wait until the list is still.
    let last = -1;
    await expect.poll(async () => {
      const now = await scrollTop();
      const still = now === last;
      last = now;
      return still;
    }, { intervals: [250] }).toBe(true);
    return last;
  };

  // The reported fault: at the top, a press in the first pixels of the lane, above the pill,
  // scrolled a page down.
  for (const into of [1, 3, 6]) {
    expect(await pressAt(0, lane.top + into), `${into}px into the lane`).toBe(0);
  }
  // On the pill itself nothing moves either.
  expect(await pressAt(0, lane.top + 12)).toBe(0);
  // At the list's end the lane's last pixels leave it there.
  for (const up of [1, 5, 10]) {
    expect(await pressAt(lane.max, lane.bottom - up), `${up}px up from the lane's end`).toBe(Math.round(lane.max));
  }
  // From the middle each end steps towards itself, and by less than a page.
  const middle = Math.round(lane.max / 2);
  const up = await pressAt(middle, lane.top + 3);
  expect(up).toBeLessThan(middle);
  expect(middle - up).toBeLessThan(lane.page / 2);
  const down = await pressAt(middle, lane.bottom - 5);
  expect(down).toBeGreaterThan(middle);
  expect(down - middle).toBeLessThan(lane.page / 2);
  // The lane itself still scrolls a page towards the press.
  expect(await pressAt(0, lane.top + lane.page * 0.7)).toBeGreaterThan(lane.page / 2);
  expect(await pressAt(lane.max, lane.top + lane.page * 0.2)).toBeLessThan(lane.max - lane.page / 2);
});

test('the scrollbar is a slim pill on the surface it belongs to, readable in the light and the dark theme', async ({ page }) => {
  await loadSession(page);
  await expect(page.locator('.odv-signature-overview-button')).toBeVisible();

  for (const theme of ['Light', 'Dark']) {
    await chooseTheme(page, theme);
    const bar = await measureBar(page);
    expect(bar.scrolls, 'the fixture has more thumbnails than the list has room for').toBe(true);
    expect(bar.bar, `${theme}: the lane's width`).toBe(12);
    // No lane of its own: under the thumb the bar shows the list's ground.
    for (const [index, channel] of bar.lane.entries()) {
      expect(Math.abs(channel - bar.ground[index]), `${theme}: bare lane ${bar.lane} against ground ${bar.ground}`).toBeLessThanOrEqual(2);
    }
    expect(contrast(bar.thumb, bar.ground), `${theme}: thumb ${bar.thumb} on ground ${bar.ground}`).toBeGreaterThanOrEqual(3);
  }
});
