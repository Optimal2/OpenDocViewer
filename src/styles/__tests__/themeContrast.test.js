// File: src/styles/__tests__/themeContrast.test.js
/**
 * Contrast gate for the three ODV palettes: normal body text must reach WCAG AA
 * (4.5:1) on the main surfaces (page background, canvas, toolbar) in Light,
 * Dark and Normal. Dialog restore and print-selection actions must also pass,
 * including disabled states, composited transparency and interaction states.
 *
 * The expected pairs are read from the application CSS so a
 * palette regression fails here before it reaches a browser.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const themeCss = readFileSync(new URL('../theme.css', import.meta.url), 'utf8');
const dialogCss = readFileSync(new URL('../dialogs.css', import.meta.url), 'utf8');
const toolbarCss = readFileSync(new URL('../toolbar.css', import.meta.url), 'utf8');
const printCss = readFileSync(new URL('../print.css', import.meta.url), 'utf8');
const layoutCss = readFileSync(new URL('../layout.css', import.meta.url), 'utf8');

function declarations(css, selector) {
  const rule = css.split('}').find((block) => block.slice(0, block.indexOf('{')).trim().endsWith(selector));
  expect(rule, `Missing CSS rule: ${selector}`).toBeTruthy();
  return Object.fromEntries([...rule.matchAll(/([\w-]+)\s*:\s*([^;{}]+);/g)].map((match) => [match[1], match[2].trim()]));
}

/** Parse a #rrggbb hex colour into linear RGB channels. */
function parseHex(hex) {
  const normalized = String(hex).trim().replace(/^#/, '');
  const full = normalized.length === 3
    ? normalized.split('').map((part) => part + part).join('')
    : normalized;
  return [
    parseInt(full.slice(0, 2), 16) / 255,
    parseInt(full.slice(2, 4), 16) / 255,
    parseInt(full.slice(4, 6), 16) / 255,
  ];
}

/** Relative luminance per WCAG 2.2. */
function luminance(hex) {
  const linear = (Array.isArray(hex) ? hex : parseHex(hex)).slice(0, 3).map((channel) => (
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  ));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

/** WCAG contrast ratio between two hex colours. */
function contrastRatio(foreground, background) {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

const PALETTES = Object.fromEntries(['light', 'normal', 'dark'].map((name) => {
  const css = declarations(themeCss, name === 'light' ? ':root' : `[data-theme='${name}']`);
  return [name, {
    text: css['--text-color'],
    background: css['--background-color'],
    canvas: css['--canvas-background-color'],
    toolbar: css['--toolbar-background-color'],
    surface: css['--odv-surface'],
    elevated: css['--odv-surface-elevated'],
  }];
}));

describe('theme contrast gate (WCAG AA 4.5:1)', () => {
  it('overrides the inline screen color-scheme in print media', () => {
    expect(declarations(printCss, 'html')['color-scheme']).toBe('light !important');
  });
  for (const [name, palette] of Object.entries(PALETTES)) {
    it(`print media resets every theme token to light from ${name}`, () => {
      const dom = new JSDOM(`<html data-theme="${name}" style="color-scheme: dark"><head><style>${themeCss}</style><style>${printCss}</style></head><body></body></html>`);
      try {
        // jsdom has no print emulation: activate only the real print media rules.
        const printRules = [...dom.window.document.styleSheets[1].cssRules]
          .filter((rule) => rule.media?.mediaText === 'print')
          .flatMap((rule) => [...rule.cssRules]).map((rule) => rule.cssText).join('\n');
        expect(printRules).not.toBe('');
        dom.window.document.querySelectorAll('style')[1].textContent = printRules;
        const style = dom.window.getComputedStyle(dom.window.document.documentElement);
        for (const [property, value] of Object.entries(declarations(themeCss, ':root'))) {
          if (property.startsWith('--')) {
            expect(style.getPropertyValue(property).replace(/\s/g, ''), property).toBe(value.replace(/\s/g, ''));
          }
        }
      } finally {
        dom.window.close();
      }
    });
    it(`body text passes on background, canvas and toolbar in ${name}`, () => {
      for (const surface of [palette.background, palette.canvas, palette.toolbar, palette.surface, palette.elevated]) {
        expect(contrastRatio(palette.text, surface)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('dialog restore action keeps white text at 4.5:1', () => {
    const base = declarations(dialogCss, '.odv-prd-restoreIcon');
    for (const selector of ['.odv-prd-restoreIcon', '.odv-prd-restoreIcon:hover', '.odv-prd-restoreIcon:focus-visible']) {
      expect(contrastRatio(base.color, declarations(dialogCss, selector).background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('zoom and page inputs keep body text at 4.5:1 on their surface', () => {
    for (const selector of ['.zoom-percent-input', '.page-number-input']) {
      const css = declarations(toolbarCss, selector);
      expect(css.color).toBe('var(--text-color)');
      expect(css['background-color']).toBe('var(--odv-surface, #ffffff)');
    }
    for (const palette of Object.values(PALETTES)) {
      expect(contrastRatio(palette.text, palette.surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  // The two sides of a comparison: the left pane and layer 1, the right pane and layer 2.
  for (const [name, selector] of [['light', ':root'], ['normal', "[data-theme='normal']"], ['dark', "[data-theme='dark']"]]) {
    it(`the two layer colours are told apart by lightness in ${name}`, () => {
      const css = declarations(themeCss, selector);
      const primary = css['--thumbnail-primary-color'];
      const compare = css['--thumbnail-compare-color'];
      const on = css['--thumbnail-on-color'];
      // Without hue the two are two greys, and this is the distance between them. They were
      // within 1.4:1 of each other before (1.11:1 in dark), which a viewer who sees no colour
      // cannot tell apart. The blue is the darker one in every theme.
      expect(luminance(primary)).toBeLessThan(luminance(compare));
      expect(contrastRatio(primary, compare)).toBeGreaterThanOrEqual(1.75);
      // Each is a text colour and a line on the theme's canvas and surface.
      for (const surface of [PALETTES[name].canvas, PALETTES[name].surface]) {
        expect(contrastRatio(primary, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(compare, surface)).toBeGreaterThanOrEqual(4.5);
      }
      // The text on a solid field of either.
      expect(contrastRatio(on, primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(on, compare)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it('text on a solid layer colour is the theme\'s, not a fixed white', () => {
    for (const selector of ['.compare-layer-tag', '.compare-curtain-label', '.thumbnail-selection-badge']) {
      expect(declarations(layoutCss, selector).color, selector).toBe('var(--thumbnail-on-color)');
    }
  });

  it('neither side has a dashed line, which means the pane that Shift points at', () => {
    // A dashed frame on the right pane read as that temporary state once the pane was selected.
    for (const selector of [
      '.document-pane-frame.is-compare-pane',
      '.document-pane-frame.is-primary-pane',
      '.thumbnail-wrapper.selected-compare',
      '.thumbnail-wrapper.selected-primary',
      '.thumbnail-wrapper.selected-dual',
    ]) {
      expect(declarations(layoutCss, selector)['border-style'], selector).toBeUndefined();
    }
    // The line they all inherit is the solid one of the two base rules. The selector is matched
    // whole here, because other rules end with the same class.
    const baseBorder = (selector) => {
      const rule = layoutCss.split('}')
        .find((block) => block.slice(0, block.indexOf('{')).replace(/\/\*[\s\S]*?\*\//g, '').trim() === selector);
      expect(rule, `Missing CSS rule: ${selector}`).toBeTruthy();
      return /\bborder\s*:\s*([^;]+);/.exec(rule.slice(rule.indexOf('{')))?.[1].trim();
    };
    expect(baseBorder('.document-pane-frame')).toBe('3px solid transparent');
    expect(baseBorder('.thumbnail-wrapper')).toBe('2px solid var(--thumbnail-border-color)');
    for (const selector of [
      '.odv-pane-selector.is-effective:not(.is-active)',
      '.odv-pane-selector.is-effective:not(.is-active) ~ .compare-zoom-body .compare-zoom-frame',
    ]) {
      expect(declarations(layoutCss, selector)['border-style'], selector).toBe('dashed');
    }
  });

  it('a thumbnail\'s frame is two halves, one colour each, and a page in both panes has one of each', () => {
    // A rule by its whole selector, comments apart.
    const rule = (selector) => {
      const block = layoutCss.split('}')
        .find((candidate) => candidate.slice(0, candidate.indexOf('{')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim() === selector);
      expect(block, `Missing CSS rule: ${selector}`).toBeTruthy();
      return Object.fromEntries([...block.slice(block.indexOf('{')).matchAll(/([\w-]+)\s*:\s*([^;{}]+);/g)].map((match) => [match[1], match[2].trim()]));
    };
    // The halves are on every page button, clear, and lie on its border whatever its width.
    const halves = rule('.thumbnail-wrapper::before, .thumbnail-wrapper::after');
    expect(halves.inset).toBe('calc(-1 * var(--odv-thumbnail-frame-width, 2px))');
    expect(halves.border).toBe('var(--odv-thumbnail-frame-width, 2px) solid transparent');
    expect(halves['box-shadow']).toBe('0 0 0 3px transparent');
    expect(halves['pointer-events']).toBe('none');
    // They fade: in, out and from one colour to the other. The clip does not move.
    expect(halves.transition).toBe('border-color 0.2s ease, box-shadow 0.2s ease');
    expect(rule('.thumbnail-wrapper').position).toBe('relative');
    // The left half runs 1px under the right one, so the ground never shows in the seam.
    expect(rule('.thumbnail-wrapper::before')).toEqual({
      '--odv-thumbnail-half-color': 'var(--odv-thumbnail-frame-left)',
      'clip-path': 'inset(-3px calc(50% - 1px) -3px -3px)',
    });
    expect(rule('.thumbnail-wrapper::after')).toEqual({
      '--odv-thumbnail-half-color': 'var(--odv-thumbnail-frame-right)',
      'clip-path': 'inset(-3px -3px -3px 50%)',
    });
    // A page that a pane shows: the wrapper's own border stays, 3px and clear, under the frame.
    expect(rule('.thumbnail-wrapper.selected-primary, .thumbnail-wrapper.selected-compare')).toEqual({
      '--odv-thumbnail-frame-width': '3px',
      'border-width': '3px',
      'border-color': 'transparent',
      'box-shadow': 'none',
    });
    // The halo is mixed on the list's ground, so that two halves on top of each other are one colour.
    const shown = rule('.thumbnail-wrapper:is(.selected-primary, .selected-compare)::before, .thumbnail-wrapper:is(.selected-primary, .selected-compare)::after');
    expect(shown['border-color']).toBe('var(--odv-thumbnail-half-color)');
    expect(shown['box-shadow']).toBe('0 0 0 3px color-mix(in srgb, var(--odv-thumbnail-half-color) 24%, var(--background-color) 76%)');
    // One pane: its colour on both halves. Both panes: the left pane's on the left half, and the
    // right half keeps the right pane's from the rule before.
    for (const side of ['primary', 'compare']) {
      expect(rule(`.thumbnail-wrapper.selected-${side}`)).toEqual({
        '--odv-thumbnail-frame-left': `var(--thumbnail-${side}-color)`,
        '--odv-thumbnail-frame-right': `var(--thumbnail-${side}-color)`,
      });
    }
    expect(rule('.thumbnail-wrapper.selected-dual')).toEqual({ '--odv-thumbnail-frame-left': 'var(--thumbnail-primary-color)' });
    const order = ['.thumbnail-wrapper.selected-primary {', '.thumbnail-wrapper.selected-compare {', '.thumbnail-wrapper.selected-dual {'].map((text) => layoutCss.lastIndexOf(`\n${text}`));
    expect(order.every((at) => at > 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // Nothing fades for someone who has asked for less motion.
    expect(layoutCss).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.thumbnail-wrapper::before,\s*\.thumbnail-wrapper::after \{\s*transition: none;/);
    // The third colour is gone from every palette.
    for (const css of [themeCss, printCss, layoutCss]) expect(css).not.toContain('--thumbnail-dual-color');
  });

  it('the curtain border and its grip are outlined in the opposite of their colour', () => {
    // They lie on the pages: a light yellow line needs a dark outline on a white page.
    for (const selector of ['.compare-curtain-handle::before', '.compare-curtain-grip']) {
      expect(declarations(layoutCss, selector)['box-shadow'], selector).toContain('var(--thumbnail-on-color)');
    }
  });
});

// Let the CSS engine resolve the real cascade; resolve palette colors below.
// State attributes have the same specificity as the pseudo-classes they replace.
const selectionCss = [themeCss, layoutCss, toolbarCss, dialogCss].join('\n')
  .replace(/:(hover|focus-visible|focus|active)\b/g, '[data-$1]');
const selectionActions = [
  'primary', 'secondary', 'secondary print-selection-history-action',
  'secondary print-selection-reset-action', 'secondary print-selection-cancel-action',
  'primary print-selection-commit-action', 'secondary print-selection-reset-draft-action',
  'primary print-selection-save-action', 'secondary print-selection-leave-action',
];
const selectionCases = [
  // Generic rules must work without the selection-workspace overrides, including
  // action classes used alone (otherwise primary/secondary can mask bad pairs).
  ...['', 'toolbar'].flatMap((parent) => selectionActions.map((action) => [[parent], `print-selection-${action}`])),
  ...['commit', 'reset-draft', 'cancel', 'reset', 'save'].map((action) => [
    [''], `print-selection-${action}-action`,
  ]),
  ...selectionActions.map((action) => [['toolbar toolbar--selection-workspace'], `print-selection-${action}`]),
  ...['print-selection-primary print-selection-save-action', 'print-selection-secondary']
    .map((action) => [['print-selection-unsaved-dialog'], action]),
  ...['', 'toolbar', 'toolbar toolbar--selection-workspace'].flatMap((parent) => (
    ['', 'is-active'].map((action) => [[parent, 'print-selection-panel-mode-actions'], action])
  )),
  [['print-selection-workspace', 'print-selection-panel'], 'print-selection-panel-preview-button'],
  [['print-selection-workspace', 'print-selection-transfer-buttons'], ''],
  ...['print-selection-lightbox-close', 'print-selection-lightbox-step']
    .map((action) => [['print-selection-lightbox'], action]),
  ...['add', 'remove'].flatMap((action) => ['', ' is-active'].map((active) => [
    ['print-selection-lightbox', 'print-selection-lightbox-actions'],
    `print-selection-lightbox-action print-selection-lightbox-${action}-action${active}`,
  ])),
  ...['primary', 'secondary'].map((action) => [['odv-prd-dialog', 'odv-prd-footer'], `odv-prd-action ${action}`]),
];
const requiresFocusRing = (parents, action) => action === 'print-selection-panel-preview-button'
  || parents.includes('print-selection-panel-mode-actions')
  || parents.includes('print-selection-lightbox') || action.includes('odv-prd-action');
const selectionStates = [
  [], ['hover'], ['focus'], ['focus', 'focus-visible'], ['active'],
  ['hover', 'focus', 'focus-visible'], ['active', 'focus', 'focus-visible'],
  ['disabled'], ['disabled', 'hover'], ['disabled', 'focus', 'focus-visible'],
];

function computedColor(value) {
  if (value === 'transparent') return [0, 0, 0, 0];
  const mix = value.match(/^color-mix\(in srgb, (.+) ([\d.]+)%, (.+) ([\d.]+)%\)$/);
  if (mix) {
    const first = computedColor(mix[1]);
    const second = computedColor(mix[3]);
    const firstAlpha = first[3] * Number(mix[2]) / 100;
    const secondAlpha = second[3] * Number(mix[4]) / 100;
    const alpha = firstAlpha + secondAlpha;
    return [...first.slice(0, 3).map((channel, index) => (
      alpha ? (channel * firstAlpha + second[index] * secondAlpha) / alpha : 0
    )), alpha];
  }
  if (value.startsWith('#')) return [...parseHex(value), 1];
  const srgb = value.startsWith('color(srgb ');
  expect(srgb || /^rgba?\(/.test(value), `Unresolved CSS color: ${value}`).toBe(true);
  const channels = value.match(/[\d.]+/g).map(Number);
  return [...channels.slice(0, 3).map((channel) => srgb ? channel : channel / 255), channels[3] ?? 1];
}

function composite(foreground, background, opacity = 1) {
  const alpha = foreground[3] * opacity;
  return [...background.slice(0, 3).map((channel, index) => (
    foreground[index] * alpha + channel * (1 - alpha)
  )), 1];
}

function expectUnclippedFocusRing(window, button) {
  const style = window.getComputedStyle(button);
  const parent = window.getComputedStyle(button.parentElement);
  if (parent.overflow !== 'hidden') return;
  // Mode buttons fill the content box vertically; the first/last buttons also
  // touch its horizontal edges. Padding must contain the whole outer ring.
  const outwardExtent = Math.max(0, parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth));
  for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
    expect(outwardExtent, `Focus ring clipped at ${side}`).toBeLessThanOrEqual(parseFloat(parent[`padding${side}`]) || 0);
  }
}

for (const name of Object.keys(PALETTES)) {
  describe(`print-selection button contrast in ${name}`, () => {
    let dom;
    beforeAll(() => {
      const variables = { ...declarations(themeCss, ':root'),
        ...(name === 'light' ? {} : declarations(themeCss, `[data-theme='${name}']`)) };
      // jsdom does not substitute custom properties in computed colors yet.
      let css = selectionCss;
      while (/var\([^()]*\)/.test(css)) {
        css = css.replace(/var\((--[\w-]+)(?:,\s*([^()]*))?\)/g,
          (_, property, fallback) => variables[property] ?? fallback ?? 'initial');
      }
      dom = new JSDOM(`<html data-theme="${name}"><head><style>${css}</style></head><body></body></html>`);
    });
    afterAll(() => dom.window.close());

    for (const [parents, action] of selectionCases) {
      for (const states of selectionStates) {
        it(`${parents.join(' > ')}: ${action}, ${states.join(' + ') || 'normal'} >= 4.5:1`, () => {
          const { document } = dom.window;
          document.body.replaceChildren();
          let container = document.body;
          for (const className of parents) {
            const parent = document.createElement('div');
            parent.className = className;
            container.append(parent);
            container = parent;
          }
          const button = document.createElement('button');
          button.className = action;
          button.textContent = 'Action';
          for (const state of states) {
            button.setAttribute(state === 'disabled' ? 'disabled' : `data-${state}`, '');
          }
          container.replaceChildren(button);
          const style = dom.window.getComputedStyle(button);
          let backdrop = [...parseHex(PALETTES[name].background), 1];
          const ancestors = [];
          for (let element = container; element; element = element.parentElement) ancestors.unshift(element);
          for (const element of ancestors) {
            const ancestorStyle = dom.window.getComputedStyle(element);
            expect(Number(ancestorStyle.opacity || 1)).toBe(1);
            backdrop = composite(computedColor(ancestorStyle.backgroundColor), backdrop);
          }
          if (requiresFocusRing(parents, action) && states.includes('focus-visible') && !states.includes('disabled')) {
            expect(style.outlineStyle).toBe('solid');
            expect(parseFloat(style.outlineWidth)).toBeGreaterThanOrEqual(2);
            expectUnclippedFocusRing(dom.window, button);
            if (!parents.includes('print-selection-panel-mode-actions')) {
              expect(parseFloat(style.outlineOffset)).toBeGreaterThanOrEqual(2);
            }
            const ringBackdrop = parseFloat(style.outlineOffset) < 0
              ? composite(computedColor(style.backgroundColor), backdrop) : backdrop;
            expect(contrastRatio(computedColor(style.outlineColor), ringBackdrop)).toBeGreaterThanOrEqual(3);
          }
          let backgrounds = [style.backgroundColor];
          if (style.backgroundImage && style.backgroundImage !== 'none') {
            // These action gradients interpolate in sRGB; check both endpoints.
            expect(style.backgroundImage).toMatch(/^linear-gradient\(180deg,/);
            backgrounds = [...style.backgroundImage.matchAll(/(rgb\([^)]+\)|#[\da-f]+)\s+\d+%/gi)]
              .map((match) => match[1]);
            expect(backgrounds).toHaveLength(2);
          }
          const brightness = style.filter.match(/^brightness\(([\d.]+)\)$/);
          expect(!style.filter || style.filter === 'none' || brightness).toBeTruthy();
          const filtered = (color) => [...color.slice(0, 3).map((channel) => (
            Math.min(1, channel * Number(brightness?.[1] ?? 1))
          )), color[3]];
          const opacity = Number(style.opacity || 1);
          for (const color of backgrounds) {
            const background = composite(computedColor(color), backdrop);
            const text = composite(computedColor(style.color), background);
            expect(contrastRatio(composite(filtered(text), backdrop, opacity), composite(filtered(background), backdrop, opacity)))
              .toBeGreaterThanOrEqual(4.5);
          }
        });
      }
    }
  });
}

describe('focus indicators in forced colors', () => {
  it.each(Object.keys(PALETTES))('keeps unclipped system-color outlines, including active buttons in %s', (name) => {
    const dom = new JSDOM(`<html data-theme="${name}"><head><style>${selectionCss}</style></head><body></body></html>`);
    try {
      const styleElement = dom.window.document.querySelector('style');
      const forcedRules = [...styleElement.sheet.cssRules]
        .filter((rule) => rule.media?.mediaText === '(forced-colors: active)')
        .flatMap((rule) => [...rule.cssRules]).map((rule) => rule.cssText).join('\n');
      styleElement.textContent = selectionCss + '\n' + forcedRules;
      for (const [parents, action] of selectionCases.filter(([parents, action]) => requiresFocusRing(parents, action))) {
        let container = dom.window.document.body;
        container.replaceChildren();
        for (const className of parents) {
          const parent = dom.window.document.createElement('div');
          parent.className = className;
          container.append(parent);
          container = parent;
        }
        const button = dom.window.document.createElement('button');
        button.className = action;
        for (const state of ['focus', 'focus-visible', 'hover', 'active']) button.setAttribute(`data-${state}`, '');
        container.append(button);
        const style = dom.window.getComputedStyle(button);
        expect(style.outlineStyle, action).toBe('solid');
        expect(parseFloat(style.outlineWidth), action).toBeGreaterThanOrEqual(2);
        expectUnclippedFocusRing(dom.window, button);
        const systemRule = [...styleElement.sheet.cssRules].filter((rule) => rule.selectorText
          && /^(highlight|canvastext)$/i.test(rule.style.outlineColor) && button.matches(rule.selectorText)).at(-1);
        expect(systemRule, action).toBeTruthy();
        const probe = dom.window.document.createElement('span');
        probe.style.outlineColor = systemRule.style.outlineColor;
        container.append(probe);
        expect(style.outlineColor, action).toBe(dom.window.getComputedStyle(probe).outlineColor);
      }
    } finally {
      dom.window.close();
    }
  });
});
