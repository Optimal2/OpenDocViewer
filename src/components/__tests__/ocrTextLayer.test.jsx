// @vitest-environment jsdom
// File: src/components/__tests__/ocrTextLayer.test.jsx
/**
 * The OCR text layer is one transparent text flow in reading order: a line element per
 * recognised line whose line box reaches to the next line, inline words joined with no-break
 * spaces, each word shifted onto its image-pixel box, scaled to the stage like the page image
 * and rotated with it. It renders nothing without a `done` outcome, marks the words a selection
 * touches, and copy gives the text as it reads on the page. Where the browser enforces a minimum
 * font size that the smallest words fall under, the frame is laid out enlarged and scaled back,
 * so no font size is raised and no word drifts off its box.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import OcrTextLayer, { OCR_WORD_CURRENT_MATCH_CLASS, OCR_WORD_MATCH_CLASS, OCR_WORD_SELECTED_CLASS } from '../OcrTextLayer.jsx';
import {
  countCharacters, isOcrLayerSelection, layoutOcrLines, measureMinimumFontSize, measureWordWidth, ocrLayoutScale,
  ocrReadingOrder, ocrSelectionText, OCR_LAYOUT_SCALE_MAX, OCR_WORD_JOINER,
} from '../../utils/ocrTextLayout.js';
import { getMinimumFontSize, resetMinimumFontSizeCache } from '../../hooks/useMinimumFontSize.js';
import { canonicalTransformOrigin } from './cssValueSerialization.js';

const WORDS = [
  { text: 'Hej', confidence: 95, bbox: { x0: 100, y0: 200, x1: 400, y1: 300 } },
  { text: 'världen', confidence: 88, bbox: { x0: 500, y0: 200, x1: 1100, y1: 300 } },
  { text: '', confidence: 0, bbox: { x0: 0, y0: 0, x1: 10, y1: 10 } },
  { text: 'nobox', confidence: 50 },
  { text: 'flat', confidence: 50, bbox: { x0: 10, y0: 10, x1: 10, y1: 30 } },
];
const OUTCOME = { status: 'done', text: 'Hej världen', confidence: 91, words: WORDS, imageWidth: 2000, imageHeight: 3000 };
const TWO_LINES = [
  { text: 'Rad', bbox: { x0: 100, y0: 100, x1: 200, y1: 150 } },
  { text: 'ett', bbox: { x0: 220, y0: 105, x1: 300, y1: 150 } },
  { text: 'Rad', bbox: { x0: 100, y0: 200, x1: 200, y1: 250 } },
  { text: 'två', bbox: { x0: 220, y0: 200, x1: 300, y1: 250 } },
];
const TWO_LINES_OUTCOME = { ...OUTCOME, words: TWO_LINES, imageWidth: 1000, imageHeight: 1000 };

describe('layoutOcrLines', () => {
  it('scales boxes from image pixels to the frame and fits each word to its box with letter-spacing', () => {
    const measure = (text, fontSize) => text.length * fontSize * 0.5;
    const { top, lines } = layoutOcrLines(WORDS, 2000, 3000, 1000, 1500, measure);
    expect(top).toBe(100);
    expect(lines).toHaveLength(1);
    const [line] = lines;
    expect(line).toMatchObject({ top: 100, height: 50, fontSize: 50, lineHeight: 50 });
    expect(line.words).toHaveLength(2);
    // "Hej" measures 75 px at 50 px; 25 px after each of its three characters makes it 150 px.
    expect(line.words[0]).toEqual({ index: 0, text: 'Hej', left: 50, top: 100, width: 150, height: 50, fontSize: 50, letterSpacing: 25, shiftX: 50, shiftY: 0, gapShiftX: 0, gapLetterSpacing: 0 });
    // The no-break space before "världen" follows the first word (150 px) in the flow and is
    // shifted to the first box's right edge (200), 50 px wide like the gap: 25 px of its own and
    // 25 px of spacing. "världen" then follows it at 200 in the flow; its box starts at 250.
    expect(line.words[1]).toMatchObject({ text: 'världen', left: 250, width: 300, shiftX: 50, shiftY: 0, gapShiftX: 50, gapLetterSpacing: 25 });
    expect(line.words[1].letterSpacing).toBeCloseTo((300 - 7 * 25) / 7);
    expect(75 + line.words[0].letterSpacing * 3).toBe(150);
  });

  it('groups words into lines and gives each line box the distance to the next line', () => {
    const { top, lines } = layoutOcrLines(TWO_LINES, 1000, 1000, 1000, 1000, () => 10);
    expect(lines.map((line) => line.words.map((word) => word.text))).toEqual([['Rad', 'ett'], ['Rad', 'två']]);
    // The flow starts at line 1 (100); line 1's box reaches to line 2 (100 px), so line 2 lands
    // on its top (200) by stacking; the last line box is as tall as the line.
    expect(top).toBe(100);
    expect(lines[0]).toMatchObject({ top: 100, height: 50, lineHeight: 100 });
    expect(lines[1]).toMatchObject({ top: 200, height: 50, lineHeight: 50 });
    // "ett" starts 5 px below the top of its line.
    expect(lines[0].words[1]).toMatchObject({ top: 105, height: 45, fontSize: 45, shiftY: 5 });
    // Natural flow: "Rad" (10 + 30 × 3 = 100), then the gap shifted to 200 and 20 px wide (10 of
    // its own, 10 of spacing), then "ett" at 120; its box is at 220.
    expect(lines[0].words[0].shiftX).toBe(100);
    expect(lines[0].words[1]).toMatchObject({ gapShiftX: 100, gapLetterSpacing: 10, shiftX: 100 });
  });

  it('starts a new line where the next word lies above the current line, not only below it', () => {
    // A PDF's own text drawn footer first, or the next column's first line after the last line
    // of the previous one: the word above is a line of its own, not part of the lower line.
    const words = [
      { text: 'Sidfot', bbox: { x0: 100, y0: 900, x1: 200, y1: 920 } },
      { text: 'Rubrik', bbox: { x0: 100, y0: 100, x1: 200, y1: 150 } },
      { text: 'ett', bbox: { x0: 220, y0: 105, x1: 300, y1: 150 } },
      { text: 'Kolumn', bbox: { x0: 100, y0: 200, x1: 200, y1: 250 } },
      { text: 'två', bbox: { x0: 500, y0: 100, x1: 600, y1: 150 } },
    ];
    expect(ocrReadingOrder(words).map((line) => line.map((word) => word.text))).toEqual([['Sidfot'], ['Rubrik', 'ett'], ['Kolumn'], ['två']]);
    const { lines } = layoutOcrLines(words, 1000, 1000, 1000, 1000, () => 10);
    expect(lines.map((line) => line.top)).toEqual([900, 100, 200, 100]);
  });

  it('gives the no-break space no width when the boxes touch or overlap', () => {
    const words = [
      { text: 'ab', bbox: { x0: 0, y0: 0, x1: 100, y1: 50 } },
      { text: 'cd', bbox: { x0: 90, y0: 0, x1: 200, y1: 50 } },
    ];
    const { lines } = layoutOcrLines(words, 1000, 1000, 1000, 1000, () => 10);
    // The gap advances by nothing (10 px of its own, -10 px of spacing) and sits at 100.
    expect(lines[0].words[1]).toMatchObject({ gapShiftX: 0, gapLetterSpacing: -10, shiftX: -10 });
  });

  it('keeps a line box at least as tall as its line when the next line starts above it', () => {
    // "över" lies above "under", so it is a line of its own (words out of reading order), and
    // that line starts above the line before it.
    const words = [
      { text: 'först', bbox: { x0: 0, y0: 100, x1: 100, y1: 150 } },
      { text: 'under', bbox: { x0: 0, y0: 500, x1: 100, y1: 550 } },
      { text: 'över', bbox: { x0: 200, y0: 90, x1: 300, y1: 140 } },
    ];
    const { lines } = layoutOcrLines(words, 1000, 1000, 1000, 1000, () => 10);
    expect(lines.map((line) => line.top)).toEqual([100, 500, 90]);
    // Line 1 reaches down to line 2; the distance from line 2 to line 3 is negative, so line 2
    // keeps its own height; the last line's box is its own height. Line 3's box lands at 550 by
    // stacking, and its word is shifted from there onto its own box.
    expect(lines.map((line) => line.lineHeight)).toEqual([400, 50, 50]);
    expect(lines.map((line) => line.stackedTop)).toEqual([100, 500, 550]);
    expect(lines[2].words.map((word) => word.shiftY)).toEqual([-460]);
  });

  it('shifts the words of overlapping lines from the box they land in onto their own places', () => {
    const words = [
      { text: 'a', bbox: { x0: 0, y0: 100, x1: 50, y1: 160 } },
      { text: 'b', bbox: { x0: 0, y0: 140, x1: 50, y1: 200 } },
      { text: 'c', bbox: { x0: 0, y0: 180, x1: 50, y1: 240 } },
    ];
    const { lines } = layoutOcrLines(words, 1000, 1000, 1000, 1000, () => 10);
    expect(lines.map((line) => line.lineHeight)).toEqual([60, 60, 60]);
    expect(lines.map((line) => line.stackedTop)).toEqual([100, 160, 220]);
    expect(lines.map((line) => line.words[0].shiftY)).toEqual([0, -20, -40]);
  });

  it('never tightens letter-spacing below -0.4 em for a box narrower than its text', () => {
    const { lines } = layoutOcrLines([{ text: 'abcdefghij', bbox: { x0: 0, y0: 0, x1: 100, y1: 50 } }], 100, 50, 100, 50, () => 1000);
    expect(lines[0].words[0].letterSpacing).toBe(-20);
  });

  it('counts typographic characters, not code points, for the letter-spacing', () => {
    expect(countCharacters('Hej')).toBe(3);
    expect(countCharacters('éx')).toBe(2);
    expect(countCharacters('\u{1F600}x')).toBe(2);
    const { lines } = layoutOcrLines([{ text: 'éx', bbox: { x0: 0, y0: 0, x1: 100, y1: 50 } }], 100, 50, 100, 50, () => 40);
    expect(lines[0].words[0].letterSpacing).toBe(30);
  });

  it('returns nothing for an empty image or frame', () => {
    expect(layoutOcrLines(WORDS, 0, 3000, 1000, 1500)).toEqual({ top: 0, lines: [] });
    expect(layoutOcrLines(WORDS, 2000, 3000, 0, 1500)).toEqual({ top: 0, lines: [] });
    expect(layoutOcrLines(null, 2000, 3000, 1000, 1500)).toEqual({ top: 0, lines: [] });
  });

  it('estimates the width without a canvas context (jsdom) and never returns zero', () => {
    expect(measureWordWidth('abc', 20)).toBeGreaterThan(0);
    expect(measureWordWidth('', 20)).toBe(1);
  });
});

describe('ocrSelectionText and isOcrLayerSelection', () => {
  let host;
  let outside;

  beforeEach(() => {
    host = document.createElement('div');
    host.className = 'ocr-text-layer';
    host.innerHTML = '<div class="ocr-text-layer-flow">'
      + `<span class="ocr-text-layer-line"><span class="ocr-text-layer-word">Hej</span>${OCR_WORD_JOINER}<span class="ocr-text-layer-word">världen</span></span>`
      + ' '
      + `<span class="ocr-text-layer-line"><span class="ocr-text-layer-word">Rad</span>${OCR_WORD_JOINER}<span class="ocr-text-layer-word">två</span></span>`
      + '</div>';
    outside = document.createElement('p');
    outside.textContent = 'utanför';
    document.body.append(host, outside);
  });

  afterEach(() => {
    window.getSelection().removeAllRanges();
    host.remove();
    outside.remove();
  });

  function select(startNode, startOffset, endNode, endOffset) {
    const range = document.createRange();
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    return selection;
  }

  it('reads lines as lines and words as words', () => {
    const selection = select(host, 0, host, 1);
    expect(isOcrLayerSelection(selection)).toBe(true);
    expect(ocrSelectionText(selection)).toBe('Hej världen\nRad två');
  });

  it('keeps a partial selection across lines to the selected text', () => {
    const words = host.querySelectorAll('.ocr-text-layer-word');
    const selection = select(words[1].firstChild, 3, words[2].firstChild, 2);
    expect(ocrSelectionText(selection)).toBe('lden\nRa');
  });

  it('returns the selection text itself inside one word, and nothing for an empty selection', () => {
    const word = host.querySelector('.ocr-text-layer-word');
    expect(ocrSelectionText(select(word.firstChild, 1, word.firstChild, 3))).toBe('ej');
    window.getSelection().removeAllRanges();
    expect(ocrSelectionText(window.getSelection())).toBe('');
    expect(isOcrLayerSelection(window.getSelection())).toBe(false);
    expect(ocrSelectionText(null)).toBe('');
    expect(isOcrLayerSelection(null)).toBe(false);
  });

  it('does not treat a selection that reaches outside the layer as a layer selection', () => {
    const word = host.querySelector('.ocr-text-layer-word');
    expect(isOcrLayerSelection(select(word.firstChild, 0, outside.firstChild, 3))).toBe(false);
    expect(isOcrLayerSelection(select(outside.firstChild, 0, word.firstChild, 2))).toBe(false);
  });
});

describe('OcrTextLayer', () => {
  let root;
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    window.getSelection().removeAllRanges();
    await act(async () => { root.unmount(); });
    container.remove();
  });

  async function render(props) {
    await act(async () => {
      root.render(createElement(OcrTextLayer, { outcome: OUTCOME, renderWidth: 1000, renderHeight: 1500, zoom: 1, label: 'Tolkad text, sida 1', pageNumber: 1, ...props }));
    });
  }

  function selectAll(element) {
    const range = document.createRange();
    range.selectNodeContents(element);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
  }

  it('renders one text flow with a line element and inline words shifted onto the scaled boxes, with the stage size and zoom of the image', async () => {
    await render({ zoom: 1.5 });
    const layer = container.querySelector('.ocr-text-layer');
    expect(layer).not.toBeNull();
    expect(layer.getAttribute('data-odv-ocr')).toBe('text-layer');
    expect(layer.getAttribute('role')).toBe('group');
    expect(layer.getAttribute('aria-label')).toBe('Tolkad text, sida 1');
    expect(layer.getAttribute('data-page-number')).toBe('1');
    expect(layer.style.width).toBe('1000px');
    expect(layer.style.height).toBe('1500px');
    expect(layer.style.transform).toBe('scale(1.5)');
    expect(layer.style.transformOrigin).toBe(canonicalTransformOrigin('top left'));

    const frame = layer.querySelector('.ocr-text-layer-frame');
    expect(frame.style.left).toBe('0px');
    expect(frame.style.width).toBe('1000px');
    expect(frame.style.transform).toBe('');

    const flow = frame.querySelector('.ocr-text-layer-flow');
    expect(flow.style.top).toBe('100px');
    const lines = [...flow.querySelectorAll('.ocr-text-layer-line')];
    expect(lines).toHaveLength(1);
    expect(lines[0].style.fontSize).toBe('50px');
    expect(lines[0].style.lineHeight).toBe('50px');

    const words = [...lines[0].querySelectorAll('.ocr-text-layer-word')];
    expect(words.map((span) => span.textContent)).toEqual(['Hej', 'världen']);
    expect(words[0].style.left).toBe('50px');
    expect(words[0].style.top).toBe('0px');
    expect(words[0].style.fontSize).toBe('50px');
    // Measured text width plus the spacing after each of the three characters is the 150 px box.
    const letterSpacing = parseFloat(words[0].style.letterSpacing);
    expect(measureWordWidth('Hej', 50) + letterSpacing * 3).toBeCloseTo(150, 3);
    // The words of a line are joined with no-break spaces: one flow, one line, no wrap inside.
    // The space is its own element, shifted into the gap between the boxes.
    expect(layer.textContent).toBe(`Hej${OCR_WORD_JOINER}världen`);
    const gaps = [...lines[0].querySelectorAll('.ocr-text-layer-gap')];
    expect(gaps).toHaveLength(1);
    expect(gaps[0].textContent).toBe(OCR_WORD_JOINER);
    // Shifted from its natural place after "Hej" (150) to the box's right edge (200).
    expect(gaps[0].style.left).toBe('50px');
    expect(gaps[0].nextElementSibling).toBe(words[1]);
  });

  it('separates lines with ordinary spaces and gives each line box the distance to the next line', async () => {
    await render({ outcome: TWO_LINES_OUTCOME, renderWidth: 1000, renderHeight: 1000 });
    const layer = container.querySelector('.ocr-text-layer');
    expect(layer.textContent).toBe(`Rad${OCR_WORD_JOINER}ett Rad${OCR_WORD_JOINER}två`);
    expect(layer.querySelector('.ocr-text-layer-flow').style.top).toBe('100px');
    const lines = [...layer.querySelectorAll('.ocr-text-layer-line')];
    expect(lines.map((line) => line.style.lineHeight)).toEqual(['100px', '50px']);
    expect(lines.map((line) => line.style.top)).toEqual(['', '']);
  });

  it('marks the words the selection touches, and only those', async () => {
    await render({ outcome: TWO_LINES_OUTCOME, renderWidth: 1000, renderHeight: 1000 });
    const words = [...container.querySelectorAll('.ocr-text-layer-word')];
    const range = document.createRange();
    range.setStart(words[1].firstChild, 1);
    range.setEnd(words[2].firstChild, 2);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    await act(async () => { document.dispatchEvent(new Event('selectionchange')); });
    expect(words.map((word) => word.classList.contains(OCR_WORD_SELECTED_CLASS))).toEqual([false, true, true, false]);
    // A selection that ends exactly where a word starts does not cover that word.
    const edge = document.createRange();
    edge.setStart(words[1].firstChild, 0);
    edge.setEnd(words[2].firstChild, 0);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(edge);
    await act(async () => { document.dispatchEvent(new Event('selectionchange')); });
    expect(words.map((word) => word.classList.contains(OCR_WORD_SELECTED_CLASS))).toEqual([false, true, false, false]);
    window.getSelection().removeAllRanges();
    await act(async () => { document.dispatchEvent(new Event('selectionchange')); });
    expect(words.map((word) => word.classList.contains(OCR_WORD_SELECTED_CLASS))).toEqual([false, false, false, false]);
  });

  it('copies the selected text as it reads on the page', async () => {
    await render({ outcome: TWO_LINES_OUTCOME, renderWidth: 1000, renderHeight: 1000 });
    const layer = container.querySelector('.ocr-text-layer');
    selectAll(layer.querySelector('.ocr-text-layer-flow'));
    const setData = vi.fn();
    const event = new Event('copy', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { setData } });
    await act(async () => { layer.querySelector('.ocr-text-layer-word').dispatchEvent(event); });
    expect(setData).toHaveBeenCalledWith('text/plain', 'Rad ett\nRad två');
    expect(event.defaultPrevented).toBe(true);
  });

  it('leaves a copy of a selection that reaches outside the layer to the browser', async () => {
    await render({ outcome: TWO_LINES_OUTCOME, renderWidth: 1000, renderHeight: 1000 });
    const outside = document.createElement('p');
    outside.textContent = 'utanför';
    document.body.appendChild(outside);
    const word = container.querySelector('.ocr-text-layer-word');
    const range = document.createRange();
    range.setStart(word.firstChild, 0);
    range.setEnd(outside.firstChild, 3);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    const setData = vi.fn();
    const event = new Event('copy', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { setData } });
    await act(async () => { word.dispatchEvent(event); });
    expect(setData).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
    outside.remove();
  });

  it('keeps a double-click on a word from reaching the viewport (fit-mode toggle), but lets other clicks through', async () => {
    const seen = [];
    await act(async () => {
      root.render(createElement('div', { onDoubleClick: () => seen.push('viewport') },
        createElement(OcrTextLayer, { outcome: OUTCOME, renderWidth: 1000, renderHeight: 1500, zoom: 1, label: 'x', pageNumber: 1 })));
    });
    const word = container.querySelector('.ocr-text-layer-word');
    await act(async () => { word.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); });
    expect(seen).toEqual([]);
    const frame = container.querySelector('.ocr-text-layer-frame');
    await act(async () => { frame.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); });
    expect(seen).toEqual(['viewport']);
  });

  it.each([
    [180, { width: '1000px', height: '1500px', left: '0px', top: '0px', transform: 'rotate(180deg)' }],
    [270, { width: '1000px', height: '1500px', left: '250px', top: '-250px', transform: 'rotate(270deg)' }],
    [-90, { width: '1000px', height: '1500px', left: '250px', top: '-250px', transform: 'rotate(270deg)' }],
  ])('rotates the frame for %s degrees', async (rotation, expected) => {
    const swap = Math.abs(rotation) % 180 === 90;
    await render({ renderWidth: swap ? 1500 : 1000, renderHeight: swap ? 1000 : 1500, rotation });
    const frame = container.querySelector('.ocr-text-layer-frame');
    for (const [property, value] of Object.entries(expected)) expect(frame.style[property]).toBe(value);
  });

  it('rotates the frame about the stage centre like the canvas for a rotated page', async () => {
    // The stage is the rotated page: 1500 wide, 1000 high for a 2000x3000 image turned 90°.
    await render({ renderWidth: 1500, renderHeight: 1000, rotation: 90 });
    const frame = container.querySelector('.ocr-text-layer-frame');
    expect(frame.style.width).toBe('1000px');
    expect(frame.style.height).toBe('1500px');
    expect(frame.style.left).toBe('250px');
    expect(frame.style.top).toBe('-250px');
    expect(frame.style.transform).toBe('rotate(90deg)');
    // The flow is laid out in the unrotated frame; it and its first word keep their place.
    expect(container.querySelector('.ocr-text-layer-flow').style.top).toBe('100px');
    expect(container.querySelector('.ocr-text-layer-word').style.left).toBe('50px');
  });

  it.each([
    ['no outcome', { outcome: null }],
    ['a queued page', { outcome: { status: 'queued' } }],
    ['a skipped page', { outcome: { status: 'skipped', reason: 'text-layer' } }],
    ['an outcome without image size', { outcome: { ...OUTCOME, imageWidth: 0 } }],
    ['a stage without size', { renderWidth: 0 }],
  ])('renders nothing for %s', async (_label, props) => {
    await render(props);
    expect(container.querySelector('.ocr-text-layer')).toBeNull();
    expect(container.innerHTML).toBe('');
  });

  it('marks a layer whose copy had ruling lines removed, and only that one', async () => {
    await render({ outcome: { ...OUTCOME, rulingLinePixels: 1234 } });
    expect(container.querySelector('.ocr-text-layer').getAttribute('data-ruling-lines-removed')).toBe('true');
    // Geometry is the same: the copy had the page image's size.
    expect(container.querySelector('.ocr-text-layer-word').style.left).toBe('50px');
    await render({ outcome: { ...OUTCOME, rulingLinePixels: 0 } });
    expect(container.querySelector('.ocr-text-layer').hasAttribute('data-ruling-lines-removed')).toBe(false);
    await render({ outcome: OUTCOME });
    expect(container.querySelector('.ocr-text-layer').hasAttribute('data-ruling-lines-removed')).toBe(false);
  });

  it('names the source of the words: the engine, or a PDF page\'s own text laid out the same way', async () => {
    await render({ outcome: OUTCOME });
    expect(container.querySelector('.ocr-text-layer').getAttribute('data-ocr-source')).toBe('recognition');
    // A PDF page's own text: the boxes are in PDF points of the base viewport instead of
    // pixels, scaled onto the stage by the same proportion.
    const pdfText = { ...OUTCOME, source: 'pdf-text', words: [{ text: 'Egen', confidence: 100, bbox: { x0: 59.528, y0: 60, x1: 119.056, y1: 90 } }], imageWidth: 595.28, imageHeight: 841.89 };
    await render({ outcome: pdfText, renderWidth: 1000, renderHeight: 1414.3 });
    const layer = container.querySelector('.ocr-text-layer');
    expect(layer.getAttribute('data-ocr-source')).toBe('pdf-text');
    expect(layer.getAttribute('data-odv-ocr')).toBe('text-layer');
    // No language guessed: no lang attribute; a guessed one is the text flow's lang (not the
    // labelled layer's, whose name stays in the UI language).
    expect(layer.querySelector('.ocr-text-layer-flow').hasAttribute('lang')).toBe(false);
    await render({ outcome: { ...pdfText, language: 'sv' }, renderWidth: 1000, renderHeight: 1414.3 });
    expect(container.querySelector('.ocr-text-layer-flow').getAttribute('lang')).toBe('sv');
    expect(container.querySelector('.ocr-text-layer').hasAttribute('lang')).toBe(false);
    expect(layer.querySelector('.ocr-text-layer-word').textContent).toBe('Egen');
    expect(layer.querySelector('.ocr-text-layer-word').style.left).toBe('100px');
  });

  it('renders an empty layer for a page recognised without words', async () => {
    await render({ outcome: { ...OUTCOME, words: [], text: '' } });
    const layer = container.querySelector('.ocr-text-layer');
    expect(layer).not.toBeNull();
    expect(layer.querySelectorAll('.ocr-text-layer-word')).toHaveLength(0);
    expect(layer.querySelector('.ocr-text-layer-flow').textContent).toBe('');
  });
});

describe('OcrTextLayer search marks', () => {
  let container;
  let root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = (props) => act(() => {
    root.render(createElement(OcrTextLayer, {
      outcome: TWO_LINES_OUTCOME, renderWidth: 1000, renderHeight: 1000, zoom: 1, label: 'Layer', pageNumber: 1, pageKey: 'p1', ...props,
    }));
  });
  const words = () => Array.from(container.querySelectorAll('.ocr-text-layer-word'));
  const marked = (className) => words().filter((word) => word.classList.contains(className)).map((word) => word.textContent);

  it('renders each word with its index in the outcome', () => {
    render({});
    expect(words().map((word) => word.getAttribute('data-word-index'))).toEqual(['0', '1', '2', '3']);
    expect(marked(OCR_WORD_MATCH_CLASS)).toEqual([]);
  });

  it('marks the words of every match, the current match on this page as such, and scrolls it into view', () => {
    const scrolled = [];
    Element.prototype.scrollIntoView = function scrollIntoView(options) { scrolled.push([this.textContent, options]); };
    render({ search: { term: 'rad', current: { pageKey: 'p1', ordinal: 1 } } });
    expect(marked(OCR_WORD_MATCH_CLASS)).toEqual(['Rad']);
    expect(marked(OCR_WORD_CURRENT_MATCH_CLASS)).toEqual(['Rad']);
    expect(words()[0].classList.contains(OCR_WORD_MATCH_CLASS)).toBe(true);
    expect(words()[2].classList.contains(OCR_WORD_CURRENT_MATCH_CLASS)).toBe(true);
    expect(scrolled).toEqual([['Rad', { block: 'center', inline: 'center' }]]);
    delete Element.prototype.scrollIntoView;
  });

  it('a phrase across the line break marks the words it reaches into; another page\'s current match is only a match here', () => {
    render({ search: { term: 'ett rad', current: { pageKey: 'other', ordinal: 0 } } });
    expect(marked(OCR_WORD_MATCH_CLASS)).toEqual(['ett', 'Rad']);
    expect(marked(OCR_WORD_CURRENT_MATCH_CLASS)).toEqual([]);
  });

  it('a search limited to one page marks that page only', () => {
    render({ search: { term: 'rad', current: null, onlyPageKey: 'other' } });
    expect(marked(OCR_WORD_MATCH_CLASS)).toEqual([]);
    expect(marked(OCR_WORD_CURRENT_MATCH_CLASS)).toEqual([]);
    render({ search: { term: 'rad', current: { pageKey: 'p1', ordinal: 0 }, onlyPageKey: 'p1' } });
    expect(marked(OCR_WORD_MATCH_CLASS)).toEqual(['Rad']);
    expect(marked(OCR_WORD_CURRENT_MATCH_CLASS)).toEqual(['Rad']);
  });

  it('no term or a closed search marks nothing', () => {
    render({ search: { term: '', current: null } });
    expect(marked(OCR_WORD_MATCH_CLASS)).toEqual([]);
    render({ search: null });
    expect(marked(OCR_WORD_MATCH_CLASS)).toEqual([]);
  });
});

/**
 * A browser's layout of a one-line probe: as tall as its font size, raised to what the browser
 * enforces. `effective(size)` is the size the browser lays a font size out at.
 */
