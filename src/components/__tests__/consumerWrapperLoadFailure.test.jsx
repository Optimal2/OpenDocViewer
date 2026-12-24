// @vitest-environment jsdom
// File: src/components/__tests__/consumerWrapperLoadFailure.test.jsx
/**
 * The script of the document view cannot be fetched when a narrow window is widened. Only that part
 * is replaced by a message, whose one way on is a reload: rendering a failed lazy part again gives
 * the same error every time.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import ErrorBoundary from '../../ErrorBoundary.jsx';
import ViewerContext from '../../contexts/viewerContext.js';
import DocumentConsumerWrapper from '../DocumentConsumerWrapper.jsx';

const logError = vi.hoisted(() => vi.fn());

vi.mock('react-i18next', () => {
  const t = (key) => key;
  return { useTranslation: () => ({ t }) };
});
vi.mock('../../logging/systemLogger.js', () => ({ default: { debug() {}, info() {}, warn() {}, error: logError } }));
vi.mock('../DocumentLoader/DocumentLoader.js', () => ({
  default: ({ children }) => createElement('div', { 'data-loader': '' }, children),
}));
vi.mock('../DocumentThumbnailList.jsx', () => ({ default: () => null }));
vi.mock('../DocumentViewer/DocumentViewer.jsx', () => { throw new Error('chunk load failed'); });

const context = { allPages: [{ sourceKey: 'a', allPagesIndex: 0 }] };
let container;
let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  logError.mockReset();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const render = (isMobileView) => act(async () => {
  root.render(createElement(ErrorBoundary, null,
    createElement(ViewerContext.Provider, { value: context },
      createElement(DocumentConsumerWrapper, { isMobileView, initialized: true }))));
});

/** Let the lazy parts settle until the selector matches. */
const waitForElement = (selector) => vi.waitFor(async () => {
  await act(async () => { await Promise.resolve(); });
  expect(container.querySelector(selector)).not.toBeNull();
});

it('offers a reload in place of a document view that could not be loaded', async () => {
  const reload = vi.fn();
  vi.stubGlobal('location', { href: 'https://host.example/viewer/', reload });
  await render(true);
  await waitForElement('[data-loader]');

  await render(false);
  await waitForElement('[role="alert"]');

  // The loader and what it has loaded stay; the error page has not replaced the whole viewer.
  expect(container.querySelector('[data-loader] [role="alert"]')).not.toBeNull();
  const buttons = [...container.querySelectorAll('[role="alert"] button')];
  expect(buttons.map((button) => button.textContent)).toEqual(['errorBoundary.reload']);
  buttons[0].click();
  expect(reload).toHaveBeenCalledTimes(1);
  expect(logError).toHaveBeenCalledWith('A part of the viewer could not be loaded', expect.any(Object));
});
