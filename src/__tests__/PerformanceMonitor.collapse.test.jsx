// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from '../../public/locales/en/common.json';
import PerformanceMonitor from '../PerformanceMonitor.jsx';
import ViewerContext from '../contexts/viewerContext.js';
import { PERF_OVERLAY_COLLAPSED_STORAGE_KEY } from '../utils/perfOverlayCollapsedPreference.js';

const collapseName = 'Collapse performance overlay';
const expandName = 'Expand performance overlay';

describe('PerformanceMonitor collapse', () => {
  let container;
  let root;
  let i18n;

  beforeEach(async () => {
    window.localStorage.clear();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    i18n = createInstance();
    await i18n.init({ lng: 'en', resources: { en: { common: en } } });
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setInterval', 'clearInterval'] });
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root?.unmount());
    container?.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  function renderOverlay() {
    act(() => {
      root.render(createElement(I18nextProvider, { i18n },
        createElement(ViewerContext.Provider, { value: { allPages: [] } },
          createElement(PerformanceMonitor))));
    });
  }

  function getButton(name) {
    const buttons = document.body.querySelectorAll(`button[aria-label="${name}"]`);
    expect(buttons, `button named "${name}"`).toHaveLength(1);
    return buttons[0];
  }

  function expectExpanded() {
    const panel = document.body.querySelector('[role="status"]');
    expect(panel?.textContent).toContain('FPS:');
    expect(panel?.contains(getButton(collapseName))).toBe(true);
  }

  function expectCollapsed() {
    const expandButton = getButton(expandName);
    expect(expandButton.textContent).toBe('Perf');
    expect([...container.childNodes]).toEqual([expandButton]);
    expect(document.body.querySelector('[role="status"]')).toBeNull();
    expect(document.body.textContent).toBe('Perf');
  }

  it('starts expanded when no preference is stored', () => {
    expect(window.localStorage.getItem(PERF_OVERLAY_COLLAPSED_STORAGE_KEY)).toBeNull();
    renderOverlay();
    expectExpanded();
  });

  it('collapses to a single expand button and persists true', () => {
    renderOverlay();
    act(() => getButton(collapseName).click());
    expectCollapsed();
    expect(window.localStorage.getItem(PERF_OVERLAY_COLLAPSED_STORAGE_KEY)).toBe('true');
  });

  it('starts collapsed when true is stored', () => {
    window.localStorage.setItem(PERF_OVERLAY_COLLAPSED_STORAGE_KEY, 'true');
    renderOverlay();
    expectCollapsed();
  });

  it('expands from the small button and persists false', () => {
    window.localStorage.setItem(PERF_OVERLAY_COLLAPSED_STORAGE_KEY, 'true');
    renderOverlay();
    act(() => getButton(expandName).click());
    expectExpanded();
    expect(window.localStorage.getItem(PERF_OVERLAY_COLLAPSED_STORAGE_KEY)).toBe('false');
  });

  it('stays expanded and usable if storage reads and writes throw', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });

    renderOverlay();
    expectExpanded();
    const collapseButton = getButton(collapseName);
    expect(() => act(() => collapseButton.click())).not.toThrow();
    expectExpanded();
    expect(getItem).toHaveBeenCalledWith(PERF_OVERLAY_COLLAPSED_STORAGE_KEY);
    expect(setItem).toHaveBeenCalledWith(PERF_OVERLAY_COLLAPSED_STORAGE_KEY, 'true');
  });
});
