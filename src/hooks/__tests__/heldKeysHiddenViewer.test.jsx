// @vitest-environment jsdom
// File: src/hooks/__tests__/heldKeysHiddenViewer.test.jsx
/**
 * The viewer is hidden, not unmounted, while the window is narrow (DocumentConsumerWrapper.jsx).
 * A key held when that happens may be released before the viewer is shown again, where no
 * listener sees it: the held state must be gone when the viewer comes back.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Activity, act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { useNavigationModifierState } from '../useNavigationModifierState.js';
import { useKeyTipsHeld } from '../useKeyTipsHeld.js';

let root;
let latest;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
  latest = undefined;
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

function ModifierProbe() {
  latest = useNavigationModifierState();
  return createElement('output', { 'data-state': JSON.stringify(latest) });
}

function KeyTipsProbe() {
  latest = useKeyTipsHeld();
  return createElement('output', { 'data-state': String(latest) });
}

const show = (Probe, mode) => act(async () => root.render(createElement(Activity, { mode }, createElement(Probe))));
const hold = (init) => act(async () => {
  window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
});

it.each([
  ['Shift', { key: 'Shift', shiftKey: true }, { shift: true, ctrl: false }],
  ['Ctrl', { key: 'Control', ctrlKey: true }, { shift: false, ctrl: true }],
])('forgets a held %s when the viewer is hidden and shown again', async (_name, init, held) => {
  await show(ModifierProbe, 'visible');
  await hold(init);
  expect(latest).toEqual(held);

  await show(ModifierProbe, 'hidden');
  await show(ModifierProbe, 'visible');
  expect(latest).toEqual({ shift: false, ctrl: false });
});

it('forgets a held key tips key when the viewer is hidden and shown again', async () => {
  await show(KeyTipsProbe, 'visible');
  await hold({ key: '?', code: 'Minus', shiftKey: true });
  expect(latest).toBe(true);

  await show(KeyTipsProbe, 'hidden');
  await show(KeyTipsProbe, 'visible');
  expect(latest).toBe(false);
});
