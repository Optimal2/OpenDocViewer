// @vitest-environment jsdom
// File: src/app/__tests__/AppBootstrap.sessionFailure.test.jsx
/**
 * An explicit session URL that cannot be loaded shows a message instead of the demo launcher.
 * The real startup detection runs; only the network answer is replaced.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('../../i18n.js', () => ({}));
vi.mock('react-i18next', () => {
  const t = (key, options) => options?.defaultValue || key;
  return { useTranslation: () => ({ ready: true, t }) };
});
vi.mock('../OpenDocViewer.jsx', () => ({ default: () => null }));

const { default: AppBootstrap } = await import('../AppBootstrap.jsx');

let container;
let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function open(address) {
  window.history.replaceState(null, '', address);
  await act(async () => { root.render(createElement(AppBootstrap)); });
  await vi.waitFor(async () => {
    await act(async () => { await Promise.resolve(); });
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();
  });
}

it.each([
  ['401', { ok: false, status: 401, statusText: 'Unauthorized', text: async () => '' }],
  ['404', { ok: false, status: 404, statusText: 'Not Found', text: async () => '' }],
  ['an answer that is not JSON', { ok: true, status: 200, statusText: 'OK', text: async () => 'not json' }],
])('shows a message, not the demo launcher, when the session URL answers with %s', async (_name, response) => {
  const fetchMock = vi.fn(async () => response);
  vi.stubGlobal('fetch', fetchMock);
  await open('/?sessionurl=/fake-session.json');

  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(container.querySelector('#endNumber')).toBeNull();
  expect(container.querySelector('[role="alert"]')?.textContent?.trim()).toBeTruthy();
});

it('still shows the demo launcher when nothing was requested', async () => {
  await open('/');
  expect(container.querySelector('#endNumber')).not.toBeNull();
  expect(container.querySelector('[role="alert"]')).toBeNull();
});
