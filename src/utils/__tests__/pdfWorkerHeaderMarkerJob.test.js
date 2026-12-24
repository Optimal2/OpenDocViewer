// @vitest-environment node
// `print.format.headerMarker` must reach the job of every PDF worker. Runs the real dispatcher with
// a stand-in worker that records its job.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const worker = vi.hoisted(() => ({ jobs: [] }));

vi.mock('../../workers/pdfWorker.js?worker', () => ({
  default: class {
    postMessage({ job }) {
      worker.jobs.push(job);
      queueMicrotask(() => this.onmessage?.({
        data: { type: 'result', blob: new Blob(['%PDF'], { type: 'application/pdf' }) },
      }));
    }
    terminate() {}
  },
}));
vi.mock('pdf-lib', () => ({
  PDFDocument: {
    create: async () => ({ copyPages: async () => [], addPage: () => {}, save: async () => new Uint8Array(1) }),
    load: async () => ({ getPageIndices: () => [] }),
  },
}));
vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('../printWatermark.js', () => ({ resolveWatermarkAssetSrc: () => null }));

import { createPdfWithWorkerDispatcher } from '../pdfWorkerDispatcher.js';
import { createPrintPdfBlob } from '../printPdf.js';

const PAGE_URL = 'data:image/png;base64,AA==';

beforeEach(() => {
  worker.jobs.length = 0;
  vi.stubGlobal('Worker', class {});
});
afterEach(() => vi.unstubAllGlobals());

it.each([true, false])('puts headerMarkerEnabled %s in every batch job', async (headerMarkerEnabled) => {
  await createPdfWithWorkerDispatcher({
    urls: Array(4).fill(PAGE_URL),
    pagePlans: Array(4).fill({}),
    pdfCfg: {},
    headerMarkerEnabled,
    workerPlan: { workerCount: 2, batchSize: 2, partialMergeEnabled: true },
  });
  expect(worker.jobs.map((job) => job.headerMarkerEnabled)).toEqual([headerMarkerEnabled, headerMarkerEnabled]);
});

it.each([
  ['enabled', { headerMarker: { enabled: true } }, true],
  ['disabled', { headerMarker: { enabled: false } }, false],
  ['not configured', {}, false],
])('passes a header marker that is %s on to the worker', async (_label, printFormatCfg, expected) => {
  await createPrintPdfBlob([PAGE_URL], { printFormatCfg, pdfCfg: { workerPageThreshold: 1 } });
  expect(worker.jobs.map((job) => job.headerMarkerEnabled)).toEqual([expected]);
});