function fakeProbeLayout(effective) {
  return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function probeBox() {
    const height = effective(parseFloat(this.style.fontSize) || 0);
    return { x: 0, y: 0, left: 0, top: 0, right: 10, bottom: height, width: 10, height };
  });
}
/** The user's "minimum font size" setting: every size below it is raised to it. */
const hardMinimum = (minimum) => (size) => Math.max(size, minimum);
/** Chromium zoomed out: a size of 6 px or more is not drawn below 6 px on screen. */
const zoomedOut = (zoom) => (size) => (size >= 6 ? Math.max(size, 6 / zoom) : size);
const noMinimum = (size) => size;

describe('measureMinimumFontSize', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('is 0 where the browser lays a font size out as asked, and where nothing is laid out at all', () => {
    // jsdom has no layout: every box is 0 high.
    expect(measureMinimumFontSize()).toBe(0);
    fakeProbeLayout(noMinimum);
    expect(measureMinimumFontSize()).toBe(0);
    expect(measureMinimumFontSize(null)).toBe(0);
    expect(measureMinimumFontSize({})).toBe(0);
  });

  it('finds the minimum font size the user has set', () => {
    fakeProbeLayout(hardMinimum(12));
    expect(measureMinimumFontSize()).toBe(12);
  });

  it('finds the minimum a zoomed-out Chromium applies from 6 px up, which a 1 px probe alone would miss', () => {
    fakeProbeLayout(zoomedOut(0.5));
    expect(measureMinimumFontSize()).toBe(12);
    vi.restoreAllMocks();
    fakeProbeLayout(zoomedOut(0.9));
    expect(measureMinimumFontSize()).toBeCloseTo(6 / 0.9, 6);
  });

  it('leaves no probe behind, hides it, and survives a document that refuses it', () => {
    const before = document.body.childElementCount;
    const seen = [];
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function probeBox() {
      seen.push({ inBody: this.parentNode === document.body, hidden: this.style.visibility, ariaHidden: this.getAttribute('aria-hidden'), size: this.style.fontSize });
      return { height: 14 };
    });
    expect(measureMinimumFontSize()).toBe(14);
    expect(seen).toEqual([
      { inBody: true, hidden: 'hidden', ariaHidden: 'true', size: '1px' },
      { inBody: true, hidden: 'hidden', ariaHidden: 'true', size: '6px' },
    ]);
    expect(document.body.childElementCount).toBe(before);
    vi.restoreAllMocks();
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => { throw new Error('no layout'); });
    expect(measureMinimumFontSize()).toBe(0);
    expect(document.body.childElementCount).toBe(before);
  });
});

