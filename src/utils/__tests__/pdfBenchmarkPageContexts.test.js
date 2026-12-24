// @vitest-environment jsdom
// The PDF benchmark leaves out a page without an image together with that page's context.
import { expect, it, vi } from 'vitest';

vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../printPdf.js', () => ({
  collectPrintablePdfSources: vi.fn(),
  createPrintPdfBlob: vi.fn(),
  releasePrintablePdfSources: vi.fn(),
}));
vi.mock('../supportDiagnostics.js', () => ({
  collectSupportDiagnostics: () => ({}),
  saveLatestPdfBenchmarkResult: vi.fn(),
}));

import { runPdfGenerationBenchmark } from '../pdfBenchmark.js';
import { collectPrintablePdfSources, createPrintPdfBlob } from '../printPdf.js';

it('keeps each measured page with its own context when a page is missing', async () => {
  collectPrintablePdfSources.mockResolvedValue(['blob:a', null, 'blob:c']);
  createPrintPdfBlob.mockResolvedValue(new Blob(['x'], { type: 'application/pdf' }));

  await runPdfGenerationBenchmark({
    documentRenderRef: { current: {} },
    pageNumbers: [1, 2, 3],
    baseOptions: { pageContexts: [1, 2, 3].map((originalPageNumber) => ({ originalPageNumber })) },
    config: { print: { pdf: { benchmark: {
      enabled: true,
      profile: 'focused',
      strategies: ['main-thread'],
      imageLoadConcurrencies: [0],
      iterations: 1,
      delayBetweenRunsMs: 0,
      maxRuns: 40,
      pageLimit: 80,
    } } } },
  });

  expect(createPrintPdfBlob).toHaveBeenCalledTimes(1);
  const [urls, options] = createPrintPdfBlob.mock.calls[0];
  expect(urls).toEqual(['blob:a', 'blob:c']);
  expect(options.pageContexts).toEqual([{ originalPageNumber: 1 }, { originalPageNumber: 3 }]);
});
