// @vitest-environment jsdom
// What a direct print does once print() has been called: it cleans up in a browser that sends no
// afterprint event, and a print() that throws is reported.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));

import { handlePrintAll } from '../printCore.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

/** Print two pages with the given print() and let their images load. */
async function printTwoPages(print) {
  const releasePrintableDataUrls = vi.fn();
  const onPrintError = vi.fn();
  const ref = { current: { getAllPrintableDataUrls: async () => ['blob:a', 'blob:b'], releasePrintableDataUrls } };
  await handlePrintAll(ref, { onPrintError });

  const frame = document.querySelector('iframe');
  frame.contentDocument.defaultView.print = print;
  for (const image of frame.contentDocument.querySelectorAll('.page-content img')) {
    image.dispatchEvent(new Event('load'));
  }
  await vi.advanceTimersByTimeAsync(1);
  expect(print).toHaveBeenCalledTimes(1);
  return { frame, onPrintError, releasePrintableDataUrls };
}

it('removes the print document and releases the pages when no afterprint event comes', async () => {
  const { frame, onPrintError, releasePrintableDataUrls } = await printTwoPages(vi.fn());
  expect(frame.isConnected).toBe(true);

  await vi.advanceTimersByTimeAsync(3000);

  expect(frame.isConnected).toBe(false);
  expect(releasePrintableDataUrls.mock.calls).toEqual([[['blob:a', 'blob:b']]]);
  expect(onPrintError).not.toHaveBeenCalled();
});

it('reports a print() that throws and cleans up at once', async () => {
  const failure = new Error('print refused');
  const { frame, onPrintError, releasePrintableDataUrls } = await printTwoPages(vi.fn(() => { throw failure; }));

  expect(onPrintError.mock.calls).toEqual([[failure]]);
  expect(frame.isConnected).toBe(false);
  expect(releasePrintableDataUrls.mock.calls).toEqual([[['blob:a', 'blob:b']]]);
});
