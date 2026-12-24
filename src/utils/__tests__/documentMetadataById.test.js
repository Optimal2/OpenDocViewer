// File: src/utils/__tests__/documentMetadataById.test.js
/**
 * A host may send the metadata of a document only as the keyed `metaById` form
 * (docs-src/integrations.md, "Metadata Contract"). The metadata dialog and the metadata table show
 * it like the ordered `meta` form.
 */
import { describe, expect, it } from 'vitest';

import { normalizeToPortableBundle } from '../../integrations/normalizePortableBundle.js';
import { buildDocumentMetadataMatrixView, buildDocumentMetadataView } from '../documentMetadata.js';

const normalize = (...documents) => normalizeToPortableBundle({
  session: { id: 'session-1', userId: 'test-user' },
  documents: documents.map((entry, index) => ({ documentId: `doc-${index + 1}`, files: [], ...entry })),
});

const fieldsAndValues = (view) => (view?.rows ?? []).map(({ fieldId, displayValue }) => [fieldId, displayValue]);

describe('metadata sent as metaById', () => {
  it('shows a document that has only metaById in the dialog and in the table', () => {
    const bundle = normalize(
      { metaById: { caseNo: { id: 'caseNo', value: 'A-1' } } },
      { meta: [{ id: 'caseNo', value: 'A-2' }] },
    );

    expect(fieldsAndValues(buildDocumentMetadataView(bundle, 'doc-1'))).toEqual([['caseNo', 'A-1']]);
    const matrix = buildDocumentMetadataMatrixView(bundle);
    expect(matrix.documents.map(({ documentId, cells }) => [documentId, cells.caseNo.displayValue]))
      .toEqual([['doc-1', 'A-1'], ['doc-2', 'A-2']]);
  });

  it('shows the metaById fields that have no alias when the document also has aliases', () => {
    const bundle = normalize({
      metaById: { caseNo: { id: 'caseNo', value: 'A-1' }, unit: { id: 'unit', value: 'Unit Alpha' } },
      metadata: { caseNumber: 'A-1' },
    });

    expect(fieldsAndValues(buildDocumentMetadataView(bundle, 'doc-1')))
      .toEqual([['caseNo', 'A-1'], ['unit', 'Unit Alpha']]);
  });

  it('shows every value of a metaById field that has duplicates', () => {
    const bundle = normalize({
      metaById: {
        unit: { id: 'unit', value: 'Unit Alpha', duplicates: [{ id: 'unit', value: 'Unit Beta' }] },
      },
    });

    expect(fieldsAndValues(buildDocumentMetadataView(bundle, 'doc-1')))
      .toEqual([['unit', 'Unit Alpha'], ['unit', 'Unit Beta']]);
  });

  it('shows each field once, in the order of meta, when the document has both forms', () => {
    const bundle = normalize({
      meta: [{ id: 'unit', value: 'Unit Alpha' }, { id: 'caseNo', value: 'A-1' }],
      metaById: { caseNo: { id: 'caseNo', value: 'A-1' }, unit: { id: 'unit', value: 'Unit Alpha' } },
    });

    expect(fieldsAndValues(buildDocumentMetadataView(bundle, 'doc-1')))
      .toEqual([['unit', 'Unit Alpha'], ['caseNo', 'A-1']]);
  });
});
