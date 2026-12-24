// @vitest-environment jsdom
// File: src/components/DocumentToolbar/__tests__/ManualOverlayDialog.heldEscape.test.js
//
// Escape in the manual closes one thing per press: a press that closed the contents list does not
// go on to close the dialog while the key is held (the browser sends keydown with `repeat` set).
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => {
  const t = (key, options) => options?.defaultValue ?? key;
  const i18n = { language: 'en', resolvedLanguage: 'en' };
  return { useTranslation: () => ({ t, i18n }) };
});

import ManualOverlayDialog from '../ManualOverlayDialog.jsx';

let container;
let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.__ODV_GET_CONFIG__ = () => ({});
  vi.stubGlobal('fetch', async (url) => ({
    ok: true, url: String(url), text: async () => '<h2 id="start">Start</h2><p>Text</p><h2 id="print">Print</h2>',
  }));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete window.__ODV_GET_CONFIG__;
  vi.unstubAllGlobals();
});

async function pressEscape(repeat) {
  const event = new KeyboardEvent('keydown', { key: 'Escape', repeat, bubbles: true, cancelable: true });
  await act(async () => { document.body.dispatchEvent(event); });
  return event;
}

it('closes the contents list with Escape and the dialog only on a new press', async () => {
  const onClose = vi.fn();
  await act(async () => root.render(createElement(ManualOverlayDialog, { isOpen: true, onClose })));
  const toggle = () => container.querySelector('.odv-manual-toc-toggle');
  const list = () => container.querySelector('nav.odv-manual-toc');
  await vi.waitFor(async () => {
    await act(async () => {});
    expect(toggle()).not.toBeNull();
  }, { timeout: 4000 });
  await act(async () => { toggle().click(); });
  expect(list().classList.contains('is-open')).toBe(true);

  await pressEscape(false);
  expect(list().classList.contains('is-open')).toBe(false);
  const repeat = await pressEscape(true);
  expect(onClose).not.toHaveBeenCalled();
  expect(repeat.defaultPrevented).toBe(true);
  await pressEscape(false);
  expect(onClose).toHaveBeenCalledTimes(1);
});
