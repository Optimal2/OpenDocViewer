// @vitest-environment node
// The {{now}} token has the same format in every browser language.
import { afterEach, expect, it, vi } from 'vitest';
import { makeBaseTokenContext } from '../printTemplate.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('writes now as the date and the time, whatever the browser language is', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 2, 4, 9, 5));
  vi.spyOn(Date.prototype, 'toLocaleString').mockReturnValue('3/4/2026, 9:05:00 AM');

  const { now, date, time } = makeBaseTokenContext(undefined, '', '');

  expect(now).toBe('2026-03-04 09:05');
  expect(now).toBe(`${date} ${time}`);
});
