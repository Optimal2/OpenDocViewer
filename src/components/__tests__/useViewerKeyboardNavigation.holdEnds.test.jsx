// @vitest-environment jsdom
// File: src/components/__tests__/useViewerKeyboardNavigation.holdEnds.test.jsx
/**
 * A held navigation key turns pages until it is released. The release can report another `key` than
 * the press did (numeric keypad), and macOS sends none for a key released while Cmd is down.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

import { useViewerKeyboardNavigation } from '../DocumentViewer/hooks/useViewerKeyboardNavigation.js';

const never = () => false;

let root;
let steps;

function Viewer({ navigation }) {
  useViewerKeyboardNavigation({
    ...navigation,
    isComparing: false,
    compareNavigationEnabled: true,
    documentNavigationEnabled: true,
    shouldIgnoreViewerShortcut: never,
  });
  return null;
}

/** @returns {boolean} Whether the viewer left the event to the browser. */
const send = (type, init) => {
  let leftToBrowser = false;
  act(() => {
    leftToBrowser = window.dispatchEvent(
      new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init })
    );
  });
  return leftToBrowser;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  steps = [];
  const navigation = Object.fromEntries(
    ['goToPreviousPage', 'goToNextPage', 'goToPreviousDocument', 'goToNextDocument']
      .map((name) => [name, () => { steps.push(name); }])
  );
  root = createRoot(document.createElement('div'));
  act(() => { root.render(createElement(Viewer, { navigation })); });
});

afterEach(() => {
  act(() => { root.unmount(); });
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([
  ['ArrowDown', 'Numpad2', '2', 'goToNextPage'],
  ['PageDown', 'Numpad3', '3', 'goToNextPage'],
  ['ArrowUp', 'Numpad8', '8', 'goToPreviousPage'],
  ['PageUp', 'Numpad9', '9', 'goToPreviousPage'],
])('ends the hold of %s on %s when the release reports %s', (key, code, releasedKey, step) => {
  send('keydown', { key, code });
  send('keyup', { key: releasedKey, code });
  vi.advanceTimersByTime(1000);
  expect(steps).toEqual([step]);
});

it('keeps the hold when another key is released', () => {
  send('keydown', { key: 'ArrowDown', code: 'Numpad2' });
  send('keyup', { key: 'Shift', code: 'ShiftLeft' });
  vi.advanceTimersByTime(600);
  expect(steps).toEqual(['goToNextPage', 'goToNextPage', 'goToNextPage']);
});

it('does not take an empty code for the held key', () => {
  send('keydown', { key: 'ArrowDown' });
  send('keyup', { key: 'Shift' });
  vi.advanceTimersByTime(600);
  expect(steps).toEqual(['goToNextPage', 'goToNextPage', 'goToNextPage']);
});

it.each(['ArrowDown', 'ArrowUp'])('leaves Cmd+%s to the browser', (key) => {
  const leftToBrowser = send('keydown', { key, code: key, metaKey: true });
  vi.advanceTimersByTime(1000);
  expect(steps).toEqual([]);
  expect(leftToBrowser).toBe(true);
});

it.each([
  ['ArrowDown', 'goToNextPage'],
  ['PageUp', 'goToPreviousPage'],
])('ends the hold of %s when Cmd is pressed', (key, step) => {
  send('keydown', { key, code: key });
  send('keydown', { key: 'Meta', code: 'MetaLeft', metaKey: true });
  send('keydown', { key, code: key, metaKey: true, repeat: true });
  vi.advanceTimersByTime(1000);
  expect(steps).toEqual([step]);
});
