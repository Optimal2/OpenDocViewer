// @vitest-environment node
// A signature library that could not be loaded for one document is loaded again for the next one.
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createSignatureFixtures } from '../../../scripts/generate-signature-fixtures.mjs';

let signedPdf;

beforeAll(async () => {
  signedPdf = (await createSignatureFixtures())['valid-rsa.pdf'];
}, 120000);

afterEach(() => {
  vi.doUnmock('pkijs');
  vi.doUnmock('asn1js');
  vi.resetModules();
});

it.each(['pkijs', 'asn1js'])('checks the next document after one failed load of %s', async (library) => {
  let loads = 0;
  vi.resetModules();
  vi.doMock(library, async () => {
    loads += 1;
    if (loads === 1) throw new Error('network is down');
    return vi.importActual(library);
  });
  const { collectPdfSignatures } = await import('../pdfSignatures.js');

  const first = await collectPdfSignatures(signedPdf);
  expect(first.signatures[0].integrity).toBe('not-checked-in-viewer');
  const second = await collectPdfSignatures(signedPdf);
  expect(second.signatures[0].integrity).toBe('intact');
  expect(loads).toBe(2);
});
