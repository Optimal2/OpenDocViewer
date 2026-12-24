// @vitest-environment node
// File: src/utils/__tests__/pdfWorkerBatches.test.js
/**
 * A generated PDF that is split into batches: every page keeps its own header and footer, and every
 * batch is in the merged file, in order. Runs the real dispatcher and the real merge with a stand-in
 * worker that makes one empty PDF page per image. The page width tells which page it is.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';

const worker = vi.hoisted(() => ({ jobs: [] }));

vi.mock('../../workers/pdfWorker.js?worker', async () => {
  const pdfLib = await import('pdf-lib');
  const render = async (urls) => {
    const pdf = await pdfLib.PDFDocument.create();
    for (const url of urls) pdf.addPage([100 + Number(url.split('-')[1]), 100]);
    return new Blob([await pdf.save()], { type: 'application/pdf' });
  };
  return {
    default: class {
      async postMessage({ job }) {
        worker.jobs.push(job);
        const blob = await render(job.urls);
        this.onmessage?.({ data: { type: 'result', blob } });
      }
      terminate() {}
    },
  };
});
vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../printWatermark.js', () => ({ resolveWatermarkAssetSrc: () => null }));

import { createPrintPdfBlob } from '../printPdf.js';

const PAGE_COUNT = 10;
const pageNumbers = Array.from({ length: PAGE_COUNT }, (_value, index) => index + 1);
const pageUrls = pageNumbers.map((page) => `blob:page-${page}`);

/** Five batches of two pages for two workers. */
const createPdf = () => createPrintPdfBlob(pageUrls, {
  forWhom: 'Clinic',
  pageContexts: pageNumbers.map((page) => ({ documentId: `D${page}` })),
  printHeaderCfg: { enabled: true, template: 'Document {{doc.documentId}}, page {{page}} of {{totalPages}}' },
  printFooterCfg: { enabled: true, template: 'Printed for {{forWhom}}, document {{doc.documentId}}' },
  pdfCfg: { workerPageThreshold: 1, workerCount: 2, workerBatchSize: 2 },
});

const textOf = (lines) => lines.flat().map((segment) => segment.text).join('');

/** The text each worker gets for the pages it draws, as [page image, text] in page order. */
const textByPage = (key) => worker.jobs.flatMap((job) => (
  job.urls.map((url, index) => [url, textOf(job.pagePlans[index][key])])
));

beforeEach(() => {
  worker.jobs.length = 0;
  vi.stubGlobal('Worker', class {});
});
afterEach(() => vi.unstubAllGlobals());

describe('generated PDF in batches', () => {
  it('gives every page the header of its own document', async () => {
    await createPdf();
    expect(worker.jobs).toHaveLength(5);
    expect(textByPage('headerLines')).toEqual(pageNumbers.map((page) => (
      [`blob:page-${page}`, `Document D${page}, page ${page} of ${PAGE_COUNT}`]
    )));
  });

  it('gives every page the configured footer', async () => {
    await createPdf();
    expect(textByPage('footerLines')).toEqual(pageNumbers.map((page) => (
      [`blob:page-${page}`, `Printed for Clinic, document D${page}`]
    )));
  });

  it('merges every batch in page order when there are more batches than workers', async () => {
    const blob = await createPdf();
    const merged = await PDFDocument.load(new Uint8Array(await blob.arrayBuffer()));
    expect(merged.getPages().map((page) => page.getWidth() - 100)).toEqual(pageNumbers);
  });
});
