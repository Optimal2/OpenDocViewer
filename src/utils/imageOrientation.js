// File: src/utils/imageOrientation.js
/**
 * The EXIF orientation of a JPEG file, read from the file's own bytes.
 *
 * Why the OCR needs it: a camera stores the pixels as its sensor saw them and writes how the
 * picture is to be turned into an EXIF tag. The browser applies the tag (the page the user
 * sees, and `createImageBitmap`, are upright), but the engine decodes the file itself, and
 * tesseract.js finds the tag only when the EXIF block is big-endian and within the first 500
 * bytes (its worker-script/utils/setImage.js matches one byte pattern). A phone that writes a
 * little-endian block therefore had its page recognised lying on its side: nonsense text, and
 * word boxes in the stored picture's coordinates over an upright page. prepareImageCore.js asks
 * here, and hands the engine an upright copy whenever the answer is not 1.
 *
 * Only JPEG is read: the viewer rasterises TIFF and PDF pages itself, so their bytes carry no
 * tag. Anything unreadable answers 1 ("as stored"), which is what the engine assumes anyway;
 * so does a tag that lies beyond the bytes read here (ORIENTATION_PROBE_BYTES), which then
 * leaves such a file to the engine's own check, as before.
 * Needs nothing but the bytes, so it runs in the preparation worker as on the main thread.
 *
 * The generated PDF asks here too (utils/printPdf.js and workers/pdfWorker.js), because jsPDF embeds
 * the stored bytes of a JPEG. It lies outside src/ocr/ because only utils/ocrLoader.js may reach in
 * there; keep it free of imports.
 */

/**
 * How much of the file is read. An EXIF block is an APP1 segment of at most 64 KB that cameras
 * write first, at most after a JFIF segment; twice that covers both.
 */
export const ORIENTATION_PROBE_BYTES = 131072;

const EXIF_ORIENTATION_TAG = 0x0112;
const TIFF_SHORT = 3;
const TIFF_LONG = 4;

/**
 * The orientation tag of the first image directory of a TIFF block, or 0 when it has none.
 *
 * @param {Uint8Array} bytes
 * @param {number} start  Where the TIFF header ("II" or "MM") begins.
 * @param {number} end  One past the block's last byte.
 * @returns {number} 1 to 8, or 0.
 */
function orientationFromTiff(bytes, start, end) {
  const limit = Math.min(end, bytes.length);
  if (start + 8 > limit) return 0;
  const little = bytes[start] === 0x49 && bytes[start + 1] === 0x49;
  const big = bytes[start] === 0x4d && bytes[start + 1] === 0x4d;
  if (!little && !big) return 0;
  const u16 = (at) => (little ? bytes[at] | (bytes[at + 1] << 8) : (bytes[at] << 8) | bytes[at + 1]);
  const u32 = (at) => (little
    ? (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0
    : ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0);
  if (u16(start + 2) !== 42) return 0;
  const directory = start + u32(start + 4);
  if (directory + 2 > limit) return 0;
  const entries = u16(directory);
  for (let index = 0; index < entries; index += 1) {
    const entry = directory + 2 + index * 12;
    if (entry + 12 > limit) return 0;
    if (u16(entry) !== EXIF_ORIENTATION_TAG) continue;
    const type = u16(entry + 2);
    const value = type === TIFF_SHORT ? u16(entry + 8) : type === TIFF_LONG ? u32(entry + 8) : 0;
    return value >= 1 && value <= 8 ? value : 0;
  }
  return 0;
}

/**
 * The EXIF orientation of a JPEG, from the start of its bytes.
 *
 * @param {Uint8Array} bytes  The file's first bytes (ORIENTATION_PROBE_BYTES is enough).
 * @returns {number} 1 to 8; 1 for a file that is not a JPEG, has no EXIF block or no usable tag.
 */
export function readJpegOrientation(bytes) {
  if (!bytes || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return 1;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return 1;
    const marker = bytes[offset + 1];
    if (marker === 0xff) {
      // A fill byte before a marker.
      offset += 1;
      continue;
    }
    // The picture itself begins (or ends): the header segments are over.
    if (marker === 0xda || marker === 0xd9) return 1;
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (length < 2) return 1;
    const isExif = marker === 0xe1 && length >= 8
      && bytes[offset + 4] === 0x45 && bytes[offset + 5] === 0x78 && bytes[offset + 6] === 0x69
      && bytes[offset + 7] === 0x66 && bytes[offset + 8] === 0 && bytes[offset + 9] === 0;
    if (isExif) {
      // A block without a usable tag does not end the search: a later one may carry it.
      const orientation = orientationFromTiff(bytes, offset + 10, offset + 2 + length);
      if (orientation) return orientation;
    }
    offset += 2 + length;
  }
  return 1;
}

/**
 * The EXIF orientation of an image file.
 *
 * @param {Blob} blob
 * @returns {Promise<number>} 1 to 8; 1 when the bytes cannot be read here.
 */
export async function readImageOrientation(blob) {
  try {
    if (typeof blob?.slice !== 'function') return 1;
    const head = blob.slice(0, ORIENTATION_PROBE_BYTES);
    if (typeof head?.arrayBuffer !== 'function') return 1;
    return readJpegOrientation(new Uint8Array(await head.arrayBuffer()));
  } catch {
    return 1;
  }
}
