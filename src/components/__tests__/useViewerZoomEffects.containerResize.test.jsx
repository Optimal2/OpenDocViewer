// @vitest-environment jsdom
// File: src/components/__tests__/useViewerZoomEffects.containerResize.test.jsx
/**
 * A fit mode follows the size of the viewer container, also after another view (print selection,
 * overlay or curtain) has replaced the container element for a while.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement, useRef } from 'react';
import { createRoot } from 'react-dom/client';

import { useViewerZoomEffects } from '../DocumentViewer/hooks/useViewerZoomEffects.js';

const noop = () => {};
const never = () => false;
const ZOOM_STATE = { mode: 'FIT_WIDTH', scale: 1 };

let container;
let root;
let observers;
let renderer;
let documentRenderRef;

/** Stand-in for the browser's observer: the test decides when an element changes size. */
class ManualResizeObserver {
  constructor(callback) {
    this.callback = callback;
    this.elements = new Set();
    observers.push(this);
  }

  observe(element) { this.elements.add(element); }

  unobserve(element) { this.elements.delete(element); }

  disconnect() { this.elements.clear(); }
}

/** Holds the container element the way DocumentViewer does: it is removed while another view is open. */
function Viewer({ otherViewOpen }) {
  const viewerContainerRef = useRef(null);
  useViewerZoomEffects({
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
    hasActiveModalDialog: never,
    isEditableTarget: never,
  });
  return otherViewOpen ? null : createElement('div', { id: 'viewerContainer', ref: viewerContainerRef });
}

const show = (otherViewOpen) => act(() => { root.render(createElement(Viewer, { otherViewOpen })); });
const containerElement = () => container.querySelector('#viewerContainer');
const observersOf = (element) => observers.filter((observer) => observer.elements.has(element));

/** Change the size of an element and count the fits that follow. */
const fitsAfterResize = (element) => {
  act(() => { vi.runAllTimers(); });
  renderer.fitToWidth.mockClear();
  act(() => {
    observersOf(element).forEach((observer) => observer.callback([], observer));
    vi.runAllTimers();
  });
  return renderer.fitToWidth.mock.calls.length;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', ManualResizeObserver);
  observers = [];
  renderer = { fitToWidth: vi.fn() };
  documentRenderRef = { current: renderer };
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => { root.unmount(); });
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('fits the page to a new container size after another view has been open', () => {
  show(false);
  const firstElement = containerElement();
  expect(fitsAfterResize(firstElement)).toBe(1);

  show(true);
  show(false);
  const secondElement = containerElement();
  expect(secondElement).not.toBe(firstElement);

  expect(fitsAfterResize(secondElement)).toBe(1);
  expect(observersOf(firstElement)).toHaveLength(0);
});
