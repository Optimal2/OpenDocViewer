// @vitest-environment jsdom
// File: src/app/__tests__/AppBootstrap.strictMode.test.jsx
/**
 * A development build renders the shell inside React.StrictMode, which mounts every effect twice.
 * A payload queued by window.ODV.start(...) before the shell mounts must still open the viewer.
 * The real startup detection runs.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const viewerProps = vi.hoisted(() => ({ last: null }));

vi.mock('../../i18n.js', () => ({}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ ready: true, t: (key, options) => options?.defaultValue || key }),
}));
vi.mock('../OpenDocViewer.jsx', () => ({
  default: (props) => {
    viewerProps.last = props;
    return null;
  },
}));
vi.mock('../../utils/performanceOverlayFlag.js', () => ({ isPerformanceOverlayEnabled: () => false }));

const { default: AppBootstrap } = await import('../AppBootstrap.jsx');

const PATTERN = { folder: '/docs', extension: 'png', endNumber: 3 };

let root;
let container;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  viewerProps.last = null;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  container.remove();
  window.ODV.__pending = undefined;
  vi.unstubAllGlobals();
});

it('opens the queued payload when the shell is mounted twice under StrictMode', async () => {
  window.ODV.start(PATTERN);

  await act(async () => { root.render(createElement(StrictMode, null, createElement(AppBootstrap))); });
  await vi.waitFor(async () => {
    await act(async () => { await Promise.resolve(); });
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();
  });

  expect(container.querySelector('#endNumber')).toBeNull();
  expect(viewerProps.last).toMatchObject(PATTERN);
});
