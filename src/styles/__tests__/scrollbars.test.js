// File: src/styles/__tests__/scrollbars.test.js
/**
 * The viewer's scrollbar (styles/theme.css) is one slim pill in the theme's text colour on every
 * scrolling surface. Held here:
 * - the thumb, at rest and under the pointer, keeps 3:1 (WCAG 1.4.11) against every surface of the
 *   three palettes;
 * - the pill (`::-webkit-scrollbar`) and the fallback for browsers without those pseudo-elements
 *   (`scrollbar-width`, `scrollbar-color`) sit in opposite `@supports` branches, and no other rule
 *   in any stylesheet under src sets the standard properties: Chromium drops the pill wherever
 *   they are set;
 * - the thumbnail list tells the pill where its pages start and end, and the two figures are the
 *   paddings they stand for.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';

// Every stylesheet under src, by its path from there (styles/theme.css, manual-page/...).
const srcDir = new URL('../../', import.meta.url);
const sheets = Object.fromEntries(readdirSync(srcDir, { recursive: true })
  .map((name) => String(name).replaceAll('\\', '/'))
  .filter((name) => name.endsWith('.css'))
  .map((name) => [name, readFileSync(new URL(name, srcDir), 'utf8')]));
const themeCss = sheets['styles/theme.css'];

const SURFACES = ['--background-color', '--canvas-background-color', '--toolbar-background-color', '--odv-surface', '--odv-surface-elevated'];

/** @param {string} selector @returns {Object<string, string>} the declarations of the first rule with that selector */
function declarations(selector) {
  const rule = themeCss.split('}').find((block) => block.slice(0, block.indexOf('{')).trim().endsWith(selector));
  expect(rule, `Missing CSS rule: ${selector}`).toBeTruthy();
  return Object.fromEntries([...rule.matchAll(/([\w-]+)\s*:\s*([^;{}]+);/g)].map((match) => [match[1], match[2].trim()]));
}

