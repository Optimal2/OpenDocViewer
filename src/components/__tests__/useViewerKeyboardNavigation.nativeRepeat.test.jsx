// @vitest-environment jsdom
// File: src/components/__tests__/useViewerKeyboardNavigation.nativeRepeat.test.jsx
/**
 * The browser repeats keydown for a held key. Delete and Arrow Left act once per press: the first
 * press changes what the next one would act on.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';

import { useViewerKeyboardNavigation } from '../DocumentViewer/hooks/useViewerKeyboardNavigation.js';

const never = () => false;

let root;
let calls;

function Viewer({ actions }) {
  const [activePane, setActivePane] = useState('compare');
  useViewerKeyboardNavigation({
    ...actions,
    isComparing: true,
    activePane,
    activatePrimaryPane: () => {
      actions.activatePrimaryPane();
      setActivePane('primary');
    },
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
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  calls = [];
  const actions = Object.fromEntries(
    [
      'activatePrimaryPane',
      'closeCompare',
      'hideCurrentPageFromSelection',
      'hideCurrentDocumentFromSelection',
    ].map((name) => [name, () => { calls.push(name); }])
  );
  root = createRoot(document.createElement('div'));
  act(() => { root.render(createElement(Viewer, { actions })); });
});

afterEach(() => {
  act(() => { root.unmount(); });
  vi.unstubAllGlobals();
});

it.each([
  ['Delete', false, 'hideCurrentPageFromSelection'],
  ['Ctrl+Delete', true, 'hideCurrentDocumentFromSelection'],
])('hides once for a held %s and again for a new press', (_label, ctrlKey, action) => {
  const press = { key: 'Delete', code: 'Delete', ctrlKey };
  send('keydown', press);
  const repeatsLeftToBrowser = [
    send('keydown', { ...press, repeat: true }),
    send('keydown', { ...press, repeat: true }),
  ];
  expect(calls).toEqual([action]);
  expect(repeatsLeftToBrowser).toEqual([false, false]);

  send('keyup', press);
  send('keydown', press);
  expect(calls).toEqual([action, action]);
});

it('closes compare mode on a new press of Arrow Left, not while the key is held', () => {
  const press = { key: 'ArrowLeft', code: 'ArrowLeft' };
  send('keydown', press);
  const repeatLeftToBrowser = send('keydown', { ...press, repeat: true });
  expect(calls).toEqual(['activatePrimaryPane']);
  expect(repeatLeftToBrowser).toBe(false);

  send('keyup', press);
  send('keydown', press);
  expect(calls).toEqual(['activatePrimaryPane', 'closeCompare']);
});
