// File: src/components/__tests__/documentMetadataMatrix.test.jsx
/**
 * The metadata table for all documents, from normalized host payload to rendered cell: a field
 * that occurs more than once in a document shows every value.
 */
import { expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, options) => options?.defaultValue || key }),
}));

import DocumentMetadataMatrixOverlayDialog from '../DocumentMetadataMatrixOverlayDialog.jsx';
import { normalizeToPortableBundle } from '../../integrations/normalizePortableBundle.js';
import { buildDocumentMetadataMatrixView, getPageCountsByDocumentId } from '../../utils/documentMetadata.js';

const renderMatrix = (matrixView) => renderToStaticMarkup(createElement(DocumentMetadataMatrixOverlayDialog, {
  isOpen: true, onClose: () => {}, matrixView,
}));

it('shows every value of a field that occurs more than once in a document', () => {
  const bundle = normalizeToPortableBundle({
    SessionId: 'session-1',
    UserId: 'test-user',
    PortableDocuments: {
      'doc-1': {
        DocumentId: 'doc-1',
        MetaDataCollection: {
          first: { DataId: 'unit', Value: 'Unit Alpha' },
          second: { DataId: 'unit', Value: 'Unit Beta' },
          title: { DataId: 'title', Value: 'Sample title' },
        },
        FileCollection: {},
      },
    },
  });
  const matrixView = buildDocumentMetadataMatrixView(bundle);
  expect(matrixView.columns.map(({ fieldId }) => fieldId)).toEqual(['unit', 'title']);

  const markup = renderToStaticMarkup(createElement(DocumentMetadataMatrixOverlayDialog, {
    isOpen: true, onClose: () => {}, matrixView,
  }));
  expect(markup).toContain('Sample title');
  expect(markup).toContain('Unit Beta');
  expect(markup).toContain('Unit Alpha');
});

it('shows the page count of a document, not its number of files', () => {
  const document = (documentId) => ({
    documentId,
    files: [{ url: `/files/${documentId}.pdf` }],
    meta: [{ id: 'title', key: 'title', value: `Title of ${documentId}` }],
  });
  const bundle = { session: { id: 'session-1' }, documents: [document('doc-1'), document('doc-2')] };
  // The end of doc-2 is not known yet, so its page count is not either.
  const pages = [
    { documentId: 'doc-1', documentPageCount: 40 },
    { documentId: 'doc-1', documentPageCount: 40 },
    { documentId: 'doc-2' },
  ];

  const matrixView = buildDocumentMetadataMatrixView(bundle, getPageCountsByDocumentId(pages));
  expect(matrixView.documents.map(({ pageCount }) => pageCount)).toEqual([40, undefined]);
  const markup = renderMatrix(matrixView);
  expect(markup).toContain('40 pages');
  expect(markup.match(/\d+ pages/g)).toHaveLength(1);
});
