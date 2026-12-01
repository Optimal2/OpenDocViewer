// @vitest-environment jsdom
// File: src/components/DocumentToolbar/__tests__/SettingsOverlayDialog.test.jsx
/**
 * The settings dialog (SettingsOverlayDialog.jsx): one place for what the user sets for the
 * viewer. Categories as a tab list; each setting reports its change at once; "Installation
 * default" is reported as null (no own value); the reading language shows only with the
 * read-aloud state provided; Escape closes and the focus goes back to the opener.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const changeLanguage = vi.fn(() => Promise.resolve());
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => {
      let text = (options && options.defaultValue) || key;
      for (const [name, value] of Object.entries(options || {})) text = text.replace(`{${name}}`, String(value));
      return text;
    },
    i18n: { language: 'sv', resolvedLanguage: 'sv', options: { supportedLngs: ['en', 'sv', 'cimode'] }, changeLanguage },
  }),
}));

const { default: SettingsOverlayDialog } = await import('../SettingsOverlayDialog.jsx');
const { default: ReadAloudContext } = await import('../../../contexts/readAloudContext.js');
const { default: ThemeContext } = await import('../../../contexts/themeContext.js');

const readAloudState = (overrides = {}) => ({
  languageTitle: 'Reading language',
  entries: [
    { value: '', label: 'Auto (svenska)', disabled: false },
    { value: 'sv', label: 'Svenska', disabled: false },
    { value: 'en', label: 'Engelska', disabled: true },
  ],
  selectedValue: '',
  currentLabel: 'Auto (svenska)',
  chooseLanguage: vi.fn(),
  ...overrides,
});

describe('SettingsOverlayDialog', () => {
  let container;
  let root;
  let theme;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    changeLanguage.mockClear();
    theme = {
      theme: 'light',
      themeMode: 'system',
      setThemeMode: vi.fn(),
      toolbarLargeButtons: true,
      setToolbarLargeButtons: vi.fn(),
    };
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = (props = {}, readAloud = null) => {
    act(() => {
      root.render(createElement(ThemeContext.Provider, { value: theme },
        createElement(ReadAloudContext.Provider, { value: readAloud },
          createElement(SettingsOverlayDialog, { isOpen: true, onClose: () => {}, ...props }))));
    });
  };

  // The dialog is rendered into document.body, not into the container.
  const dialog = () => document.querySelector('.odv-settings-dialog');
  const tabs = () => Array.from(dialog().querySelectorAll('[role="tab"]'));
  const panel = () => dialog().querySelector('[role="tabpanel"]');
  const click = (node) => act(() => { node.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  const choose = (select, value) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    act(() => {
      setter.call(select, value);
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
  };
  const selectFor = (labelText) => {
    const label = Array.from(panel().querySelectorAll('label')).find((node) => node.textContent === labelText);
    return label ? dialog().querySelector(`#${CSS.escape(label.htmlFor)}`) : null;
  };

  it('renders nothing while closed', () => {
    render({ isOpen: false });
    expect(dialog()).toBeNull();
  });

  it('is a modal dialog outside the toolbar, with three categories and General shown first', () => {
    render();
    const backdrop = document.querySelector('.odv-settings-backdrop');
    expect(backdrop.parentElement).toBe(document.body);
    expect(backdrop.getAttribute('role')).toBe('dialog');
    expect(backdrop.getAttribute('aria-modal')).toBe('true');
    expect(document.getElementById(backdrop.getAttribute('aria-labelledby')).textContent).toBe('Settings');
    // Viewer shortcuts stay off while the dialog is open.
    expect(backdrop.getAttribute('data-odv-shortcuts')).toBe('off');

    expect(tabs().map((tab) => tab.lastElementChild.textContent)).toEqual(['General', 'Printing', 'Viewing']);
    expect(tabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    expect(tabs().map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    expect(panel().getAttribute('aria-labelledby')).toBe(tabs()[0].id);
    expect(tabs()[0].getAttribute('aria-controls')).toBe(panel().id);
    // Only the selected category has a panel in the DOM, so only its tab names one.
    expect(tabs().slice(1).map((tab) => tab.getAttribute('aria-controls'))).toEqual([null, null]);
  });

  it('moves between the categories with a click and with the arrow keys', () => {
    render();
    click(tabs()[2]);
    expect(panel().dataset.settingsSection).toBe('view');
    expect(tabs()[2].getAttribute('aria-selected')).toBe('true');

    const press = (key) => act(() => {
      tabs().find((tab) => tab.getAttribute('aria-selected') === 'true')
        .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    });
    press('ArrowDown');
    expect(panel().dataset.settingsSection).toBe('general');
    expect(document.activeElement).toBe(tabs()[0]);
    press('ArrowUp');
    expect(panel().dataset.settingsSection).toBe('view');
    press('Home');
    expect(panel().dataset.settingsSection).toBe('general');
    press('End');
    expect(panel().dataset.settingsSection).toBe('view');
  });

  it('General: language, theme and toolbar size report their change', () => {
    render();
    const language = selectFor('Language');
    expect(Array.from(language.options).map((option) => option.value)).toEqual(['en', 'sv']);
    expect(language.value).toBe('sv');
    choose(language, 'en');
    expect(changeLanguage).toHaveBeenCalledWith('en');

    const group = panel().querySelector('[role="radiogroup"]');
    expect(document.getElementById(group.getAttribute('aria-labelledby')).textContent).toBe('Theme');
    const radios = Array.from(group.querySelectorAll('input[type="radio"]'));
    expect(radios.map((radio) => radio.closest('label').textContent)).toEqual(['System', 'Normal', 'Light', 'Dark']);
    expect(radios.find((radio) => radio.checked).value).toBe('system');
    click(radios[3]);
    expect(theme.setThemeMode).toHaveBeenCalledWith('dark');

    const checkbox = panel().querySelector('input[type="checkbox"]');
    expect(checkbox.checked).toBe(true);
    expect(checkbox.closest('label').textContent).toBe('Larger toolbar buttons');
    click(checkbox);
    expect(theme.setToolbarLargeButtons).toHaveBeenCalledWith(false);
  });

  it('General: the reading language shows only with the read-aloud state', () => {
    render();
    expect(selectFor('Reading language')).toBeNull();
    expect(dialog().querySelector('[data-odv-ocr]')).toBeNull();

    const state = readAloudState();
    render({}, state);
    const reading = selectFor('Reading language');
    expect(Array.from(reading.options).map((option) => [option.value, option.textContent, option.disabled])).toEqual([
      ['', 'Auto (svenska)', false],
      ['sv', 'Svenska', false],
      ['en', 'Engelska', true],
    ]);
    choose(reading, 'sv');
    expect(state.chooseLanguage).toHaveBeenCalledWith('sv');
    expect(changeLanguage).not.toHaveBeenCalled();
  });

  it('General: with no voice installed the reading language is a note, not a choice', () => {
    render({}, readAloudState({
      entries: [{ value: 'none', label: 'No voice installed', disabled: true }],
      selectedValue: 'none',
      currentLabel: 'No voice installed',
    }));
    const row = dialog().querySelector('[data-odv-ocr="read-setting"]');
    expect(row.querySelector('select')).toBeNull();
    // No control, so no label element pointing at one.
    expect(row.querySelector('label')).toBeNull();
    expect(row.textContent).toContain('No voice installed');
  });

  it('Printing: the scope names the installation value and reports no own value as null', () => {
    const onPrintDefaultModeChange = vi.fn();
    render({ userPrintDefaultMode: null, configuredPrintDefaultMode: 'all', onPrintDefaultModeChange });
    click(tabs()[1]);
    const scope = selectFor('Default print scope');
    expect(Array.from(scope.options).map((option) => [option.value, option.textContent])).toEqual([
      ['', 'Installation default (All pages)'],
      ['active', 'Active page'],
      ['all', 'All pages'],
    ]);
    expect(scope.value).toBe('');
    choose(scope, 'active');
    expect(onPrintDefaultModeChange).toHaveBeenLastCalledWith('active');

    render({ userPrintDefaultMode: 'active', configuredPrintDefaultMode: 'all', onPrintDefaultModeChange });
    expect(selectFor('Default print scope').value).toBe('active');
    choose(selectFor('Default print scope'), '');
    expect(onPrintDefaultModeChange).toHaveBeenLastCalledWith(null);
  });

  it('Viewing: the default zoom and the custom-size limits report their change', () => {
    const onDefaultZoomModeChange = vi.fn();
    const onCustomFitSizeLimitsChange = vi.fn();
    render({
      userDefaultZoomMode: 'FIT_PAGE',
      configuredDefaultZoomMode: 'FIT_WIDTH',
      onDefaultZoomModeChange,
      userCustomFitSizeLimits: { widthFactorPercent: 60, heightFactorPercent: null, actualSizeFactorPercent: null },
      onCustomFitSizeLimitsChange,
    });
    click(tabs()[2]);
    const zoom = selectFor('Default zoom/size');
    expect(zoom.options[0].textContent).toBe('Installation default (Fit to width)');
    expect(zoom.value).toBe('FIT_PAGE');
    choose(zoom, 'FIT_CUSTOM');
    expect(onDefaultZoomModeChange).toHaveBeenLastCalledWith('FIT_CUSTOM');
    choose(zoom, '');
    expect(onDefaultZoomModeChange).toHaveBeenLastCalledWith(null);

    const group = panel().querySelector('[role="group"]');
    expect(document.getElementById(group.getAttribute('aria-labelledby')).textContent).toBe('Custom size (max % of)');
    const width = group.querySelector('#odv-custom-fit-width-factor');
    expect(width.value).toBe('60%');
    act(() => {
      width.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onCustomFitSizeLimitsChange).toHaveBeenLastCalledWith({
      widthFactorPercent: 60,
      heightFactorPercent: null,
      actualSizeFactorPercent: null,
    });
  });

  it('closes on Escape, on the close buttons and on a click on the backdrop, not on a click inside', () => {
    const onClose = vi.fn();
    render({ onClose });
    act(() => {
      dialog().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    click(dialog().querySelector('.odv-help-close-icon'));
    click(dialog().querySelector('.odv-help-close-button'));
    expect(onClose).toHaveBeenCalledTimes(3);

    const mouseDown = (node) => act(() => { node.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
    mouseDown(panel());
    expect(onClose).toHaveBeenCalledTimes(3);
    mouseDown(document.querySelector('.odv-settings-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it('takes the focus when it opens, gives it back to the opener when it closes, and keeps its category', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    const returnFocusRef = { current: opener };
    render({ returnFocusRef });
    expect(document.activeElement).toBe(dialog());
    click(tabs()[1]);

    render({ returnFocusRef, isOpen: false });
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(opener);

    render({ returnFocusRef });
    expect(panel().dataset.settingsSection).toBe('print');
    opener.remove();
  });

  it('keeps Tab inside the dialog, with a radio group as one stop', () => {
    render();
    const tab = (shiftKey = false) => act(() => {
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true }));
    });
    const last = dialog().querySelector('.odv-help-close-button');
    const first = dialog().querySelector('.odv-help-close-icon');
    last.focus();
    tab();
    expect(document.activeElement).toBe(first);
    tab(true);
    expect(document.activeElement).toBe(last);
    // From the dialog itself (where the focus lands on opening) Shift+Tab goes to the last stop.
    dialog().focus();
    tab(true);
    expect(document.activeElement).toBe(last);
  });
});
