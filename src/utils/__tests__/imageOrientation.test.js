// File: src/utils/__tests__/imageOrientation.test.js
/**
 * The EXIF orientation of a JPEG, read from the file's bytes in both byte orders (the engine's
 * own check finds only the big-endian one), and 1 for everything that carries no usable tag:
 * another format, a JPEG without EXIF, a tag outside 1 to 8, a block cut short.
 */
import { describe, expect, it } from 'vitest';
import { ORIENTATION_PROBE_BYTES, readImageOrientation, readJpegOrientation } from '../imageOrientation.js';

/** A TIFF block with one image directory: the given entries as [tag, type, value]. */
function tiffBlock(littleEndian, entries) {
  const u16 = (value) => (littleEndian ? [value & 0xff, value >> 8] : [value >> 8, value & 0xff]);
  const u32 = (value) => (littleEndian
    ? [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >> 24) & 0xff]
    : [(value >> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff]);
  const bytes = [...(littleEndian ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(8), ...u16(entries.length)];
  for (const [tag, type, value] of entries) {
    // A SHORT sits in the first two bytes of the four-byte value field.
    bytes.push(...u16(tag), ...u16(type), ...u32(1), ...(type === 3 ? [...u16(value), 0, 0] : u32(value)));
  }
  bytes.push(...u32(0));
  return bytes;
}

/** A JPEG header: SOI, the given segments as [marker, payload], then the start of the scan. */
function jpeg(segments) {
  const bytes = [0xff, 0xd8];
  for (const [marker, payload] of segments) {
    const length = payload.length + 2;
    bytes.push(0xff, marker, length >> 8, length & 0xff, ...payload);
  }
  bytes.push(0xff, 0xda, 0x00, 0x02);
  return new Uint8Array(bytes);
}

const EXIF = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
const JFIF = [0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00];
const exifSegment = (littleEndian, entries) => [0xe1, [...EXIF, ...tiffBlock(littleEndian, entries)]];

describe('readJpegOrientation', () => {
  it.each([[false, 'big-endian'], [true, 'little-endian']])('reads the tag from a %s EXIF block (%s)', (littleEndian) => {
    for (const orientation of [1, 3, 6, 8]) {
      expect(readJpegOrientation(jpeg([exifSegment(littleEndian, [[0x0112, 3, orientation]])]))).toBe(orientation);
    }
  });

  it('finds the tag behind a JFIF segment and behind other tags of the directory', () => {
    const entries = [[0x010f, 4, 99], [0x0110, 4, 120], [0x0112, 3, 6], [0x011a, 4, 140]];
    expect(readJpegOrientation(jpeg([[0xe0, JFIF], exifSegment(true, entries)]))).toBe(6);
    expect(readJpegOrientation(jpeg([[0xe0, JFIF], exifSegment(false, entries)]))).toBe(6);
  });

  it('looks on past an EXIF block without the tag', () => {
    const first = exifSegment(true, [[0x010f, 4, 99]]);
    expect(readJpegOrientation(jpeg([first, exifSegment(false, [[0x0112, 3, 8]])]))).toBe(8);
    expect(readJpegOrientation(jpeg([first, [0xe2, [1, 2, 3]], exifSegment(true, [[0x0112, 3, 3]])]))).toBe(3);
  });

  it('accepts the tag written as a LONG', () => {
    expect(readJpegOrientation(jpeg([exifSegment(true, [[0x0112, 4, 8]])]))).toBe(8);
  });

  it('answers 1 for a JPEG without EXIF, without the tag, or with a value outside 1 to 8', () => {
    expect(readJpegOrientation(jpeg([[0xe0, JFIF]]))).toBe(1);
    expect(readJpegOrientation(jpeg([exifSegment(true, [[0x010f, 4, 99]])]))).toBe(1);
    expect(readJpegOrientation(jpeg([exifSegment(true, [[0x0112, 3, 0]])]))).toBe(1);
    expect(readJpegOrientation(jpeg([exifSegment(false, [[0x0112, 3, 9]])]))).toBe(1);
  });

  it('answers 1 for another format, for nothing, and for a block that is cut short or malformed', () => {
    expect(readJpegOrientation(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(1);
    expect(readJpegOrientation(new Uint8Array(0))).toBe(1);
    expect(readJpegOrientation(null)).toBe(1);
    const whole = jpeg([exifSegment(true, [[0x010f, 4, 99], [0x0112, 3, 6]])]);
    // Cut inside the directory, before the orientation entry is complete.
    expect(readJpegOrientation(whole.subarray(0, 36))).toBe(1);
    // An APP1 segment that is not EXIF (XMP), and a TIFF header with a wrong magic number.
    expect(readJpegOrientation(jpeg([[0xe1, [0x68, 0x74, 0x74, 0x70, 0x3a, 0x2f, 0x2f, 0x6e, 0x73, 0x00]]]))).toBe(1);
    const wrongMagic = jpeg([exifSegment(true, [[0x0112, 3, 6]])]);
    wrongMagic[12] = 43;
    expect(readJpegOrientation(wrongMagic)).toBe(1);
  });

  it('does not look past the start of the picture itself', () => {
    // The scan marker first, then bytes that happen to look like an EXIF segment.
    const bytes = [0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0xff, 0xe1, 0x00, 0x22, ...EXIF, ...tiffBlock(true, [[0x0112, 3, 6]])];
    expect(readJpegOrientation(new Uint8Array(bytes))).toBe(1);
  });
});

describe('readImageOrientation', () => {
  it('reads only the start of the file', async () => {
    const bytes = jpeg([exifSegment(true, [[0x0112, 3, 6]])]);
    const slice = { arrayBuffer: async () => bytes.buffer };
    const calls = [];
    const blob = { slice: (start, end) => { calls.push([start, end]); return slice; } };
    await expect(readImageOrientation(blob)).resolves.toBe(6);
    expect(calls).toEqual([[0, ORIENTATION_PROBE_BYTES]]);
  });

  it('answers 1 when the bytes cannot be read', async () => {
    await expect(readImageOrientation(null)).resolves.toBe(1);
    await expect(readImageOrientation({})).resolves.toBe(1);
    await expect(readImageOrientation({ slice: () => ({}) })).resolves.toBe(1);
    await expect(readImageOrientation({ slice: () => ({ arrayBuffer: async () => { throw new Error('gone'); } }) })).resolves.toBe(1);
  });
});
