// File: src/utils/__tests__/pageEdits.test.js
import { describe, expect, it } from 'vitest';
import {
  EMPTY_PAGE_EDITS,
  buildPageEdits,
  describePageEdit,
  formatPageNumberList,
  pageEditKey,
  pageEditsDependOnZoom,
  pageEditsSignature,
  samePageEdits,
} from '../pageEdits.js';
import { getPdfPrintCacheKey } from '../pdfPrintCacheKey.js';

const IDENTITY = { scale: 1, dx: 0, dy: 0, rotation: 0 };
const NEUTRAL = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };

describe('buildPageEdits', () => {
  it('returns the shared empty map when no page is off neutral', () => {
    expect(buildPageEdits(null, null)).toBe(EMPTY_PAGE_EDITS);
    expect(buildPageEdits(new Map([[1, IDENTITY]]), new Map([[1, NEUTRAL], [2, NEUTRAL]]))).toBe(EMPTY_PAGE_EDITS);
    expect(EMPTY_PAGE_EDITS.size).toBe(0);
  });

  it('joins the transform and the image adjustment of a page and leaves neutral pages out', () => {
    const edits = buildPageEdits(
      new Map([[1, { ...IDENTITY, rotation: 90 }], [2, IDENTITY], [4, { ...IDENTITY, rotation: 180 }]]),
      new Map([[3, { ...NEUTRAL, contrast: 140 }], [4, { ...NEUTRAL, invert: true }]])
    );
    expect(Array.from(edits.keys()).sort()).toEqual([1, 3, 4]);
    expect(edits.get(1)).toEqual({
      transform: { scale: 1, dx: 0, dy: 0, rotation: 90 },
      image: { brightness: 100, contrast: 100, grayscale: 0, invert: false },
    });
    expect(edits.get(3).image.contrast).toBe(140);
    expect(edits.get(4)).toEqual({
      transform: { scale: 1, dx: 0, dy: 0, rotation: 180 },
      image: { brightness: 100, contrast: 100, grayscale: 0, invert: true },
    });
  });

  it('ignores keys that are not page numbers', () => {
    const edits = buildPageEdits(new Map([['primary', { ...IDENTITY, rotation: 90 }], [null, { ...IDENTITY, rotation: 90 }]]), null);
    expect(edits).toBe(EMPTY_PAGE_EDITS);
  });
});

describe('pageEditsSignature', () => {
  const edits = buildPageEdits(
    new Map([[2, { ...IDENTITY, rotation: 90 }], [7, { ...IDENTITY, scale: 1.5 }]]),
    new Map([[7, { ...NEUTRAL, brightness: 80 }]])
  );

  it('is empty for no edits and for a page set without edited pages', () => {
    expect(pageEditsSignature(null)).toBe('');
    expect(pageEditsSignature(EMPTY_PAGE_EDITS)).toBe('');
    expect(pageEditsSignature(edits, [1, 3, 4])).toBe('');
  });

  it('covers only the listed pages, in page order', () => {
    expect(pageEditsSignature(edits)).toBe(`2:${pageEditKey(edits.get(2))}|7:${pageEditKey(edits.get(7))}`);
    expect(pageEditsSignature(edits, [7, 1])).toBe(`7:${pageEditKey(edits.get(7))}`);
  });

  it('changes with any field of an edit', () => {
    const base = pageEditKey({ transform: { ...IDENTITY, rotation: 90 }, image: NEUTRAL });
    expect(pageEditKey({ transform: { ...IDENTITY, rotation: 180 }, image: NEUTRAL })).not.toBe(base);
    expect(pageEditKey({ transform: { ...IDENTITY, rotation: 90, dx: 1 }, image: NEUTRAL })).not.toBe(base);
    expect(pageEditKey({ transform: { ...IDENTITY, rotation: 90 }, image: { ...NEUTRAL, invert: true } })).not.toBe(base);
    expect(pageEditKey(null)).toBe('');
  });

  it('carries the base zoom for a moved page only', () => {
    const turned = buildPageEdits(new Map([[2, { ...IDENTITY, rotation: 90 }], [3, { ...IDENTITY, scale: 1.5 }]]), new Map([[4, { ...NEUTRAL, invert: true }]]));
    expect(pageEditsDependOnZoom(turned)).toBe(false);
    expect(pageEditsSignature(turned, null, 0.5)).toBe(pageEditsSignature(turned, null, 2));
    expect(pageEditsSignature(turned, null, 0.5)).toBe(pageEditsSignature(turned));

    const moved = buildPageEdits(new Map([[2, { ...IDENTITY, rotation: 90 }], [5, { ...IDENTITY, dx: 40 }]]), null);
    expect(pageEditsDependOnZoom(moved)).toBe(true);
    expect(pageEditsSignature(moved, null, 0.5)).not.toBe(pageEditsSignature(moved, null, 2));
    // Only the moved page's part differs, so a job without it keeps its key.
    expect(pageEditsSignature(moved, [1, 2], 0.5)).toBe(pageEditsSignature(moved, [1, 2], 2));
    // No zoom given is the raster's own default, 1.
    expect(pageEditsSignature(moved)).toBe(pageEditsSignature(moved, null, 1));
    expect(pageEditsDependOnZoom(EMPTY_PAGE_EDITS)).toBe(false);
    expect(pageEditsDependOnZoom(null)).toBe(false);
  });

  it('samePageEdits compares content, not identity', () => {
    const again = buildPageEdits(
      new Map([[7, { ...IDENTITY, scale: 1.5 }], [2, { ...IDENTITY, rotation: 90 }]]),
      new Map([[7, { ...NEUTRAL, brightness: 80 }]])
    );
    expect(samePageEdits(edits, again)).toBe(true);
    expect(samePageEdits(edits, EMPTY_PAGE_EDITS)).toBe(false);
    expect(samePageEdits(edits, buildPageEdits(new Map([[2, { ...IDENTITY, rotation: 90 }], [7, { ...IDENTITY, scale: 1.4 }]]), null))).toBe(false);
  });
});

