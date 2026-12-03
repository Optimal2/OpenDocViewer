// @vitest-environment jsdom
// File: src/utils/__tests__/pageEditRaster.test.js
/**
 * The shared page draw and the raster of an edited page for the multi-page print
 * (utils/pageEditRaster.js). jsdom has no 2D canvas, so the canvases are logging fakes: the tests
 * assert sizes, the order of the calls and which canvas is encoded.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawPageSurface, renderEditedPageBlob } from '../pageEditRaster.js';

const NEUTRAL = { brightness: 100, contrast: 100, grayscale: 0, invert: false };

/** @returns {{ canvas:Object, log:Array<Object> }} */
function fakeCanvas() {
  const log = [];
  const state = { width: 0, height: 0 };
  const ctx = {
    clearRect: (...args) => log.push({ op: 'clearRect', args }),
    fillRect: (...args) => log.push({ op: 'fillRect', args }),
    save: () => log.push({ op: 'save' }),
    restore: () => log.push({ op: 'restore' }),
    translate: (...args) => log.push({ op: 'translate', args }),
    rotate: (...args) => log.push({ op: 'rotate', args }),
    scale: (...args) => log.push({ op: 'scale', args }),
    setTransform: (...args) => log.push({ op: 'setTransform', args }),
    drawImage: (...args) => log.push({ op: 'drawImage', args }),
    set filter(value) { log.push({ op: 'filter', value }); },
    set fillStyle(value) { log.push({ op: 'fillStyle', value }); },
  };
  const canvas = {
    tagName: 'CANVAS',
    get width() { return state.width; },
    set width(value) { state.width = value; log.push({ op: 'width', value }); },
    get height() { return state.height; },
    set height(value) { state.height = value; log.push({ op: 'height', value }); },
    getContext: () => ctx,
    toBlob: (callback, type) => { log.push({ op: 'toBlob', type, size: [state.width, state.height] }); callback(new Blob(['png'], { type })); },
  };
  return { canvas, log };
}

describe('drawPageSurface', () => {
  const image = { naturalWidth: 1000, naturalHeight: 1400 };

  it('draws an upright page at its own size with the neutral filter', () => {
    const { canvas, log } = fakeCanvas();
    expect(drawPageSurface(canvas, image, { rotation: 0, imageProperties: NEUTRAL })).toEqual({ width: 1000, height: 1400 });
    expect(log.find((entry) => entry.op === 'filter').value).toBe('brightness(100%) contrast(100%)');
    expect(log.find((entry) => entry.op === 'drawImage').args).toEqual([image, -500, -700, 1000, 1400]);
  });

  it('swaps the canvas axes for a quarter turn and turns the context', () => {
    const { canvas, log } = fakeCanvas();
    expect(drawPageSurface(canvas, image, { rotation: 90, imageProperties: NEUTRAL })).toEqual({ width: 1400, height: 1000 });
    expect(log.find((entry) => entry.op === 'translate').args).toEqual([700, 500]);
    expect(log.find((entry) => entry.op === 'rotate').args[0]).toBeCloseTo(Math.PI / 2);
    // The page itself is still drawn in its own axes around the turned origin.
    expect(log.find((entry) => entry.op === 'drawImage').args).toEqual([image, -500, -700, 1000, 1400]);
  });

  it('sizes the canvas before it sets the filter, and sets the filter before it draws', () => {
    const { canvas, log } = fakeCanvas();
    drawPageSurface(canvas, image, { rotation: 180, imageProperties: { ...NEUTRAL, contrast: 150, invert: true } });
    const ops = log.map((entry) => entry.op);
    expect(ops.lastIndexOf('height')).toBeLessThan(ops.indexOf('filter'));
    expect(ops.indexOf('filter')).toBeLessThan(ops.indexOf('drawImage'));
    expect(log.find((entry) => entry.op === 'filter').value).toBe('brightness(100%) contrast(150%) invert(100%)');
  });

  it('uses the fallback size when the image reports none, and draws nothing without a canvas or image', () => {
    const { canvas } = fakeCanvas();
    expect(drawPageSurface(canvas, { naturalWidth: 0, naturalHeight: 0 }, { fallbackWidth: 300, fallbackHeight: 200 }))
      .toEqual({ width: 300, height: 200 });
    expect(drawPageSurface(null, image)).toBeNull();
    expect(drawPageSurface(canvas, null)).toBeNull();
  });
});

