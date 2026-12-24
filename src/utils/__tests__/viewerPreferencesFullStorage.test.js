// @vitest-environment jsdom
// File: src/utils/__tests__/viewerPreferencesFullStorage.test.js
/**
 * A changed preference while localStorage takes no new values: the change is kept through the
 * cookie, and the stored preferences are not lost when there is no cookie either.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getThemeModePreference, setThemeModePreference, setThemePreference } from '../viewerPreferences.js';

const STORAGE_KEY = 'ODV_USER_PREFERENCES';
const STORED = JSON.stringify({ theme: 'light', themeMode: 'light' });

function clearStores() {
  window.localStorage.clear();
  document.cookie = `${STORAGE_KEY}=; Max-Age=0; Path=/`;
}

beforeEach(() => {
  clearStores();
  window.localStorage.setItem(STORAGE_KEY, STORED);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota exceeded'); });
});
afterEach(() => {
  vi.restoreAllMocks();
  delete document.cookie;
  clearStores();
});

it.each([
  ['setThemeModePreference', setThemeModePreference],
  ['setThemePreference', setThemePreference],
])('keeps the new value when localStorage is full: %s', (_name, setPreference) => {
  setPreference('normal');
  expect(getThemeModePreference()).toBe('normal');
});

it('keeps the stored preferences when neither localStorage nor the cookie takes the new value', () => {
  Object.defineProperty(document, 'cookie', { configurable: true, get: () => '', set: () => {} });
  setThemeModePreference('normal');
  expect(window.localStorage.getItem(STORAGE_KEY)).toBe(STORED);
});
