// File: src/integrations/__tests__/normalizePortableBundle.fileUrls.test.js
/**
 * File URLs in a neutral bundle resolve like any URL on the page, also when the viewer is hosted
 * in a virtual directory (docs-src/integrations.md, "File References").
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeToPortableBundle } from '../normalizePortableBundle.js';

const VIEWER_URL = 'https://viewer.example/OpenDocViewer/';

function normalizeFileUrl(url) {
  const bundle = normalizeToPortableBundle({
    session: { id: 'session-1' },
    documents: [{ documentId: 'doc-1', files: [{ id: 'file-1', url, ext: 'pdf' }] }],
  });
  return bundle.documents[0].files[0].url;
}

describe('file URLs of a viewer in a virtual directory', () => {
  beforeEach(() => {
    vi.stubGlobal('document', { baseURI: VIEWER_URL });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['a root-relative URL', '/example-module/files/file-1', 'https://viewer.example/example-module/files/file-1'],
    ['a protocol-relative URL', '//files.example/file-1', 'https://files.example/file-1'],
    ['a URL relative to the viewer', 'files/file-1', 'https://viewer.example/OpenDocViewer/files/file-1'],
    ['an absolute URL', 'https://files.example/file-1', 'https://files.example/file-1'],
  ])('resolves %s', (_label, url, expected) => {
    expect(normalizeFileUrl(url)).toBe(expected);
  });

  it('keeps a path of the object document model relative to the viewer', () => {
    const bundle = normalizeToPortableBundle({
      SessionId: 'session-1',
      PortableDocuments: { 'doc-1': { FileCollection: { a: { FileId: 'a', FileName: 'a.pdf', FilePath: '/files/a.pdf' } } } },
    });
    expect(bundle.documents[0].files[0].url).toBe('https://viewer.example/OpenDocViewer/files/a.pdf');
  });
});

describe('extension of a file entry without ext', () => {
  it.each([
    ['https://files.example/a.pdf?ticket=abc', 'pdf'],
    ['https://files.example/a.PDF#page=2', 'pdf'],
    ['https://files.example/a.pdf?v=1.2', 'pdf'],
    ['https://files.example/GetStream?file=a.pdf', 'pdf'],
    ['https://files.example/stream/42', undefined],
  ])('reads %s as %s', (url, expected) => {
    const bundle = normalizeToPortableBundle({
      session: { id: 'session-1' }, documents: [{ documentId: 'doc-1', files: [{ url }] }],
    });
    expect(bundle.documents[0].files[0].ext).toBe(expected);
  });

  it('does not take a file name without a dot for an extension', () => {
    const bundle = normalizeToPortableBundle({
      SessionId: 'session-1',
      PortableDocuments: { 'doc-1': { FileCollection: { a: { FileId: 'a', FileName: 'REPORT', FilePath: 'files/a.tif' } } } },
    });
    expect(bundle.documents[0].files[0].ext).toBe('tif');
  });
});
