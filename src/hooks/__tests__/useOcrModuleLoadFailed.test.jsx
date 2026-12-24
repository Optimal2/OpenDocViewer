// @vitest-environment jsdom
// File: src/hooks/__tests__/useOcrModuleLoadFailed.test.jsx
/**
 * useOcrModuleLoad tells a module that is still loading from one whose load has failed: both are
 * null, but only the second will never give the pages a text layer.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

const mocks = vi.hoisted(() => ({ loadOcrModule: vi.fn() }));

vi.mock('../../utils/ocrLoader.js', () => ({ loadOcrModule: mocks.loadOcrModule }));
vi.mock('../../logging/systemLogger.js', () => ({
  default: { warn: vi.fn(), error: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const { useOcrModuleLoad } = await import('../useOcrModule.js');

let latest;
let root;

function Probe() {
  latest = useOcrModuleLoad();
  return null;
}

const mount = () => act(async () => root.render(createElement(Probe)));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mocks.loadOcrModule.mockReset();
  root = createRoot(document.createElement('div'));
});

afterEach(async () => {
  await act(async () => root.unmount());
  delete window.__ODV_CONFIG__;
  vi.unstubAllGlobals();
});

it('reports a failed load, and not while the module is on its way', async () => {
  let rejectLoad;
  mocks.loadOcrModule.mockImplementation(() => new Promise((_resolve, reject) => { rejectLoad = reject; }));
  window.__ODV_CONFIG__ = { ocr: { enabled: true } };

  await mount();
  expect(latest).toEqual({ ocrModule: null, loadFailed: false });

  await act(async () => { rejectLoad(new Error('chunk download failed')); });
  expect(latest).toEqual({ ocrModule: null, loadFailed: true });
});

it('reports no failure when the module arrives or is switched off', async () => {
  const module = { marker: 'ocr module' };
  mocks.loadOcrModule.mockResolvedValue(module);
  window.__ODV_CONFIG__ = { ocr: { enabled: true } };
  await mount();
  expect(latest).toEqual({ ocrModule: module, loadFailed: false });

  delete window.__ODV_CONFIG__;
  await mount();
  expect(latest).toEqual({ ocrModule: null, loadFailed: false });
});
