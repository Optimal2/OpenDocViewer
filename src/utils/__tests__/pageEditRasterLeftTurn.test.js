// @vitest-environment jsdom
// File: src/utils/__tests__/pageEditRasterLeftTurn.test.js
/**
 * The shared page draw (utils/pageEditRaster.js) for a page turned a quarter to the left: the canvas
 * takes the turned page's proportions, as it does for a quarter to the right.
 */
import { expect, it } from 'vitest';
import { drawPageSurface } from '../pageEditRaster.js';

it('swaps the canvas axes for a quarter turn to the left', () => {
  const calls = {};
  const record = (name) => (...args) => { calls[name] = args; };
  const context = Object.fromEntries(['clearRect', 'save', 'restore', 'translate', 'rotate', 'drawImage']
    .map((name) => [name, record(name)]));
  const canvas = { width: 0, height: 0, getContext: () => context };
  const image = { naturalWidth: 1000, naturalHeight: 1400 };

  expect(drawPageSurface(canvas, image, { rotation: 270 })).toEqual({ width: 1400, height: 1000 });
  expect([canvas.width, canvas.height]).toEqual([1400, 1000]);
  expect(calls.translate).toEqual([700, 500]);
  expect(calls.rotate[0]).toBeCloseTo((3 * Math.PI) / 2);
  // The page itself is drawn in its own axes around the turned origin.
  expect(calls.drawImage).toEqual([image, -500, -700, 1000, 1400]);
});
