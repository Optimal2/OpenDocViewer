// @vitest-environment jsdom
// File: src/components/__tests__/printPipelineHeaderTime.test.jsx
/**
 * Prebuilt output uses creation time. On-demand output follows the current print time.
 * Runs the real pipeline, prebuild hook and header templates; only the drawing of the PDF is replaced.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

const printUtils = vi.hoisted(() => ({
  handlePdfOutput: vi.fn(),
  printPdfBlob: vi.fn(async () => {}),
  downloadPdfBlob: vi.fn(),
}));
const printPdf = vi.hoisted(() => ({
  collectPrintablePdfSources: vi.fn(async () => ['blob:page-1', 'blob:page-2']),
  createPrintPdfBlob: vi.fn(),
  releasePrintablePdfSources: vi.fn(),
}));

vi.mock('../../utils/printUtils.js', () => ({
  handlePrint: vi.fn(),
  handlePrintAll: vi.fn(),
  handlePrintRange: vi.fn(),
  handlePrintSequence: vi.fn(),
  handlePrintCurrentComparison: vi.fn(),
  handlePrintCompareOverlay: vi.fn(),
  handlePrintCompareCurtain: vi.fn(),
  handlePdfCurrent: vi.fn(),
  handlePdfCurrentComparison: vi.fn(),
  handlePdfCompareOverlay: vi.fn(),
  handlePdfCompareCurtain: vi.fn(),
  ...printUtils,
}));
vi.mock('../../utils/printPdf.js', () => printPdf);
vi.mock('../../logging/userLogger.js', () => ({ default: { submitPrint: vi.fn() } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));
vi.mock('react-i18next', () => {
  const t = (key, options) => (options && options.defaultValue) || key;
  const i18n = { language: 'sv' };
  return { useTranslation: () => ({ t, i18n }) };
});

import usePrintPipeline from '../DocumentToolbar/usePrintPipeline.js';
import { applyTemplateTokensEscaped, makeBaseTokenContext } from '../../utils/printTemplate.js';

/** What the print dialog submits for all pages without a reason. */
const ALL_PAGES = Object.freeze({
  mode: 'all',
  allScope: 'session',
  printBackend: 'pdf',
  printAction: 'print',
  reason: null,
  reasonSelection: { value: '' },
  forWhom: null,
  printFormat: null,
  printFormatValue: null,
  printFormatSelection: { value: '' },
  pdfOrientation: 'auto',
});

const documentRenderRef = { current: {} };
const compareRef = { current: null };
const viewerContainerRef = { current: null };
const pages = [{ documentId: 'doc-1' }, { documentId: 'doc-2' }];

let root;
let pipeline;
/** @type {Map<Blob, string>} The header and footer text of every PDF that was made. */
let printedText;

function Harness() {
  pipeline = usePrintPipeline({
    pageNumber: 1,
    totalPages: 2,
    allPages: pages,
    documentRenderRef,
    compareRef,
    viewerContainerRef,
  });
  return null;
}

/** The header and footer as printPdf.js makes them: from the options, at the time of the call. */
function makePdf(options) {
  const context = makeBaseTokenContext(null, '', '', '', { printedAt: options.printedAt });
  const text = [options.printHeaderCfg, options.printFooterCfg]
    .map((cfg) => (cfg.enabled === false ? '' : applyTemplateTokensEscaped(cfg.template, context)))
    .join('');
  const blob = new Blob(['%PDF'], { type: 'application/pdf' });
  printedText.set(blob, text);
  return blob;
}

const setClock = (hours, minutes) => vi.setSystemTime(new Date(2026, 2, 4, hours, minutes));
const flush = () => act(async () => { await vi.runAllTimersAsync(); });
const sentToPrinter = () => printUtils.printPdfBlob.mock.calls.map(([blob]) => printedText.get(blob));

async function mount({ printHeader, printFooter, prebuild = false }) {
  vi.stubGlobal('__ODV_CONFIG__', {
    printHeader,
    printFooter,
    userLog: { ui: { showReasonWhen: 'never' } },
    print: { pdf: { prebuildAllPages: { enabled: prebuild, languages: ['sv'], startDelayMs: 10 } } },
  });
  await act(async () => root.render(createElement(Harness)));
  await flush();
}

