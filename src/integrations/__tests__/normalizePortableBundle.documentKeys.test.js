// File: src/integrations/__tests__/normalizePortableBundle.documentKeys.test.js
/**
 * Documents that an object-document host identifies only by their key in `PortableDocuments` keep
 * that key as their id, so each one is shown with its own metadata.
 */
import { expect, it } from 'vitest';
import { normalizeToPortableBundle } from '../normalizePortableBundle.js';
import { buildDocumentMetadataView } from '../../utils/documentMetadata.js';

it('identifies documents without DocumentId by their key and shows the metadata of each', () => {
  const documentWithTitle = (title) => ({
    MetaDataCollection: { title: { DataId: 'title', Value: title } },
    FileCollection: {},
  });
  const bundle = normalizeToPortableBundle({
    SessionId: 'session-1',
    PortableDocuments: {
      $id: '1',
      'key-a': documentWithTitle('Title Alpha'),
      'key-b': documentWithTitle('Title Beta'),
    },
  });

  // The viewer looks the metadata up by the id of the document that is shown.
  const shown = bundle.documents.map(({ documentId }) => [
    documentId,
    buildDocumentMetadataView(bundle, documentId)?.rows.map((row) => row.displayValue),
  ]);
  expect(shown).toEqual([['key-a', ['Title Alpha']], ['key-b', ['Title Beta']]]);
});
