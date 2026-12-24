// @vitest-environment jsdom
// File: src/components/__tests__/ocrSearchBarRepeatedDocument.test.jsx
/**
 * A document listed twice: its two copies share the page keys, and the search still walks the
 * matches of both (DocumentToolbar/OcrSearchBar.jsx).
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import ViewerContext from '../../contexts/viewerContext.js';
import { makeOcrPageKey } from '../../utils/ocrPageKey.js';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => {
      let text = (options && options.defaultValue) || key;
      for (const [name, value] of Object.entries(options || {})) text = text.replace(`{${name}}`, String(value));
      return text;
    },
    i18n: { language: 'en', changeLanguage: () => Promise.resolve() },
  }),
}));

const { default: OcrSearchBar } = await import('../DocumentToolbar/OcrSearchBar.jsx');

/** Two pages, listed twice. */
const PAGES = [0, 1, 0, 1].map((pageIndex) => ({ sourceKey: 'doc', pageIndex }));
const done = () => ({
  status: 'done',
  words: [{ text: 'ord', bbox: { x0: 0, y0: 0, x1: 80, y1: 20 } }],
  imageWidth: 1000,
  imageHeight: 1000,
});
const CONTEXT = {
  ocrPages: { [makeOcrPageKey('doc', 0)]: done(), [makeOcrPageKey('doc', 1)]: done() },
  ocrEngineFailure: null,
  setOcrSearch: () => {},
};

let container;
let root;
let visited;

/** Show a page; a page the search asks for is shown at once, as in the viewer. */
const show = (pageNumber) => root.render(createElement(
  ViewerContext.Provider,
  { value: CONTEXT },
  createElement(OcrSearchBar, {
    pageNumber,
    setPageNumber: (next) => { visited.push(next); show(next); },
    allPages: PAGES,
  })
));
const input = () => container.querySelector('.toolbar-ocr-search-input');
const status = () => container.querySelector('.toolbar-ocr-search-status-short').textContent;
const enter = (init = {}) => act(() => {
  input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init }));
});

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  visited = [];
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => show(1));
  act(() => container.querySelector('[data-odv-ocr="status"]').click());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input(), 'ord');
    input().dispatchEvent(new Event('input', { bubbles: true }));
  });
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it('steps forwards through the matches of both copies of a document listed twice', () => {
  expect(status()).toBe('1/4');
  enter();
  enter();
  enter();
  expect(visited).toEqual([2, 3, 4]);
  expect(status()).toBe('4/4');
});

it('steps backwards through the matches of both copies of a document listed twice', () => {
  enter({ shiftKey: true });
  enter({ shiftKey: true });
  enter({ shiftKey: true });
  expect(visited).toEqual([4, 3, 2]);
  expect(status()).toBe('2/4');
});
