// File: src/utils/__tests__/pdfResolutionBoost.test.js
/**
 * What the controls read about a page's PDF resolution boost (utils/pdfResolutionBoost.js): only
 * a PDF page has a status at all, and the status follows the viewer context's three key lists.
 */

import { describe, it, expect } from 'vitest';
import { isPdfPage, makePdfResolutionPageKey, readPdfResolutionBoostStatus } from '../pdfResolutionBoost.js';

const pdfPage = { fileExtension: 'PDF', sourceKey: 'file-a', pageIndex: 2 };
const none = { boostedKeys: [], pendingKeys: [], maxedKeys: [] };

describe('pdfResolutionBoost', () => {
  it('names a page by its source and its page within that source', () => {
    expect(makePdfResolutionPageKey(pdfPage)).toBe('file-a:2');
    expect(makePdfResolutionPageKey({ sourceKey: 'file-a' })).toBe('file-a:0');
    expect(makePdfResolutionPageKey({ pageIndex: 3 })).toBe('');
    expect(makePdfResolutionPageKey(null)).toBe('');
  });

  it('knows a PDF page by its file extension, whatever its case', () => {
    expect(isPdfPage(pdfPage)).toBe(true);
    expect(isPdfPage({ fileExtension: 'pdf' })).toBe(true);
    expect(isPdfPage({ fileExtension: 'png' })).toBe(false);
    expect(isPdfPage({})).toBe(false);
    expect(isPdfPage(null)).toBe(false);
  });

  it('has no status for a page that is not a PDF page', () => {
    const png = { fileExtension: 'png', sourceKey: 'file-b', pageIndex: 0 };
    expect(readPdfResolutionBoostStatus(png, none)).toBeNull();
    // Not even when the lists name it.
    expect(readPdfResolutionBoostStatus(png, { ...none, boostedKeys: ['file-b:0'] })).toBeNull();
    expect(readPdfResolutionBoostStatus(null, none)).toBeNull();
  });

  it('reads the status of a PDF page from the lists that name it', () => {
    expect(readPdfResolutionBoostStatus(pdfPage, none)).toBe('available');
    expect(readPdfResolutionBoostStatus(pdfPage, null)).toBe('available');
    expect(readPdfResolutionBoostStatus(pdfPage, { ...none, pendingKeys: ['file-a:2'] })).toBe('pending');
    expect(readPdfResolutionBoostStatus(pdfPage, { ...none, boostedKeys: ['file-a:2'] })).toBe('done');
    expect(readPdfResolutionBoostStatus(pdfPage, { ...none, maxedKeys: ['file-a:2'] })).toBe('maxed');
    // Another page of the same file is another page.
    expect(readPdfResolutionBoostStatus(pdfPage, { ...none, boostedKeys: ['file-a:1'] })).toBe('available');
    // A render that is running wins over what the other lists say.
    expect(readPdfResolutionBoostStatus(pdfPage, { boostedKeys: ['file-a:2'], pendingKeys: ['file-a:2'], maxedKeys: [] })).toBe('pending');
  });

  it('offers the boost of a PDF page without a source key, which the lists cannot name', () => {
    expect(readPdfResolutionBoostStatus({ fileExtension: 'pdf' }, { ...none, boostedKeys: [''] })).toBe('available');
  });
});