async function printAllPages() {
  await act(async () => pipeline.handlePrintSubmit(ALL_PAGES));
  await flush();
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  setClock(9, 0);
  vi.clearAllMocks();
  printedText = new Map();
  printUtils.handlePdfOutput.mockImplementation(async (_ref, _pageNumbers, options) => makePdf(options));
  printPdf.createPrintPdfBlob.mockImplementation(async (_urls, options) => makePdf(options));
  root = createRoot(document.createElement('div'));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a repeated PDF print', () => {
  it('shows the later time in the header at a later minute', async () => {
    await mount({ printHeader: { enabled: true, template: '{{date}} {{time}}' } });
    await printAllPages();
    setClock(9, 5);
    await printAllPages();
    expect(sentToPrinter()).toEqual(['2026-03-04 09:00', '2026-03-04 09:05']);
  });

  it('shows the later time in the footer at a later minute', async () => {
    await mount({ printFooter: { enabled: true, template: '{{time}}' } });
    await printAllPages();
    setClock(9, 5);
    await printAllPages();
    expect(sentToPrinter()).toEqual(['09:00', '09:05']);
  });

  it('reuses the kept PDF within the same minute', async () => {
    await mount({ printHeader: { enabled: true, template: '{{date}} {{time}}' } });
    await printAllPages();
    await printAllPages();
    expect(printUtils.handlePdfOutput).toHaveBeenCalledTimes(1);
    expect(sentToPrinter()).toEqual(['2026-03-04 09:00', '2026-03-04 09:00']);
  });

  it.each([
    ['with only the date in the header, later the same day', { enabled: true, template: '{{date}}' }],
    ['with no date or time in the header', { enabled: true, template: 'Archive copy' }],
  ])('reuses the kept PDF %s', async (_label, printHeader) => {
    await mount({ printHeader });
    await printAllPages();
    setClock(15, 30);
    await printAllPages();
    expect(printUtils.handlePdfOutput).toHaveBeenCalledTimes(1);
    expect(printUtils.printPdfBlob).toHaveBeenCalledTimes(2);
  });

  it('reuses the kept PDF with the header off', async () => {
    await mount({ printHeader: { enabled: false, template: '{{date}} {{time}}' } });
    await printAllPages();
    setClock(15, 30);
    await printAllPages();
    expect(printUtils.handlePdfOutput).toHaveBeenCalledTimes(1);
    expect(printUtils.printPdfBlob).toHaveBeenCalledTimes(2);
  });

  it('shows the time of the print when the minute changes while the PDF is made', async () => {
    // The page images take 90 seconds to collect; the header is made after that.
    printUtils.handlePdfOutput.mockImplementationOnce(async (_ref, _pageNumbers, options) => {
      await new Promise((resolve) => { setTimeout(resolve, 90000); });
      return makePdf(options);
    });
    await mount({ printHeader: { enabled: true, template: '{{time}}' } });
    await printAllPages();
    await printAllPages();
    expect(sentToPrinter()).toEqual(['09:00', '09:01']);
  });
});

it('drops an oversized PDF instead of retaining it for a repeat', async () => {
  await mount({ printHeader: { enabled: false } });
  const blob = new Blob(['large']);
  Object.defineProperty(blob, 'size', { value: 100 * 1024 * 1024 });
  printUtils.handlePdfOutput.mockResolvedValueOnce(blob);
  await printAllPages();
  await printAllPages();
  expect(printUtils.handlePdfOutput).toHaveBeenCalledTimes(2);
});

describe('a PDF built in advance', () => {
  it('retains its creation time at a later minute', async () => {
    await mount({ prebuild: true, printHeader: { enabled: true, template: '{{time}}' } });
    expect(pipeline.pdfPrebuildStatus.state).toBe('ready');
    setClock(9, 5);
    await printAllPages();
    expect(printUtils.handlePdfOutput).not.toHaveBeenCalled();
    expect(sentToPrinter()).toEqual(['09:00']);
  });

  it('is used within the same minute', async () => {
    await mount({ prebuild: true, printHeader: { enabled: true, template: '{{time}}' } });
    await printAllPages();
    expect(printUtils.handlePdfOutput).not.toHaveBeenCalled();
    expect(sentToPrinter()).toEqual(['09:00']);
  });

  it('is used whatever the time without a date or time in the header', async () => {
    await mount({ prebuild: true, printHeader: { enabled: true, template: 'Archive copy' } });
    setClock(15, 30);
    await printAllPages();
    expect(printUtils.handlePdfOutput).not.toHaveBeenCalled();
    expect(sentToPrinter()).toEqual(['Archive copy']);
  });

  it('is used whatever the time with the header off', async () => {
    await mount({ prebuild: true, printHeader: { enabled: false, template: '{{time}}' } });
    setClock(15, 30);
    await printAllPages();
    expect(printUtils.handlePdfOutput).not.toHaveBeenCalled();
    expect(sentToPrinter()).toEqual(['']);
  });
});
