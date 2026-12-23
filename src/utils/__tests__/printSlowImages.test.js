// @vitest-environment jsdom
// Direct print waits for its page images: the hidden iframe must outlive a slow image load, or
// print() is never called and nothing tells the user.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('i18next', () => ({ default: { t: (key, options) => options?.defaultValue ?? key } }));
vi.mock('dompurify', () => ({ default: { sanitize: (value) => value } }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}));

import { handlePrintAll } from '../printCore.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

it('prints when the page images take ten seconds to load', async () => {
  const releasePrintableDataUrls = vi.fn();
  const ref = {
    current: {
      getAllPrintableDataUrls: async () => ['blob:slow-a', 'blob:slow-b'],
      releasePrintableDataUrls,
    },
  };
  await handlePrintAll(ref, {});

  const frame = document.querySelector('iframe');
  const images = Array.from(frame.contentDocument.querySelectorAll('.page-content img'));
  expect(images).toHaveLength(2);
  const print = vi.fn();
  frame.contentDocument.defaultView.print = print;

  await vi.advanceTimersByTimeAsync(10000);
  // Precondition: nothing has loaded yet, so nothing can have been printed.
  expect(print).not.toHaveBeenCalled();
  expect(frame.isConnected).toBe(true);
  expect(releasePrintableDataUrls).not.toHaveBeenCalled();

  for (const image of images) image.dispatchEvent(new Event('load'));
  await vi.advanceTimersByTimeAsync(1);
  expect(print).toHaveBeenCalledTimes(1);
});