describe('renderEditedPageBlob', () => {
  /** @type {Array<{ canvas:Object, log:Array<Object> }>} */
  let created;
  let loadFails;

  beforeEach(() => {
    created = [];
    loadFails = false;
    const realCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag, ...rest) => {
      if (String(tag).toLowerCase() !== 'canvas') return realCreateElement(tag, ...rest);
      const fake = fakeCanvas();
      created.push(fake);
      return fake.canvas;
    });
    vi.stubGlobal('Image', class {
      constructor() { this.naturalWidth = 1000; this.naturalHeight = 1400; }
      set src(_value) { queueMicrotask(() => (loadFails ? this.onerror?.() : this.onload?.())); }
    });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('draws a quarter turn into the page surface and encodes it through the page-frame composition', async () => {
    const blob = await renderEditedPageBlob('blob:page', {
      transform: { scale: 1, dx: 0, dy: 0, rotation: 90 },
      image: { ...NEUTRAL, brightness: 120 },
    });
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('image/png');
    // One composed canvas besides the surface: every non-identity transform goes through the page
    // frame composition, as the active-page print does, so both give the same sheet.
    expect(created).toHaveLength(2);
    const [surface, composed] = created;
    expect(surface.log.find((entry) => entry.op === 'filter').value).toBe('brightness(120%) contrast(100%)');
    expect(composed.log.find((entry) => entry.op === 'toBlob')).toEqual({ op: 'toBlob', type: 'image/png', size: [1400, 1000] });
    expect(composed.log.find((entry) => entry.op === 'drawImage').args[0]).toBe(surface.canvas);
    expect(surface.log.some((entry) => entry.op === 'toBlob')).toBe(false);
  });

  it('encodes the surface directly for an image adjustment without any transform', async () => {
    await renderEditedPageBlob('blob:page', { transform: { scale: 1, dx: 0, dy: 0, rotation: 0 }, image: { ...NEUTRAL, invert: true } });
    expect(created).toHaveLength(1);
    expect(created[0].log.find((entry) => entry.op === 'toBlob').size).toEqual([1000, 1400]);
    expect(created[0].log.find((entry) => entry.op === 'filter').value).toBe('brightness(100%) contrast(100%) invert(100%)');
  });

  it('composes zoom, position and a fine angle inside the page frame, with the offsets in page pixels', async () => {
    await renderEditedPageBlob('blob:page', {
      transform: { scale: 1.5, dx: 40, dy: -20, rotation: 4.6 },
      image: NEUTRAL,
    }, { zoom: 0.5 });
    const composed = created[1];
    // The frame is the untransformed page: the composed canvas keeps the page's own size.
    expect(composed.log.find((entry) => entry.op === 'toBlob').size).toEqual([1000, 1400]);
    expect(composed.log.find((entry) => entry.op === 'scale').args).toEqual([1.5, 1.5]);
    // 40 and -20 CSS pixels at base zoom 0.5 are 80 and -40 page pixels.
    expect(composed.log.filter((entry) => entry.op === 'translate').map((entry) => entry.args)).toContainEqual([80, -40]);
    expect(composed.log.find((entry) => entry.op === 'rotate').args[0]).toBeCloseTo((4.6 * Math.PI) / 180);
  });

  it('frees its canvases after encoding', async () => {
    await renderEditedPageBlob('blob:page', { transform: { scale: 1, dx: 0, dy: 0, rotation: 180 }, image: NEUTRAL });
    created.forEach(({ canvas }) => expect([canvas.width, canvas.height]).toEqual([0, 0]));
  });

  it('rejects an unsafe source and a page image that does not load', async () => {
    await expect(renderEditedPageBlob('javascript:alert(1)', { transform: { rotation: 90 }, image: NEUTRAL })).rejects.toThrow(/Unsafe/);
    loadFails = true;
    await expect(renderEditedPageBlob('blob:page', { transform: { rotation: 90 }, image: NEUTRAL })).rejects.toThrow(/could not be loaded/);
  });
});
