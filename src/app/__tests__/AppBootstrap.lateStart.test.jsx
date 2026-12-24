// @vitest-environment jsdom
// File: src/app/__tests__/AppBootstrap.lateStart.test.jsx
/**
 * window.ODV.start(...) after startup has been decided: the call is ignored, and what is shown
 * stays. The real startup detection runs; only the network answer is replaced.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

const viewerProps = vi.hoisted(() => ({ last: null }));

vi.mock('../../i18n.js', () => ({}));
vi.mock('react-i18next', () => {
  const t = (key, options) => options?.defaultValue || key;
  return { useTranslation: () => ({ ready: true, t }) };
});
vi.mock('../OpenDocViewer.jsx', () => ({
  default: (props) => {
    viewerProps.last = props;
    return null;
  },
}));
vi.mock('../../utils/performanceOverlayFlag.js', () => ({ isPerformanceOverlayEnabled: () => false }));

const { default: AppBootstrap } = await import('../AppBootstrap.jsx');

const FIRST = { folder: '/docs', extension: 'png', endNumber: 3 };
const LATE = { folder: '/other', extension: 'png', endNumber: 5 };

let container;
let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  viewerProps.last = null;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  window.ODV.__pending = undefined;
  window.history.replaceState(null, '', '/');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function open(address = '/') {
  window.history.replaceState(null, '', address);
  await act(async () => { root.render(createElement(AppBootstrap)); });
  await vi.waitFor(async () => {
    await act(async () => { await Promise.resolve(); });
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();
  });
}
const start = (payload) => act(async () => { window.ODV.start(payload); });

it('keeps the open documents when the host calls start() again', async () => {
  await open();
  await start(FIRST);
  expect(viewerProps.last).toMatchObject(FIRST);

  await start(LATE);
  expect(viewerProps.last).toMatchObject(FIRST);
});

it('keeps the demo documents when the host calls start() after a demo button was pressed', async () => {
  await open();
  await act(async () => { container.querySelector('button').click(); });
  expect(viewerProps.last).toMatchObject({ demoMode: true });

  await start(LATE);
  expect(viewerProps.last).toMatchObject({ demoMode: true });
});

it('keeps the failure message when the host calls start() after a requested session failed', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 401, statusText: 'Unauthorized', text: async () => '' })));
  await open('/?sessionurl=/fake-session.json');
  expect(container.querySelector('[role="alert"]')).not.toBeNull();

  await start(LATE);
  expect(container.querySelector('[role="alert"]')).not.toBeNull();
  expect(viewerProps.last).toBeNull();
});
