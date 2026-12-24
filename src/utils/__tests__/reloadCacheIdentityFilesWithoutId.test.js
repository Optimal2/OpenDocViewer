// File: src/utils/__tests__/reloadCacheIdentityFilesWithoutId.test.js
// @vitest-environment node
/** The files of one document version have a source key each, also when the host gives them no id. */
import { expect, it, vi } from 'vitest';

vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));

import { normalizeToPortableBundle } from '../../integrations/normalizePortableBundle.js';
import { makeExplicitSource } from '../../components/DocumentLoader/sources/explicitListSource.js';
import { describeDocumentSourceKey } from '../reloadCacheIdentity.js';

/** The sources of one document version with two files that have no id. */
function sourcesOf(ticket) {
  const bundle = normalizeToPortableBundle({
    session: { id: 'session' },
    documents: [{
      documentId: 'doc',
      modifiedAt: '2020-01-01T10:00:00',
      files: ['first', 'second'].map((name) => ({ ext: 'pdf', url: `https://host.example/files/${name}?ticket=${ticket}` })),
    }],
  });
  return makeExplicitSource(bundle).items.map((entry, index) => describeDocumentSourceKey(entry, index));
}

it('gives two files without an id in the same document version a key each', () => {
  const sources = sourcesOf('one');

  expect(sources.map((source) => source.mode)).toEqual(['document-version', 'document-version']);
  expect(new Set(sources.map((source) => source.sourceKey)).size).toBe(2);
  expect(sourcesOf('two')).toEqual(sources);
});
