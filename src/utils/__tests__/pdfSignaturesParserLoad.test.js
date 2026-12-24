// @vitest-environment node
// A PDF parser that could not be loaded is a viewer limit; a parser that fails on the file is not.
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { createSignatureFixtures } from '../../../scripts/generate-signature-fixtures.mjs';
import { getReportSignatureSeverity } from '../pdfSignatureStatus.js';

let signedPdf;
let unsignedPdf;

beforeAll(async () => {
  const fixtures = await createSignatureFixtures();
  signedPdf = fixtures['valid-rsa.pdf'];
  unsignedPdf = fixtures['unsigned.pdf'];
}, 120000);

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.doUnmock('pdf-lib');
  vi.resetModules();
});

it('reports a PDF parser that cannot be loaded as not checked and checks the next document', async () => {
  let available = false;
  vi.doMock('pdf-lib', async () => {
    if (!available) throw new Error('network is down');
    return vi.importActual('pdf-lib');
  });
  const { collectPdfSignatures } = await import('../pdfSignatures.js');

  for (const bytes of [signedPdf, unsignedPdf]) {
    const { signatures } = await collectPdfSignatures(bytes);
    expect(signatures).toHaveLength(1);
    expect([signatures[0].integrity, signatures[0].integrityCode]).toEqual(['not-checked-in-viewer', 'viewer-error']);
    expect(signatures[0].integrityReason).toMatch(/PDF parser unavailable/);
    expect(getReportSignatureSeverity(signatures)).toBe('ok');
  }

  available = true;
  const signed = await collectPdfSignatures(signedPdf);
  expect(signed.signatures.map((entry) => entry.integrity)).toEqual(['intact']);
  expect(await collectPdfSignatures(unsignedPdf)).toEqual({ signatures: [] });
});

it('keeps a failure of the loaded PDF parser as an unexpected error', async () => {
  vi.doMock('pdf-lib', async () => ({
    ...(await vi.importActual('pdf-lib')),
    PDFParser: { forBytesWithOptions() { throw new Error('unexpected token'); } },
  }));
  const { collectPdfSignatures } = await import('../pdfSignatures.js');

  const { signatures } = await collectPdfSignatures(signedPdf);
  expect(signatures).toHaveLength(1);
  expect([signatures[0].integrity, signatures[0].integrityCode]).toEqual(['indeterminate', 'unexpected-error']);
  expect(signatures[0].integrityReason).toMatch(/PDF structure cannot be inspected: unexpected token/);
  expect(getReportSignatureSeverity(signatures)).toBe('warning');
});
