// @vitest-environment jsdom
// File: src/components/__tests__/useViewerZoomEffects.heldPrintShortcut.test.jsx
/**
 * Ctrl+P held: the press opens the viewer's print dialog, and the repeats of the held key (keydown
 * events with `repeat` set) are kept from the browser, which would open its own print dialog too.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useRef } from 'react';
import { createRoot } from 'react-dom/client';

import { useViewerZoomEffects } from '../DocumentViewer/hooks/useViewerZoomEffects.js';

const noop = () => {};
const ZOOM_STATE = { mode: 'ACTUAL_SIZE', scale: 1 };

let root;
let dialogOpen;
let openDialog;

const isDialogOpen = () => dialogOpen;
const never = () => false;

function Viewer({ behavior, printEnabled }) {
  const documentRenderRef = useRef(null);
  const viewerContainerRef = useRef(null);
  useViewerZoomEffects({
    printEnabled,
    zoom: 1,
    zoomState: ZOOM_STATE,
    setZoomState: noop,
    documentRenderRef,
    viewerContainerRef,
    imageRotationKey: '0',
    isComparing: false,
    thumbnailWidth: 200,
    pageNumber: 1,
    zoomIn: noop,
    zoomOut: noop,
    onOpenPrintDialog: openDialog,
    keyboardPrintShortcutBehavior: behavior,
    hasActiveModalDialog: isDialogOpen,
    isEditableTarget: never,
  });
  return null;
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  dialogOpen = false;
  openDialog = vi.fn(() => { dialogOpen = true; });
  root = createRoot(document.createElement('div'));
});

afterEach(() => {
  act(() => { root.unmount(); });
  vi.unstubAllGlobals();
});

const show = (behavior) => act(() => { root.render(createElement(Viewer, { behavior })); });

function pressPrint(repeat) {
  const event = new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, repeat, bubbles: true, cancelable: true });
  act(() => { window.dispatchEvent(event); });
  return event;
}

it('keeps the repeats of a held Ctrl+P from the browser once the print dialog is open', () => {
  show('dialog');
  expect(pressPrint(false).defaultPrevented).toBe(true);
  expect(openDialog).toHaveBeenCalledTimes(1);

  expect(pressPrint(true).defaultPrevented).toBe(true);
  expect(openDialog).toHaveBeenCalledTimes(1);
});

it('leaves Ctrl+P to the browser, held or not, when the site has chosen that', () => {
  show('browser');
  expect(pressPrint(false).defaultPrevented).toBe(false);
  expect(pressPrint(true).defaultPrevented).toBe(false);
  expect(openDialog).not.toHaveBeenCalled();
});

it.each([
  ['dialog', true, true], ['disabled', true, true], ['browser', false, true], ['browser', true, false],
])('applies %s on the first press inside a modal (enabled %s)', (behavior, printEnabled, blocked) => {
  dialogOpen = true;
  act(() => root.render(createElement(Viewer, { behavior, printEnabled })));
  expect(pressPrint(false).defaultPrevented).toBe(blocked);
  expect(openDialog).not.toHaveBeenCalled();
});