describe('ocrLayoutScale', () => {
  // The words of TWO_LINES are 45 or 50 image px high.
  it('is 1 without a minimum, and when every word is at least as tall as the minimum', () => {
    expect(ocrLayoutScale(TWO_LINES, 1000, 1000, 0)).toBe(1);
    expect(ocrLayoutScale(TWO_LINES, 1000, 1000, 12)).toBe(1);
    expect(ocrLayoutScale(TWO_LINES, 1000, 1000, 45)).toBe(1);
    expect(ocrLayoutScale(TWO_LINES, 1000, 1000, NaN)).toBe(1);
  });

  it('enlarges the layout until the lowest word reaches the minimum, rounded up', () => {
    // On a 200 px high frame the lowest word (45 image px) is 9 px: 12 / 9 = 1.333..., up to 1.34.
    expect(ocrLayoutScale(TWO_LINES, 1000, 200, 12)).toBe(1.34);
    expect(9 * ocrLayoutScale(TWO_LINES, 1000, 200, 12)).toBeGreaterThanOrEqual(12);
    expect(ocrLayoutScale(TWO_LINES, 1000, 100, 9)).toBe(2);
  });

  it('counts only the words that are laid out, and never goes above its bound', () => {
    // WORDS holds a word without text, one without a box and one with an empty box: ignored.
    // Its two laid-out words are 100 image px high, 50 px on a 1500 px high frame.
    expect(ocrLayoutScale(WORDS, 3000, 1500, 25)).toBe(1);
    expect(ocrLayoutScale(WORDS, 3000, 1500, 100)).toBe(2);
    const speck = [{ text: '.', bbox: { x0: 0, y0: 0, x1: 2, y1: 1 } }];
    expect(ocrLayoutScale(speck, 1000, 100, 24)).toBe(OCR_LAYOUT_SCALE_MAX);
  });

  it('is 1 for an empty page, an empty image or an empty frame', () => {
    expect(ocrLayoutScale([], 1000, 1000, 12)).toBe(1);
    expect(ocrLayoutScale(null, 1000, 1000, 12)).toBe(1);
    expect(ocrLayoutScale(TWO_LINES, 0, 1000, 12)).toBe(1);
    expect(ocrLayoutScale(TWO_LINES, 1000, 0, 12)).toBe(1);
  });
});

