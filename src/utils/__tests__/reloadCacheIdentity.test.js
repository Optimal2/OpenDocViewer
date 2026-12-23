// File: src/utils/__tests__/reloadCacheIdentity.test.js
// @vitest-environment node
/**
 * The identity of a cached source, from the host bundle to the key. The same document version is
 * reused under a new file URL, and changed content never is (docs-src/runtime-configuration.md).
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));

import { normalizeToPortableBundle } from '../../integrations/normalizePortableBundle.js';
import { makeExplicitSource } from '../../components/DocumentLoader/sources/explicitListSource.js';
import { createDocumentSourceKey } from '../reloadCacheIdentity.js';

/** Field 502 is the modification time and field 504 the page count. */
function documentEntry({ id = 'doc', modified = '2020-01-01T10:00:00', pages = '2', ticket = 'one' } = {}) {
  const fields = Object.entries({ 502: modified, 504: pages }).filter(([, value]) => value);
  return {
    documentId: id,
    metaById: Object.fromEntries(fields.map(([fieldId, value]) => [fieldId, { id: fieldId, value }])),
    files: ['a', 'b'].map((fileId) => ({ id: fileId, ext: 'pdf', url: `https://host.example/files/${fileId}?ticket=${ticket}` })),
  };
}

function keysOf(...documents) {
  const bundle = normalizeToPortableBundle({ session: { id: 'session' }, documents });
  return makeExplicitSource(bundle).items.map((entry, index) => createDocumentSourceKey(entry, index));
}

describe('source cache key', () => {
  it('is the same for a document version with new file URLs and another place in the bundle', () => {
    const alone = keysOf(documentEntry());
    const second = keysOf(documentEntry({ id: 'other' }), documentEntry({ ticket: 'two' }));

    expect(second.slice(2)).toEqual(alone);
    expect(new Set(second).size).toBe(4);
  });

  it.each([
    ['modification time', { modified: '2020-01-02T10:00:00' }],
    ['page count', { pages: '3' }],
  ])('changes with the %s of the document', (_name, change) => {
    const before = keysOf(documentEntry());
    const after = keysOf(documentEntry(change));

    expect(after.filter((key) => before.includes(key))).toEqual([]);
  });

  it('changes with the file URL when the host gives no document version', () => {
    const before = keysOf(documentEntry({ modified: '', ticket: 'one' }));
    const after = keysOf(documentEntry({ modified: '', ticket: 'two' }));

    expect(after.filter((key) => before.includes(key))).toEqual([]);
  });
});