/** @param {string} hex @returns {Array<number>} 0..1 per channel */
function parseHex(hex) {
  expect(hex, 'a #rrggbb colour').toMatch(/^#[0-9a-f]{6}$/i);
  return [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
}

/** @param {Array<number>} rgb */
function luminance(rgb) {
  const linear = rgb.map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

/** @param {Array<number>} a @param {Array<number>} b */
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** The share of the text colour in one of the two thumb colours, read from the stylesheet. */
function share(token) {
  const match = themeCss.match(new RegExp(`${token}:\\s*color-mix\\(in srgb, var\\(--text-color\\) (\\d+)%, transparent (\\d+)%\\);`));
  expect(match, `${token} is a mix of the text colour and transparent`).toBeTruthy();
  expect(Number(match[1]) + Number(match[2])).toBe(100);
  return Number(match[1]) / 100;
}

/**
 * The span of the block that opens after `start`, by counting braces.
 * @param {number} start  Index of the at-rule's first character.
 * @returns {{ start:number, end:number }}
 */
function blockSpan(start) {
  let depth = 0;
  for (let index = themeCss.indexOf('{', start); index < themeCss.length; index += 1) {
    if (themeCss[index] === '{') depth += 1;
    if (themeCss[index] === '}') { depth -= 1; if (depth === 0) return { start, end: index }; }
  }
  throw new Error('Unclosed block');
}

describe('scrollbars', () => {
  const rest = share('--odv-scrollbar-thumb');
  const hover = share('--odv-scrollbar-thumb-hover');

  for (const name of ['light', 'normal', 'dark']) {
    it(`the thumb keeps 3:1 on every surface in ${name}`, () => {
      const palette = declarations(name === 'light' ? ':root' : `[data-theme='${name}']`);
      const text = parseHex(palette['--text-color']);
      for (const token of SURFACES) {
        const surface = parseHex(palette[token]);
        for (const [state, amount] of [['rest', rest], ['hover', hover]]) {
          const thumb = text.map((channel, index) => channel * amount + surface[index] * (1 - amount));
          expect(contrast(thumb, surface), `${state} on ${token}`).toBeGreaterThanOrEqual(3);
        }
      }
    });
  }

  it('the thumb is stronger under the pointer than at rest', () => {
    expect(hover).toBeGreaterThan(rest);
  });

  it('draws the pill only where the pseudo-elements exist, and the standard bar only where they do not', () => {
    // The pill also asks for color-mix(): without it the thumb's colour is invalid, and the bar
    // transparent on a transparent lane.
    const pillStart = themeCss.indexOf('@supports selector(::-webkit-scrollbar) and (color: color-mix(');
    const fallbackStart = themeCss.indexOf('@supports not selector(::-webkit-scrollbar)');
    expect(pillStart).toBeGreaterThan(-1);
    expect(fallbackStart).toBeGreaterThan(-1);
    const pill = blockSpan(pillStart);
    const fallback = blockSpan(fallbackStart);
    const inside = (span, index) => index > themeCss.indexOf('{', span.start) && index < span.end;
    // Every rule on a pseudo-element lies inside the first block (the two conditions name it too).
    const inCondition = (start, index) => index > start && index < themeCss.indexOf('{', start);
    const pseudo = [...themeCss.matchAll(/::-webkit-scrollbar/g)].map((match) => match.index)
      .filter((index) => !inCondition(pillStart, index) && !inCondition(fallbackStart, index));
    expect(pseudo.length).toBeGreaterThan(0);
    expect(pseudo.every((index) => inside(pill, index))).toBe(true);
    // The two standard properties lie inside the second block, and nowhere else.
    const standard = [...themeCss.matchAll(/scrollbar-(?:width|color)\s*:/g)].map((match) => match.index);
    expect(standard).toHaveLength(2);
    expect(standard.every((index) => inside(fallback, index))).toBe(true);
    // A forced-colours mode keeps the system's scrollbar.
    expect(themeCss.slice(pill.start, pill.end)).toContain('@media (forced-colors: none)');
  });

  it('the thumbnail list\'s pill spans the pages: the lane gives up the paddings above the first and below the last', () => {
    // The lane is shortened by what the surface says, less the pill's own 3px of air.
    const air = themeCss.match(/::-webkit-scrollbar-thumb \{\s*border: (\d+)px solid transparent;/);
    expect(air, 'the pill\'s air').toBeTruthy();
    // An unpainted button at each end shortens it. A margin on the lane must not: a press in a
    // lane's margin scrolls a page down, also above the pill with the list at its top.
    expect(themeCss).not.toMatch(/::-webkit-scrollbar-track[^{]*\{[^}]*margin/);
    const start = themeCss.match(/::-webkit-scrollbar-button:vertical:start:decrement \{([^}]*)\}/);
    const end = themeCss.match(/::-webkit-scrollbar-button:vertical:end:increment \{([^}]*)\}/);
    expect(start, 'the button before the lane').toBeTruthy();
    expect(end, 'the button after the lane').toBeTruthy();
    expect(start[1]).toContain(`height: max(0px, calc(var(--odv-scrollbar-content-start, 0px) - ${air[1]}px));`);
    expect(end[1]).toContain(`height: max(0px, calc(var(--odv-scrollbar-content-end, 0px) - ${air[1]}px));`);
    for (const rule of [start[1], end[1]]) {
      expect(rule).toContain('display: block;');
      expect(rule).toContain('background: transparent;');
    }
    // Every other button stays away: the bar has no arrows.
    expect(themeCss).toMatch(/::-webkit-scrollbar-button \{\s*display: none;\s*\}/);
    // The figures are the list's own padding plus the row's.
    const layout = sheets['styles/layout.css'];
    const list = layout.match(/\.thumbnails-container \{\s*position: relative;([^}]*)\}/);
    const row = layout.match(/\.thumbnail-row-shell \{([^}]*)\}/);
    expect(list && row, 'the list\'s and the row\'s rules').toBeTruthy();
    const listPadding = list[1].match(/padding: (\d+)px 0 (\d+)px;/);
    const rowPadding = row[1].match(/padding: (\d+)px \d+px (\d+)px;/);
    expect(listPadding && rowPadding, 'the two paddings').toBeTruthy();
    expect(list[1]).toContain(`--odv-scrollbar-content-start: ${Number(listPadding[1]) + Number(rowPadding[1])}px;`);
    expect(list[1]).toContain(`--odv-scrollbar-content-end: ${Number(listPadding[2]) + Number(rowPadding[2])}px;`);
    // With documents shown as groups the End marker is last, and it reaches the list's bottom
    // edge (tests/ui/scrollbars.spec.mjs measures it): nothing is given up there.
    const grouped = layout.match(/\.thumbnails-container:has\(> \.thumbnails-static-list > \.end-of-strip\) \{([^}]*)\}/);
    expect(grouped, 'the rule for a list that ends with the End marker').toBeTruthy();
    expect(grouped[1]).toContain('--odv-scrollbar-content-end: 0px;');
    // The figures stop at the list: custom properties are inherited, and a surface that
    // scrolls inside the list would otherwise have its own lane shortened by them.
    const inside = layout.match(/\.thumbnails-container > \* \{([^}]*)\}/);
    expect(inside, 'the reset for what is inside the list').toBeTruthy();
    expect(inside[1]).toContain('--odv-scrollbar-content-start: initial;');
    expect(inside[1]).toContain('--odv-scrollbar-content-end: initial;');
  });

  it('no other stylesheet gives a surface a scrollbar of its own', () => {
    for (const [name, css] of Object.entries(sheets)) {
      if (name === 'styles/theme.css') continue;
      expect(css, name).not.toMatch(/scrollbar-(?:width|color)\s*:/);
      expect(css, name).not.toMatch(/::-webkit-scrollbar/);
    }
  });
});
