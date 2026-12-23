// @vitest-environment jsdom
// File: src/contexts/__tests__/themeSiteDefault.test.jsx
/**
 * The site's `theme.defaultMode` holds for as long as the browser has no stored theme choice: the
 * events that make ThemeProvider read the shared preference again must not replace it with the
 * operating system's theme.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '../ThemeProvider.jsx';

let mounted = null;

function clearStoredChoice() {
  window.localStorage.clear();
  window.sessionStorage.clear();
  for (const cookie of String(document.cookie).split(';')) {
    const name = cookie.split('=')[0]?.trim();
    if (name) document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // The operating system asks for the light theme.
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  clearStoredChoice();
});
afterEach(async () => {
  if (mounted) {
    await act(() => mounted.root.unmount());
    mounted.container.remove();
    mounted = null;
  }
  clearStoredChoice();
  delete window.__ODV_CONFIG__;
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-theme-mode');
  vi.unstubAllGlobals();
});

describe('theme.defaultMode with no stored choice', () => {
  it.each([
    ['dark', 'focus'],
    ['dark', 'pageshow'],
    ['normal', 'focus'],
  ])('%s stays after %s', async (defaultMode, eventType) => {
    window.__ODV_CONFIG__ = { theme: { defaultMode } };
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    mounted = { container, root };
    await act(() => root.render(createElement(ThemeProvider, null, createElement('span'))));
    expect(document.documentElement.dataset.theme).toBe(defaultMode);

    await act(() => { window.dispatchEvent(new Event(eventType)); });
    expect(document.documentElement.dataset.theme).toBe(defaultMode);
    expect(document.documentElement.dataset.themeMode).toBe(defaultMode);
  });
});
