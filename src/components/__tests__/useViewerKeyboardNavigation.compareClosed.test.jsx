// @vitest-environment jsdom
// File: src/components/__tests__/useViewerKeyboardNavigation.compareClosed.test.jsx
/**
 * Compare mode can be closed with the mouse while a navigation key is held. A step for the compare
 * pane opens compare mode, so a held key must not take another step for that pane afterwards.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

import { useViewerKeyboardNavigation } from '../DocumentViewer/hooks/useViewerKeyboardNavigation.js';

const never = () => false;

let root;
let steps;
let navigation;

function Viewer({ isComparing, activePane }) {
  useViewerKeyboardNavigation({
    ...navigation,
    isComparing,
    activePane,
    compareNavigationEnabled: true,
    documentNavigationEnabled: true,
    shouldIgnoreViewerShortcut: never,
  });
  return null;
}

const show = (isComparing, activePane) => act(() => {
  root.render(createElement(Viewer, { isComparing, activePane }));
});
const send = (type, init) => act(() => {
  window.dispatchEvent(new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init }));
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  steps = [];
  navigation = Object.fromEntries(
    ['goToPreviousPage', 'goToNextPage', 'goToPreviousDocument', 'goToNextDocument']
      .map((name) => [name, (pane) => { steps.push([name, pane]); }])
  );
  root = createRoot(document.createElement('div'));
});

afterEach(() => {
  act(() => { root.unmount(); });
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([
  ['ArrowDown', { key: 'ArrowDown' }, 'compare', 'goToNextPage'],
  ['PageDown', { key: 'PageDown' }, 'compare', 'goToNextPage'],
  ['Shift+ArrowDown', { key: 'ArrowDown', shiftKey: true }, 'primary', 'goToNextPage'],
  ['Ctrl+ArrowDown', { key: 'ArrowDown', ctrlKey: true }, 'compare', 'goToNextDocument'],
  ['ArrowUp', { key: 'ArrowUp' }, 'compare', 'goToPreviousPage'],
  ['PageUp', { key: 'PageUp' }, 'compare', 'goToPreviousPage'],
  ['Shift+ArrowUp', { key: 'ArrowUp', shiftKey: true }, 'primary', 'goToPreviousPage'],
  ['Ctrl+ArrowUp', { key: 'ArrowUp', ctrlKey: true }, 'compare', 'goToPreviousDocument'],
])('takes no more steps for a held %s when compare mode is closed', (_name, init, activePane, step) => {
  show(true, activePane);
  send('keydown', init);
  vi.advanceTimersByTime(600);
  // One step at once and, after the start delay of 500 ms, one every 50 ms.
  expect(steps).toEqual([[step, 'compare'], [step, 'compare'], [step, 'compare']]);

  steps.length = 0;
  show(false, 'primary');
  vi.advanceTimersByTime(200);
  send('keydown', { ...init, repeat: true });
  vi.advanceTimersByTime(600);
  expect(steps).toEqual([]);

  // The next press is an ordinary one, for the only pane left.
  send('keyup', init);
  send('keydown', init);
  expect(steps).toEqual([[step, 'primary']]);
});

it.each([
  ['ArrowDown', 'goToNextPage'],
  ['ArrowUp', 'goToPreviousPage'],
])('keeps stepping the primary pane for a held %s when compare mode is closed', (key, step) => {
  show(true, 'primary');
  send('keydown', { key });
  vi.advanceTimersByTime(500);
  expect(steps).toEqual([[step, 'primary']]);

  show(false, 'primary');
  vi.advanceTimersByTime(100);
  expect(steps).toEqual([[step, 'primary'], [step, 'primary'], [step, 'primary']]);
});
