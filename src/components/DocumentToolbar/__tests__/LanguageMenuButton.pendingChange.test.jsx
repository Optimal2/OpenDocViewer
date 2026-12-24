// @vitest-environment jsdom
// File: src/components/DocumentToolbar/__tests__/LanguageMenuButton.pendingChange.test.jsx
/**
 * A language choice whose texts are still being fetched: i18next keeps the old language until they
 * have arrived, and only a new changeLanguage call replaces the choice.
 */
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const i18n = vi.hoisted(() => ({
  language: 'en',
  resolvedLanguage: 'en',
  isLanguageChangingTo: undefined,
  options: { supportedLngs: ['en', 'sv', 'cimode'] },
  changeLanguage: null,
}));

vi.mock('react-i18next', () => {
  const t = (key, options) => options?.defaultValue ?? key;
  return { useTranslation: () => ({ t, i18n }) };
});

import LanguageMenuButton from '../LanguageMenuButton.jsx';

let container;
let root;
let finishChange;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  i18n.isLanguageChangingTo = undefined;
  i18n.changeLanguage = vi.fn((language) => {
    i18n.isLanguageChangingTo = language;
    return new Promise((resolve) => { finishChange = resolve; });
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(createElement(LanguageMenuButton)); });
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  vi.unstubAllGlobals();
});

const menuButton = () => container.querySelector('button[aria-haspopup="menu"]');

/** Choose a language in the menu, which is opened first unless it is open already. */
async function choose(label) {
  if (!container.querySelector('[role="menu"]')) await act(async () => { menuButton().click(); });
  const item = [...container.querySelectorAll('[role="menuitemradio"]')]
    .find((entry) => entry.textContent.endsWith(label));
  await act(async () => { item.click(); });
}

it('takes back a language whose texts are still being fetched', async () => {
  await choose('Svenska');
  await choose('English');

  expect(i18n.changeLanguage.mock.calls).toEqual([['sv'], ['en']]);
});

it('changes nothing when the language in use is chosen', async () => {
  await choose('English');

  expect(i18n.changeLanguage).not.toHaveBeenCalled();
  expect(container.querySelector('[role="menu"]')).toBeNull();
});

it('leaves the focus alone when the texts arrive', async () => {
  await choose('Svenska');
  expect(container.querySelector('[role="menu"]')).toBeNull();
  expect(document.activeElement).toBe(menuButton());

  menuButton().blur();
  await act(async () => { finishChange(); });

  expect(document.activeElement).toBe(document.body);
});
