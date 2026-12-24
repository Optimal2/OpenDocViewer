// @vitest-environment jsdom
// File: src/components/__tests__/pageNavigationField.test.jsx
/**
 * The page field of the toolbar (DocumentToolbar/PageNavigationButtons.jsx):
 *
 * - a field that was focused but not typed in commits nothing, and shows the page the viewer has
 *   moved to in the meantime;
 * - in compare mode a typed page number goes to the pane the field was opened for, also when the
 *   other pane becomes the navigation target before the field loses focus.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('../../utils/printUtils.js', () => Object.fromEntries([
  'handlePrint', 'handlePrintAll', 'handlePrintRange', 'handlePrintSequence', 'handlePrintCurrentComparison',
  'handlePrintCompareOverlay', 'handlePrintCompareCurtain', 'handlePdfOutput', 'handlePdfCurrent',
  'handlePdfCurrentComparison', 'handlePdfCompareOverlay', 'handlePdfCompareCurtain', 'downloadPdfBlob',
  'printPdfBlob',
].map((name) => [name, vi.fn()])));
vi.mock('../../logging/userLogger.js', () => ({ default: { submitPrint: vi.fn() } }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en', changeLanguage: () => Promise.resolve() },
  }),
}));

const { default: DocumentToolbar } = await import('../DocumentToolbar/DocumentToolbar.jsx');
const { default: PageNavigationButtons } = await import('../DocumentToolbar/PageNavigationButtons.jsx');
const { default: usePrintPipeline } = await import('../DocumentToolbar/usePrintPipeline.js');

const TOTAL_PAGES = 50;
const PAGES = Array.from({ length: TOTAL_PAGES }, () => ({}));
const NEUTRAL_IMAGE = { rotation: 0, brightness: 100, contrast: 100, grayscale: 0, invert: false };
const noop = () => {};

let mounted = null;

/**
 * @param {Function} Component
 * @param {Object} initialProps
 * @returns {Promise<{ container:HTMLElement, input:HTMLInputElement, rerender:function(Object): Promise<void> }>}
 */
async function mount(Component, initialProps = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  let props = initialProps;
  const render = () => act(() => root.render(createElement(Component, props)));
  await render();
  return {
    container,
    input: /** @type {HTMLInputElement} */ (container.querySelector('.page-number-input')),
    rerender: async (next) => { props = { ...props, ...next }; await render(); },
  };
}

const focus = (input) => act(() => { input.focus(); });
const blur = (input) => act(() => { input.blur(); });

/** React listens to `input`; set the value through the native setter so it notices the change. */
const type = (input, text) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
});

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});
afterEach(async () => {
  if (mounted) {
    await act(() => mounted.root.unmount());
    mounted.container.remove();
    mounted = null;
  }
  vi.unstubAllGlobals();
});

describe('page field: focused but not typed in', () => {
  /** The button group with a page state of its own, the way the viewer drives it. */
  function Pager({ onGoToPage }) {
    const [page, setPage] = useState(1);
    return createElement(PageNavigationButtons, {
      prevPageDisabled: page <= 1,
      nextPageDisabled: page >= TOTAL_PAGES,
      firstPageDisabled: page <= 1,
      lastPageDisabled: page >= TOTAL_PAGES,
      handleFirstPage: () => setPage(1),
      handleLastPage: () => setPage(TOTAL_PAGES),
      handlePrevPage: () => setPage((current) => current - 1),
      handleNextPage: () => setPage((current) => current + 1),
      pageNumber: page,
      totalPages: TOTAL_PAGES,
      onGoToPage: (next) => { onGoToPage(next); setPage(next); },
    });
  }

  it.each([
    ['blur', (input) => blur(input)],
    ['Enter', (input) => act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    })],
  ])('%s keeps the page a navigation button has moved to', async (_label, leave) => {
    const onGoToPage = vi.fn();
    const { container, input } = await mount(Pager, { onGoToPage });
    await focus(input);
    await act(() => { container.querySelector('[aria-label="toolbar.lastPage"]').click(); });
    expect(input.getAttribute('aria-valuenow')).toBe(String(TOTAL_PAGES));

    await leave(input);
    expect(input.getAttribute('aria-valuenow')).toBe(String(TOTAL_PAGES));
    expect(input.value).toBe(`${TOTAL_PAGES} / ${TOTAL_PAGES}`);
  });

  it('still commits a typed page number on blur', async () => {
    const onGoToPage = vi.fn();
    const { input } = await mount(Pager, { onGoToPage });
    await focus(input);
    await type(input, '7');
    await blur(input);
    expect(onGoToPage).toHaveBeenCalledWith(7);
    expect(input.value).toBe(`7 / ${TOTAL_PAGES}`);
  });

  it('commits nothing when a typed page number is dropped with Escape', async () => {
    const onGoToPage = vi.fn();
    const { input } = await mount(Pager, { onGoToPage });
    await focus(input);
    await type(input, '7');
    await act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    });
    expect(onGoToPage).not.toHaveBeenCalled();
    expect(input.value).toBe(`1 / ${TOTAL_PAGES}`);
  });
});