describe('OcrTextLayer under a minimum font size', () => {
  let root;
  let container;
  let ratio;

  beforeEach(() => {
    ratio = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    resetMinimumFontSizeCache();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => { root.unmount(); });
    container.remove();
    vi.restoreAllMocks();
    resetMinimumFontSizeCache();
    if (ratio) Object.defineProperty(window, 'devicePixelRatio', ratio);
    else delete window.devicePixelRatio;
  });

  // The words of OUTCOME are 100 image px high: 5 px on a 150 px high stage.
  async function render(props) {
    await act(async () => {
      root.render(createElement(OcrTextLayer, { outcome: OUTCOME, renderWidth: 100, renderHeight: 150, zoom: 2, label: 'Tolkad text, sida 1', pageNumber: 1, ...props }));
    });
  }

  it('lays the frame out as large as the page when the browser enforces no minimum', async () => {
    fakeProbeLayout(noMinimum);
    await render();
    const frame = container.querySelector('.ocr-text-layer-frame');
    expect(frame.hasAttribute('data-layout-scale')).toBe(false);
    expect(frame.style.getPropertyValue('--ocr-layout-scale')).toBe('');
    expect(frame.style.width).toBe('100px');
    expect(frame.style.height).toBe('150px');
    expect(frame.style.left).toBe('0px');
    expect(frame.style.transform).toBe('');
    expect(container.querySelector('.ocr-text-layer-word').style.fontSize).toBe('5px');
  });

  it('lays the frame out enlarged, centred on the stage and scaled back, so no word is below the minimum', async () => {
    fakeProbeLayout(hardMinimum(12));
    await render();
    const layer = container.querySelector('.ocr-text-layer');
    // The stage and its zoom are the image's, as before.
    expect(layer.style.width).toBe('100px');
    expect(layer.style.height).toBe('150px');
    expect(layer.style.transform).toBe('scale(2)');
    const frame = layer.querySelector('.ocr-text-layer-frame');
    // 12 / 5 = 2.4 times as large, and back by 1 / 2.4 about its centre.
    expect(frame.getAttribute('data-layout-scale')).toBe('2.4');
    // For the stylesheet: the current match's outline is multiplied by it, to stay 2 px on screen.
    expect(frame.style.getPropertyValue('--ocr-layout-scale')).toBe('2.4');
    expect(parseFloat(frame.style.width)).toBeCloseTo(240, 6);
    expect(parseFloat(frame.style.height)).toBeCloseTo(360, 6);
    expect(parseFloat(frame.style.left)).toBeCloseTo(-70, 6);
    expect(parseFloat(frame.style.top)).toBeCloseTo(-105, 6);
    // jsdom writes the factor with six digits; a browser keeps what it was given.
    expect(frame.style.transform).toMatch(/^scale\([\d.]+\)$/);
    expect(parseFloat(frame.style.transform.slice('scale('.length))).toBeCloseTo(1 / 2.4, 5);
    expect(frame.style.transformOrigin).toBe(canonicalTransformOrigin('center center'));
    for (const word of container.querySelectorAll('.ocr-text-layer-word')) {
      expect(parseFloat(word.style.fontSize)).toBeGreaterThanOrEqual(12);
    }
    // The words' places are the same, in the enlarged frame's own units: "Hej" starts at
    // 100 / 2000 of the width (5 px on the stage, 12 px in the frame).
    expect(parseFloat(container.querySelector('.ocr-text-layer-word').style.left)).toBeCloseTo(12, 6);
    expect(parseFloat(container.querySelector('.ocr-text-layer-flow').style.top)).toBeCloseTo(24, 6);
  });

  it('turns the enlarged frame with the page', async () => {
    fakeProbeLayout(hardMinimum(12));
    await render({ rotation: 90 });
    const frame = container.querySelector('.ocr-text-layer-frame');
    // A quarter turn swaps the stage's sides: the frame is the unturned page, 150 by 100, and
    // its words are 100 / 3000 of 100 px high.
    expect(frame.getAttribute('data-layout-scale')).toBe('3.6');
    expect(frame.style.transform).toMatch(/^rotate\(90deg\) scale\([\d.]+\)$/);
    expect(parseFloat(frame.style.transform.slice('rotate(90deg) scale('.length))).toBeCloseTo(1 / 3.6, 5);
    expect(parseFloat(frame.style.width)).toBeCloseTo(540, 6);
    expect(parseFloat(frame.style.left)).toBeCloseTo((100 - 540) / 2, 6);
  });

  it('measures once per device pixel ratio, and again when a zoom changes it', async () => {
    const layout = fakeProbeLayout(noMinimum);
    await render();
    expect(container.querySelector('.ocr-text-layer-frame').hasAttribute('data-layout-scale')).toBe(false);
    const probes = layout.mock.calls.length;
    expect(getMinimumFontSize()).toBe(0);
    expect(layout.mock.calls.length).toBe(probes);

    // The user zooms the page out to 50 %: the ratio halves and the window is resized.
    layout.mockRestore();
    const zoomed = fakeProbeLayout(zoomedOut(0.5));
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 0.5 });
    await act(async () => { window.dispatchEvent(new Event('resize')); });
    expect(container.querySelector('.ocr-text-layer-frame').getAttribute('data-layout-scale')).toBe('2.4');
    // A resize that changes nothing measures nothing.
    const after = zoomed.mock.calls.length;
    await act(async () => { window.dispatchEvent(new Event('resize')); });
    expect(zoomed.mock.calls.length).toBe(after);
  });
});
