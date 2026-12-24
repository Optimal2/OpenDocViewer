// @vitest-environment node
// A page selection that does not match the pages the renderer hands out is refused. Leaving a page
// out would pair the pages after it with the document details of another page.
import { expect, it, vi } from 'vitest';

vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../pdfWorkerDispatcher.js', () => ({
  createPdfWithWorkerDispatcher: () => null,
  resolveAutoPdfWorkerBatchSize: () => 1,
}));

import { collectPrintablePdfSources } from '../printPdf.js';

/**
 * A render handle that counts the leases it hands out, as the viewer does.
 * @param {function(function(string): string): Function} makeGetUrls Builds getAllPrintableDataUrls.
 */
function makeHandle(makeGetUrls) {
  const leases = new Map();
  const lease = (url) => {
    leases.set(url, (leases.get(url) || 0) + 1);
    return url;
  };
  const current = {
    getAllPrintableDataUrls: makeGetUrls(lease),
    releasePrintableDataUrls(urls) {
      for (const url of urls) leases.set(url, (leases.get(url) || 0) - 1);
    },
  };
  return { ref: { current }, heldLeases: () => [...leases.values()].filter((count) => count !== 0) };
}

const takesIndexes = (lease) => async (pageIndexes) => pageIndexes.map((index) => lease(`blob:page-${index + 1}`));

it('refuses a page number that is not valid', async () => {
  const { ref, heldLeases } = makeHandle(takesIndexes);
  await expect(collectPrintablePdfSources(ref, [1, 0])).rejects
    .toThrow('The page selection contains an invalid page number.');
  expect(heldLeases()).toEqual([]);
});

it('refuses a renderer answer with too few pages', async () => {
  const { ref, heldLeases } = makeHandle((lease) => async (pageIndexes) => [lease(`blob:page-${pageIndexes[0] + 1}`)]);
  await expect(collectPrintablePdfSources(ref, [1, 2])).rejects
    .toThrow('Expected 2 printable page URLs, got 1.');
  expect(heldLeases()).toEqual([]);
});

it('refuses a page outside the session', async () => {
  // A handle without parameters always returns every page.
  const { ref, heldLeases } = makeHandle((lease) => async () => [lease('blob:page-1'), lease('blob:page-2')]);
  await expect(collectPrintablePdfSources(ref, [1, 99])).rejects
    .toThrow('Page 99 is not available for printing.');
  expect(heldLeases()).toEqual([]);
});
