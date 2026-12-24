// @vitest-environment jsdom
// File: src/logging/__tests__/userLoggerFormTransport.test.js
/** The form transport of the print log sends the reason and the recipient, each in its own field. */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import userLog from '../userLogger.js';

let fetchMock;

beforeEach(() => {
  fetchMock = vi.fn(() => Promise.resolve({ ok: true }));
  vi.stubGlobal('fetch', fetchMock);
  // Without sendBeacon the record goes through fetch, where the body can be read.
  vi.stubGlobal('navigator', { userAgent: 'test', language: 'en' });
  window.__ODV_CONFIG__ = { userLog: { enabled: true, endpoint: '/userlog/record', transport: 'form' } };
});

afterEach(() => {
  delete window.__ODV_CONFIG__;
  vi.unstubAllGlobals();
});

it('sends the reason and the recipient of a print in their own form fields', () => {
  userLog.submitPrint({ reason: 'Archive copy', forWhom: 'Reading room & desk' });

  expect(fetchMock).toHaveBeenCalledTimes(1);
  const { headers, body } = fetchMock.mock.calls[0][1];
  expect(headers['Content-Type']).toContain('application/x-www-form-urlencoded');
  expect(Object.fromEntries(new URLSearchParams(body))).toEqual({
    reason: 'Archive copy',
    forWhom: 'Reading room & desk',
  });
});