describe('formatPageNumberList', () => {
  it('sorts, drops repeats and joins a run of three or more with an en dash', () => {
    expect(formatPageNumberList([5, 9, 1])).toEqual({ text: '1, 5, 9', full: '1, 5, 9', hidden: 0 });
    expect(formatPageNumberList([7, 5, 6, 1, 9, 5]).text).toBe('1, 5–7, 9');
    // Two neighbours are as short written out.
    expect(formatPageNumberList([2, 3]).text).toBe('2, 3');
    expect(formatPageNumberList([]).text).toBe('');
    expect(formatPageNumberList(null).text).toBe('');
    expect(formatPageNumberList([0, -2, 'x', 4]).text).toBe('4');
  });

  it('cuts a long list and counts the pages left out', () => {
    const odd = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
    expect(formatPageNumberList(odd)).toEqual({
      text: '1, 3, 5, 7, 9, 11, 13, 15 +2',
      full: '1, 3, 5, 7, 9, 11, 13, 15, 17, 19',
      hidden: 2,
    });
    // A run left out counts every page of it.
    expect(formatPageNumberList([1, 3, 10, 11, 12, 13], 2)).toEqual({ text: '1, 3 +4', full: '1, 3, 10–13', hidden: 4 });
  });
});

describe('describePageEdit', () => {
  it('describes no edit as nothing to show', () => {
    expect(describePageEdit(null)).toEqual({ edited: false, quarterTurn: 0, filter: '', fine: false });
  });

  it('gives the quarter turn and no filter for a plain 90-degree turn', () => {
    expect(describePageEdit({ transform: { ...IDENTITY, rotation: 270 }, image: NEUTRAL }))
      .toEqual({ edited: true, quarterTurn: 270, filter: '', fine: false });
  });

  it('gives the canvas filter for an image adjustment', () => {
    const described = describePageEdit({ transform: IDENTITY, image: { ...NEUTRAL, contrast: 150, invert: true } });
    expect(described.quarterTurn).toBe(0);
    expect(described.filter).toBe('brightness(100%) contrast(150%) invert(100%)');
    expect(described.fine).toBe(false);
  });

  it('flags zoom, position and a fine angle, and keeps the quarter turn of a free angle', () => {
    expect(describePageEdit({ transform: { ...IDENTITY, rotation: 94.6 }, image: NEUTRAL }))
      .toMatchObject({ quarterTurn: 90, fine: true });
    expect(describePageEdit({ transform: { ...IDENTITY, scale: 1.2 }, image: NEUTRAL }).fine).toBe(true);
    expect(describePageEdit({ transform: { ...IDENTITY, dy: -4 }, image: NEUTRAL }).fine).toBe(true);
  });
});

describe('getPdfPrintCacheKey with page edits', () => {
  const detail = { mode: 'all', printBackend: 'pdf' };
  const options = { languageMode: 'strict' };
  const edits = buildPageEdits(new Map([[2, { ...IDENTITY, rotation: 90 }]]), null);

  it('is the same key with no edits, an empty map and edits outside the job', () => {
    const plain = getPdfPrintCacheKey(detail, [1, 3], options);
    expect(getPdfPrintCacheKey(detail, [1, 3], { ...options, pageEdits: EMPTY_PAGE_EDITS })).toBe(plain);
    expect(getPdfPrintCacheKey(detail, [1, 3], { ...options, pageEdits: edits })).toBe(plain);
  });

  it('differs once a page of the job is edited, and again when the edit changes', () => {
    const plain = getPdfPrintCacheKey(detail, [1, 2, 3], options);
    const turned = getPdfPrintCacheKey(detail, [1, 2, 3], { ...options, pageEdits: edits });
    const turnedMore = getPdfPrintCacheKey(detail, [1, 2, 3], {
      ...options,
      pageEdits: buildPageEdits(new Map([[2, { ...IDENTITY, rotation: 180 }]]), null),
    });
    expect(turned).not.toBe(plain);
    expect(turnedMore).not.toBe(turned);
  });

  it('differs with the base zoom when a page of the job is moved, and not otherwise', () => {
    const moved = buildPageEdits(new Map([[2, { ...IDENTITY, dy: -12 }]]), null);
    const at = (pageEdits, pageEditsZoom, pages = [1, 2, 3]) => getPdfPrintCacheKey(detail, pages, { ...options, pageEdits, pageEditsZoom });
    expect(at(moved, 0.5)).not.toBe(at(moved, 2));
    expect(at(moved, 0.5, [1, 3])).toBe(at(moved, 2, [1, 3]));
    expect(at(edits, 0.5)).toBe(at(edits, 2));
  });

  it('is the key of the unedited pages when the job leaves the edits out', () => {
    const plain = getPdfPrintCacheKey(detail, [1, 2, 3], options);
    const leftOut = getPdfPrintCacheKey({ ...detail, includePageEdits: false }, [1, 2, 3], { ...options, pageEdits: edits });
    expect(leftOut).toBe(plain);
    // Only an explicit false leaves them out.
    expect(getPdfPrintCacheKey({ ...detail, includePageEdits: true }, [1, 2, 3], { ...options, pageEdits: edits })).not.toBe(plain);
  });
});
