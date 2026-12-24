// @vitest-environment jsdom
// File: src/components/DocumentToolbar/__tests__/AboutOverlayDialog.runningWork.test.jsx
/**
 * Work the About dialog has started and that is still running when something else happens: the
 * user changes language during a reload of the resource files, or the toolbar with the dialog goes
 * away during a benchmark.
 */
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const i18n = vi.hoisted(() => ({
  language: 'sv',
  resolvedLanguage: 'sv',
  isLanguageChangingTo: undefined,
  reloadResources: null,
  changeLanguage: null,
}));

vi.mock('react-i18next', () => {
  const t = (key, options) => options?.defaultValue ?? key;
  return { useTranslation: () => ({ t, i18n }) };
});

import AboutOverlayDialog from '../AboutOverlayDialog.jsx';

let container;
let root;
let finishReload;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.localStorage.clear();
  i18n.language = 'sv';
  i18n.resolvedLanguage = 'sv';
  i18n.isLanguageChangingTo = undefined;
  i18n.reloadResources = vi.fn(() => new Promise((resolve) => { finishReload = resolve; }));
  i18n.changeLanguage = vi.fn(async (language) => {
    i18n.language = language;
    i18n.resolvedLanguage = language;
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => { root?.unmount(); });
  container.remove();
  vi.unstubAllGlobals();
});

const render = (props = {}) => act(async () => {
  root.render(createElement(AboutOverlayDialog, { isOpen: true, onClose: () => {}, ...props }));
});

const press = (label) => act(async () => {
  [...container.querySelectorAll('button')].find((button) => button.textContent === label).click();
});

it('keeps a language chosen while the resource files are reloaded', async () => {
  await render();
  await press('Reload resource files');
  expect(i18n.reloadResources).toHaveBeenCalledWith(['sv'], ['common']);

  i18n.language = 'en';
  i18n.resolvedLanguage = 'en';
  await act(async () => { finishReload(); });

  expect(i18n.changeLanguage.mock.calls).toEqual([['en']]);
});

it('keeps a language whose texts are still being fetched when the reload ends', async () => {
  await render();
  await press('Reload resource files');

  i18n.isLanguageChangingTo = 'en';
  await act(async () => { finishReload(); });

  expect(i18n.changeLanguage.mock.calls).toEqual([['en']]);
});

it('shows the reloaded texts in the same language when it was not changed', async () => {
  await render();
  await press('Reload resource files');
  await act(async () => { finishReload(); });
  expect(i18n.changeLanguage.mock.calls).toEqual([['sv']]);
});

it.each([
  ['PDF benchmark', 'benchmarkEnabled', 'onRunPdfBenchmark'],
  ['render/decode benchmark', 'renderBenchmarkEnabled', 'onRunRenderBenchmark'],
  ['OCR benchmark', 'ocrBenchmarkEnabled', 'onRunOcrBenchmark'],
  ['OCR boost benchmark', 'ocrBoostBenchmarkEnabled', 'onRunOcrBoostBenchmark'],
])('stops a running %s when the toolbar goes away', async (name, enabled, onRun) => {
  const run = vi.fn(() => new Promise(() => {}));
  await render({ [enabled]: true, [onRun]: run });
  await press(`Run ${name}`);
  expect(run).toHaveBeenCalledTimes(1);
  const { signal } = run.mock.calls[0][0];
  expect(signal?.aborted).toBe(false);

  // Closing the dialog leaves the run going, as before.
  await render({ isOpen: false, [enabled]: true, [onRun]: run });
  expect(signal.aborted).toBe(false);

  await act(async () => { root.unmount(); });
  root = null;
  expect(signal.aborted).toBe(true);
});