describe('page field in compare mode', () => {
  const documentRenderRef = { current: null };
  const compareRef = { current: null };
  const viewerContainerRef = { current: null };

  /** The real toolbar with page 3 in the left pane and page 40 in the right one. */
  function Toolbar({ activePane = 'primary', shift = false, setVisiblePageNumber, setVisibleComparePageNumber }) {
    const printPipeline = usePrintPipeline({
      pageNumber: 3,
      totalPages: TOTAL_PAGES,
      comparePageNumber: 40,
      comparePageNumberDisplay: 40,
      setComparePageNumber: noop,
      isComparing: true,
      allPages: PAGES,
      documentRenderRef,
      compareRef,
      viewerContainerRef,
      openPrintDialog: noop,
      closePrintDialog: noop,
    });
    return createElement(DocumentToolbar, {
      pageNumber: 3,
      totalPages: TOTAL_PAGES,
      prevPageDisabled: false,
      nextPageDisabled: false,
      firstPageDisabled: false,
      lastPageDisabled: false,
      setPageNumber: noop,
      setComparePageNumber: noop,
      setVisiblePageNumber,
      setVisibleComparePageNumber,
      zoomIn: noop,
      zoomOut: noop,
      fitToScreen: noop,
      fitToCustomWidth: noop,
      fitToWidth: noop,
      documentRenderRef,
      compareRef,
      viewerContainerRef,
      printPipeline,
      handleCompare: noop,
      isComparing: true,
      activePane,
      navigationModifierState: { shift, ctrl: false },
      comparePageNumber: 40,
      comparePageNumberDisplay: 40,
      primaryImageProperties: NEUTRAL_IMAGE,
      compareImageProperties: NEUTRAL_IMAGE,
      handleRotationChange: noop,
      handleBrightnessChange: noop,
      handleContrastChange: noop,
      resetImageProperties: noop,
      allPages: PAGES,
    });
  }

  const setters = () => ({ setVisiblePageNumber: vi.fn(), setVisibleComparePageNumber: vi.fn() });

  it('commits a typed page number to the pane the field was opened for', async () => {
    const spies = setters();
    const { input, rerender } = await mount(Toolbar, spies);
    await focus(input);
    await type(input, '5');
    // A press in the right pane makes it active before the field loses focus.
    await rerender({ activePane: 'compare' });
    await blur(input);
    expect(spies.setVisibleComparePageNumber).not.toHaveBeenCalled();
    expect(spies.setVisiblePageNumber).toHaveBeenCalledWith(5);
  });

  it('commits a page number typed for the right pane to the right pane', async () => {
    const spies = setters();
    const { input, rerender } = await mount(Toolbar, { ...spies, activePane: 'compare' });
    await focus(input);
    await type(input, '5');
    await rerender({ activePane: 'primary' });
    await blur(input);
    expect(spies.setVisibleComparePageNumber).toHaveBeenCalledWith(5);
    expect(spies.setVisiblePageNumber).not.toHaveBeenCalled();
  });

  it.each([
    ['the other pane becomes active', { activePane: 'compare' }],
    ['Shift is held down', { shift: true }],
  ])('leaves the other pane alone when nothing was typed and %s', async (_label, change) => {
    const spies = setters();
    const { input, rerender } = await mount(Toolbar, spies);
    await focus(input);
    await rerender(change);
    await blur(input);
    expect(spies.setVisibleComparePageNumber).not.toHaveBeenCalled();
  });
});
