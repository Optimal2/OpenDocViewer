// @vitest-environment jsdom
// File: src/components/DocumentToolbar/__tests__/ToolbarEndActions.test.jsx
/**
 * The end group of a toolbar (ToolbarEndActions.jsx): the settings button and the help menu
 * with the three dialogs they open. The group keeps which dialog is open and the user's print
 * default; the caller's children come first in it; the About dialog gets the caller's
 * benchmark props, or none.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en', resolvedLanguage: 'en' },
  }),
}));

/** The props each dialog was last rendered with. */
const dialogs = vi.hoisted(() => ({ settings: null, manual: null, about: null }));
vi.mock('../SettingsOverlayDialog.jsx', () => ({
  default: (props) => { dialogs.settings = props; return props.isOpen ? createElement('div', { 'data-dialog': 'settings' }) : null; },
}));
vi.mock('../ManualOverlayDialog.jsx', () => ({
  default: (props) => { dialogs.manual = props; return props.isOpen ? createElement('div', { 'data-dialog': 'manual' }) : null; },
}));
vi.mock('../AboutOverlayDialog.jsx', () => ({
  default: (props) => { dialogs.about = props; return props.isOpen ? createElement('div', { 'data-dialog': 'about' }) : null; },
}));

const preferences = vi.hoisted(() => ({ mode: null }));
vi.mock('../../../utils/viewerPreferences.js', () => ({
  getPrintDefaultModePreference: () => preferences.mode,
  setPrintDefaultModePreference: (mode) => { preferences.mode = mode; },
  clearPrintDefaultModePreference: () => { preferences.mode = null; },
}));

const { default: ToolbarEndActions } = await import('../ToolbarEndActions.jsx');

describe('ToolbarEndActions', () => {
  let container;
  let root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    preferences.mode = null;
  });

  afterEach(async () => {
    await act(async () => { root.unmount(); });
    container.remove();
  });

  const render = async (props = {}, children = null) => {
    await act(async () => { root.render(createElement(ToolbarEndActions, props, children)); });
  };
  const click = async (node) => {
    await act(async () => { node.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  };
  const open = () => Array.from(container.querySelectorAll('[data-dialog]')).map((node) => node.getAttribute('data-dialog'));

  it('is one group: the children first, then settings, then help', async () => {
    await render({}, createElement('span', { className: 'first' }));
    const group = container.querySelector('.toolbar-end-actions');
    expect(Array.from(group.children).map((node) => node.className)).toEqual(['first', 'toolbar-menu-shell', 'toolbar-menu-shell']);
    expect(group.querySelector('.settings-button').getAttribute('aria-label')).toBe('Settings');
    expect(group.querySelector('.help-button').getAttribute('aria-label')).toBe('Open help menu');
    // The dialogs are beside the group, not in it, and none is open.
    expect(open()).toEqual([]);
  });

  it('opens the settings from the gear, and hands the gear back for focus', async () => {
    const onDefaultZoomModeChange = vi.fn();
    await render({ userDefaultZoomMode: 'FIT_PAGE', configuredDefaultZoomMode: 'FIT_WIDTH', onDefaultZoomModeChange });
    const gear = container.querySelector('.settings-button');
    await click(gear);
    expect(open()).toEqual(['settings']);
    expect(dialogs.settings.returnFocusRef.current).toBe(gear);
    expect(dialogs.settings.userDefaultZoomMode).toBe('FIT_PAGE');
    expect(dialogs.settings.configuredDefaultZoomMode).toBe('FIT_WIDTH');
    expect(dialogs.settings.onDefaultZoomModeChange).toBe(onDefaultZoomModeChange);
    await act(async () => { dialogs.settings.onClose(); });
    expect(open()).toEqual([]);
  });

  it('keeps the user\'s print default: a choice is stored and shown, and the installation default clears it', async () => {
    await render();
    expect(dialogs.settings.userPrintDefaultMode).toBeNull();
    await act(async () => { dialogs.settings.onPrintDefaultModeChange('all'); });
    expect(preferences.mode).toBe('all');
    expect(dialogs.settings.userPrintDefaultMode).toBe('all');
    await act(async () => { dialogs.settings.onPrintDefaultModeChange(null); });
    expect(preferences.mode).toBeNull();
    expect(dialogs.settings.userPrintDefaultMode).toBeNull();
  });

  it('opens the manual and About from the help menu, and hands the help button back for focus', async () => {
    await render({ statusLedState: 'ready', statusLedTitle: 'Ready' });
    const help = container.querySelector('.help-button');
    await click(help);
    const items = Array.from(container.querySelectorAll('[role="menuitem"]'));
    expect(items.map((node) => node.textContent)).toEqual(['menu_bookManual', 'infoAbout OpenDocViewer']);
    await click(items[0]);
    expect(open()).toEqual(['manual']);
    expect(dialogs.manual.returnFocusRef.current).toBe(help);
    await act(async () => { dialogs.manual.onClose(); });
    await click(help);
    await click(Array.from(container.querySelectorAll('[role="menuitem"]'))[1]);
    expect(open()).toEqual(['about']);
  });

  it('gives the About dialog the caller\'s benchmarks, and none without them', async () => {
    const onRunPdfBenchmark = vi.fn();
    await render({ about: { benchmarkEnabled: true, onRunPdfBenchmark } });
    expect(dialogs.about.benchmarkEnabled).toBe(true);
    expect(dialogs.about.onRunPdfBenchmark).toBe(onRunPdfBenchmark);
    await render({});
    expect(dialogs.about.benchmarkEnabled).toBeUndefined();
    expect(dialogs.about.onRunPdfBenchmark).toBeUndefined();
  });
});
