// File: src/integrations/__tests__/normalizePortableBundle.dateAlias.test.js
// @vitest-environment node
/** A metadata alias of type `datetime` takes the first of its fields that holds a date. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { normalizeToPortableBundle } from '../normalizePortableBundle.js';

beforeEach(() => {
  const config = {
    integrations: {
      portableBundle: {
        metadataAliases: { documentDate: { fieldIds: ['primary-date', 'fallback-date'], type: 'datetime' } },
      },
    },
  };
  vi.stubGlobal('window', { __ODV_GET_CONFIG__: () => config });
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  ['the next field when the first holds other text', 'not dated', '2020-03-04T10:00:00', 'fallback-date'],
  ['the first field when it holds a date', '2020-01-02', '2020-01-02', 'primary-date'],
])('takes the date from %s', (_name, primaryValue, expectedDate, expectedField) => {
  const bundle = normalizeToPortableBundle({
    SessionId: 'session',
    PortableDocuments: {
      doc: {
        DocumentId: 'doc',
        MetaDataCollection: {
          primary: { DataId: 'primary-date', Value: primaryValue },
          fallback: { DataId: 'fallback-date', Value: '2020-03-04T10:00:00' },
        },
      },
    },
  });

  const [entry] = bundle.documents;
  expect(entry.metadata).toEqual({ documentDate: expectedDate });
  expect(entry.metadataDetails.documentDate.fieldId).toBe(expectedField);
});
