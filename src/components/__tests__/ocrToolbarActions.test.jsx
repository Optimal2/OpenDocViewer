// @vitest-environment jsdom
// File: src/components/__tests__/ocrToolbarActions.test.jsx
/**
 * The toolbar's OCR group (DocumentToolbar/OcrToolbarActions.jsx): a separator first, then the
 * search with `searchEnabled` from `ocr.search.enabled` and `ctrlFOverride` from
 * `ocr.search.overridesCtrlF`, each switch on its own. Read-aloud is no toolbar button any more
 * (it lives in the page's context menu and the settings dialog). The search is a stub here; its
 * own behaviour has its own tests. While two pages are compared (`suspended`) the group keeps
 * its place with a greyed button and the search is not mounted.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, options) => (options && options.defaultValue) || key }),
}));

const config = { current: {} };
vi.mock('../../utils/runtimeConfig.js', async (importOriginal) => {
  const actual = await importOriginal();
  const withConfig = (name) => (cfg) => actual[name](cfg === undefined ? config.current : cfg);
  return {
    ...actual,
    isOcrEnabled: withConfig('isOcrEnabled'),
    isOcrSearchEnabled: withConfig('isOcrSearchEnabled'),
    isOcrSearchCtrlFOverrideEnabled: withConfig('isOcrSearchCtrlFOverrideEnabled'),
  };
});
vi.mock('../DocumentToolbar/OcrSearchBar.jsx', () => ({
  default: ({ searchEnabled, ctrlFOverride, pageNumber }) => createElement('div', {
    'data-odv-ocr': 'search',
    'data-search-enabled': String(searchEnabled),
    'data-ctrl-f': String(ctrlFOverride),
    'data-page': String(pageNumber),
  }),
}));

const { default: OcrToolbarActions } = await import('../DocumentToolbar/OcrToolbarActions.jsx');

describe('OcrToolbarActions', () => {
  let container;
  let root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    config.current = {};
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = (props = {}) => {
    act(() => {
      root.render(createElement(OcrToolbarActions, { pageNumber: 3, setPageNumber: vi.fn(), allPages: [{}, {}, {}], ...props }));
    });
  };
  const group = () => container.querySelector('.toolbar-ocr-actions');
  const search = () => container.querySelector('[data-odv-ocr="search"]');

  it('mounts a separator and the search with the shipped defaults, enabled and with Ctrl+F left to the browser', () => {
    config.current = { ocr: { enabled: true } };
    render();
    expect(group().getAttribute('data-ocr-search')).toBe('on');
    expect(group().getAttribute('data-ocr-search-ctrl-f')).toBe('off');
    // The separator comes first, as between the toolbar's other groups.
    expect(group().firstElementChild.classList.contains('separator')).toBe(true);
    // No read-aloud button: that entry lives in the page's context menu.
    expect(container.querySelector('[data-odv-ocr="read"]')).toBeNull();
    expect(group().children.length).toBe(2);
    expect(search().getAttribute('data-search-enabled')).toBe('true');
    expect(search().getAttribute('data-ctrl-f')).toBe('false');
    expect(search().getAttribute('data-page')).toBe('3');
    expect(group().getAttribute('data-ocr-placement')).toBe('toolbar');
    expect(group().classList.contains('toolbar-ocr-actions--end')).toBe(false);
  });

  it('while two pages are compared the group keeps its place with a greyed button and no search', () => {
    config.current = { ocr: { enabled: true, search: { overridesCtrlF: true } } };
    render({ placement: 'end', suspended: true });
    expect(group().getAttribute('data-ocr-placement')).toBe('end');
    expect(group().getAttribute('data-ocr-search')).toBe('suspended');
    expect(group().getAttribute('data-ocr-search-ctrl-f')).toBe('off');
    // The search itself (the stub) is not mounted: its field, its Ctrl+F and its state are gone.
    expect(container.querySelector('[data-search-enabled]')).toBeNull();
    const button = container.querySelector('[data-odv-ocr="status"]');
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('data-ocr-state')).toBe('suspended');
    expect(button.classList.contains('toolbar-ocr-search-toggle')).toBe(true);
    expect(button.classList.contains('is-status-only')).toBe(false);
    expect(button.querySelector('.material-icons').textContent).toBe('search');
    expect(button.title).toBe('Search in the recognised text · Not available while two pages are compared');
    expect(button.getAttribute('aria-label')).toBe(button.title);
    // The same nesting as the search, so the toolbar's spacing rules apply unchanged.
    expect(button.parentElement.classList.contains('toolbar-ocr-search')).toBe(true);
    expect(button.parentElement.parentElement).toBe(group());

    // Back to one page: the search is mounted again.
    render({ placement: 'end', suspended: false });
    expect(group().getAttribute('data-ocr-search')).toBe('on');
    expect(container.querySelector('[data-search-enabled]')).not.toBeNull();
    expect(container.querySelector('[data-ocr-state="suspended"]')).toBeNull();
  });

  it('the greyed button follows the mode: the document\'s own text without OCR, the indicator with the search off', () => {
    config.current = { pdfTextLayer: { enabled: true } };
    render({ suspended: true });
    expect(container.querySelector('[data-odv-ocr="status"]').title)
      .toBe('Search in the document’s text · Not available while two pages are compared');
    // In the toolbar's own row the separator still comes first.
    expect(group().firstElementChild.classList.contains('separator')).toBe(true);

    config.current = { ocr: { enabled: true, search: { enabled: false } } };
    render({ suspended: true });
    const indicator = container.querySelector('[data-odv-ocr="status"]');
    expect(indicator.disabled).toBe(true);
    // An indicator still: the class that keeps its cursor ordinary.
    expect(indicator.classList.contains('is-status-only')).toBe(true);
    expect(indicator.querySelector('.material-icons').textContent).toBe('text_fields');
    expect(indicator.title).toBe('The pages’ text is off while two pages are compared');
  });

  it('at the toolbar\'s end it is the search alone, marked for the mirrored layout', () => {
    config.current = { ocr: { enabled: true } };
    render({ placement: 'end' });
    expect(group().getAttribute('data-ocr-placement')).toBe('end');
    expect(group().classList.contains('toolbar-ocr-actions--end')).toBe(true);
    // No separator: the end group is one tight group.
    expect(group().querySelector('.separator')).toBeNull();
    expect(group().children.length).toBe(1);
    expect(search().getAttribute('data-search-enabled')).toBe('true');
    expect(search().getAttribute('data-page')).toBe('3');
  });

  it('hands the search its off switch for ocr.search.enabled: false', () => {
    config.current = { ocr: { enabled: true, search: { enabled: false } } };
    render();
    expect(group().getAttribute('data-ocr-search')).toBe('off');
    expect(search().getAttribute('data-search-enabled')).toBe('false');
  });

  it('hands Ctrl+F to the search for ocr.search.overridesCtrlF: true, but never while the search is off', () => {
    config.current = { ocr: { enabled: true, search: { overridesCtrlF: true } } };
    render();
    expect(group().getAttribute('data-ocr-search-ctrl-f')).toBe('on');
    expect(search().getAttribute('data-ctrl-f')).toBe('true');

    config.current = { ocr: { enabled: true, search: { enabled: false, overridesCtrlF: true } } };
    render();
    expect(group().getAttribute('data-ocr-search-ctrl-f')).toBe('off');
    expect(search().getAttribute('data-ctrl-f')).toBe('false');
  });

  it('turns the search off only for the literal false, so a string keeps it', () => {
    config.current = { ocr: { enabled: true, search: { enabled: 'false' } } };
    render();
    expect(search().getAttribute('data-search-enabled')).toBe('true');
  });
});
