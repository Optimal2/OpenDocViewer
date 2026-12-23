// @vitest-environment jsdom
// File: src/app/__tests__/AppBootstrap.hostApi.test.jsx
/**
 * The host API window.ODV.start(...) with the real startup detection: a payload opens the viewer
 * whether the host calls start() before the shell mounts or after the detection has run.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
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

const flush = () => act(async () => { await new Promise((resolve) => { setTimeout(resolve, 0); }); });

async function mount() {
  await act(async () => { root.render(createElement(AppBootstrap)); });
  await flush();
}

describe('window.ODV.start', () => {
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

  it('opens the viewer when called before the shell mounts', async () => {
    window.ODV.start(PATTERN);
    await mount();
    expect(viewerProps.last).toMatchObject(PATTERN);
  });

  it('opens the viewer when called after startup detection has finished', async () => {
    await mount();
    expect(container.querySelector('#endNumber')).not.toBeNull();
    await act(async () => { window.ODV.start(PATTERN); });
    await flush();
    expect(viewerProps.last).toMatchObject(PATTERN);
  });
});
