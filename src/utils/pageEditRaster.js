// File: src/utils/pageEditRaster.js
/**
 * File: src/utils/pageEditRaster.js
 *
 * Draws a page with its session edits (utils/pageEdits.js). `drawPageSurface` is the one place
 * that draws the quarter turn and the image filter: the large view's canvas (DocumentRender.jsx)
 * uses it, and so does `renderEditedPageBlob`, which produces the same pixels for a page that is
 * not on screen, for the multi-page print.
 *
 * @module pageEditRaster
 */

import { isIdentityCompareTransform, normalizeCompareTransform, splitTransformRotation } from './compareTransform.js';
import { buildImageFilter } from './imageAdjustments.js';
import { composePagePrintCanvas } from './printCore.js';
import { isSafeImageSrc } from './printSanitize.js';
import { clampRenderSurfaceSize } from './renderSurfaceBounds.js';

/**
 * Size the canvas for the turned page and draw the page into it with its image filter.
 *
 * @param {(HTMLCanvasElement|null|undefined)} canvas
 * @param {(HTMLImageElement|null|undefined)} image  A loaded page image.
 * @param {Object=} options
 * @param {number=} options.rotation          The quarter turn in degrees (0, 90, 180 or 270).
 * @param {(Object|null)=} options.imageProperties  Brightness, contrast, grayscale and invert.
 * @param {number=} options.fallbackWidth     Page width when the image reports none.
 * @param {number=} options.fallbackHeight    Page height when the image reports none.
 * @returns {({ width:number, height:number }|null)} The canvas size, or null when nothing was drawn.
 */
export function drawPageSurface(canvas, image, {
  rotation = 0,
  imageProperties = null,
  fallbackWidth = 0,
  fallbackHeight = 0,
} = {}) {
  const ctx = canvas?.getContext?.('2d');
  if (!canvas || !ctx || !image) return null;

  const sourceWidth = Math.max(1, Number(image.naturalWidth || fallbackWidth || 0) || 1);
  const sourceHeight = Math.max(1, Number(image.naturalHeight || fallbackHeight || 0) || 1);
  const rotated = rotation === 90 || rotation === 270;
  const requestedCanvasSize = clampRenderSurfaceSize(
    rotated ? sourceHeight : sourceWidth,
    rotated ? sourceWidth : sourceHeight
  );
  const drawScale = requestedCanvasSize.scale;
  const drawWidth = Math.max(1, Math.floor(sourceWidth * drawScale));
  const drawHeight = Math.max(1, Math.floor(sourceHeight * drawScale));

  canvas.width = requestedCanvasSize.width;
  canvas.height = requestedCanvasSize.height;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.filter = buildImageFilter(imageProperties);
  ctx.drawImage(image, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
  ctx.restore();
  return { width: canvas.width, height: canvas.height };
}

/**
 * @param {string} src
 * @returns {Promise<HTMLImageElement>}
 */
function loadPageImage(src) {
  return new Promise((resolve, reject) => {
    if (!isSafeImageSrc(src)) {
      reject(new Error('Unsafe page image source rejected for the edited print raster.'));
      return;
    }
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The page image could not be loaded for the edited print raster.'));
    image.src = src;
  });
}

/**
 * @param {HTMLCanvasElement} canvas
 * @returns {Promise<Blob>}
 */
function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The edited page could not be encoded.'));
      }, 'image/png');
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Free a canvas' backing store without waiting for garbage collection.
 * @param {(HTMLCanvasElement|null|undefined)} canvas
 * @returns {void}
 */
function releaseCanvas(canvas) {
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch {}
}

/**
 * Raster a page with its edits, as the active-page print does for the page on screen: the
 * quarter turn and the image filter drawn into the page surface, then the rest of the transform
 * (zoom, position, fine angle) composed inside the page frame when there is any.
 *
 * @param {string} sourceUrl  The page's full-size image URL.
 * @param {{ transform:Object, image:Object }} edit  The page's edit (utils/pageEdits.js).
 * @param {Object=} options
 * @param {number=} options.zoom  Base zoom of the view; converts the transform's CSS-pixel offsets to page pixels.
 * @returns {Promise<Blob>} A PNG of the edited page.
 */
export async function renderEditedPageBlob(sourceUrl, edit, { zoom = 1 } = {}) {
  const image = await loadPageImage(sourceUrl);
  const transform = normalizeCompareTransform(edit?.transform);
  const surface = document.createElement('canvas');
  let printable = null;
  try {
    const size = drawPageSurface(surface, image, {
      rotation: splitTransformRotation(transform.rotation).quarterTurn,
      imageProperties: edit?.image || null,
    });
    if (!size) throw new Error('No 2D canvas is available for the edited print raster.');
    printable = isIdentityCompareTransform(transform)
      ? surface
      : composePagePrintCanvas(surface, transform, Number(zoom) > 0 ? Number(zoom) : 1);
    if (!printable) throw new Error('The edited page could not be composed.');
    return await canvasToPngBlob(printable);
  } finally {
    if (printable && printable !== surface) releaseCanvas(printable);
    releaseCanvas(surface);
  }
}
