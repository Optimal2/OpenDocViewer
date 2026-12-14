// @vitest-environment jsdom
// File: src/components/__tests__/toolbarImageTools.test.jsx
/**
 * The main toolbar's image group (90° buttons, PDF resolution, brightness, contrast, reset)
 * against the real toolbar, wired to the real pane state (hooks/usePaneImageAdjustments.js +
 * compareTransformReducer) the way DocumentViewer.jsx wires it.
 *
 * - Fine tuning enabled (the default): the group is not in the toolbar at all, with one page and
 *   in compare mode, whatever the Fine tuning toggle shows. Its controls are in the zone at the
 *   top-left corner of each page (compareZoomOverlay.test.jsx, tests/ui/pane-zone.spec.mjs).
 * - The retired `compare.adjust.toolbarMode` ('mirror' | 'hide') changes nothing either way.
 * - `fineTune.enabled: false`: there are no zones, and the toolbar holds the group. It writes to
 *   the pane state and shows the pane's live values in compare mode.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement, Fragment, useReducer, useState } from 'react';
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
const { default: usePrintPipeline } = await import('../DocumentToolbar/usePrintPipeline.js');
const { default: CompareTransformControls } = await import('../DocumentViewer/CompareTransformControls.jsx');
const { usePaneImageAdjustments } = await import('../DocumentViewer/hooks/usePaneImageAdjustments.js');
const { INITIAL_COMPARE_TRANSFORM_STATE, compareTransformReducer } = await import('../../utils/compareTransform.js');

const noop = () => {};
const documentRenderRef = { current: null };
const compareRef = { current: null };
const viewerContainerRef = { current: null };

/** The group's controls; the PDF-resolution button is checked by its icon. */

const COARSE = {
  rotateLeft: '.editing-tools [aria-label="toolbar.rotateLeft90"]',
  rotateRight: '.editing-tools [aria-label="toolbar.rotateRight90"]',
  brightness: '.editing-tools [aria-label="toolbar.adjustBrightness"]',
  contrast: '.editing-tools [aria-label="toolbar.adjustContrast"]',
  reset: '.editing-tools .toolbar-reset-adjustments',
};

/** @param {boolean} isComparing */
function Viewer({ isComparing, expose }) {
  const [transforms, dispatch] = useReducer(compareTransformReducer, INITIAL_COMPARE_TRANSFORM_STATE);
  const adjustments = usePaneImageAdjustments({ isComparing, dispatchCompareTransform: dispatch });
  const [fineTuneVisible, setFineTuneVisible] = useState(false);
  const pipeline = usePrintPipeline({
    printEnabled: true,
    isDocumentLoading: false,
    memoryPressureStage: 'normal',
    pageNumber: 1,
    pageNumberDisplay: 1,
    totalPages: 2,
    totalPagesDisplay: 2,
    comparePageNumber: 2,
    comparePageNumberDisplay: 2,
    setComparePageNumber: noop,
    isComparing,
    sessionTotalPages: 2,
    allPages: [{}, {}],
    bundle: null,
    hasActiveSelection: false,
    visibleOriginalPageNumbers: [],
    selectionIncludedCount: 0,
    printSelectionSequenceLocked: false,
    documentRenderRef,
    compareRef,
    viewerContainerRef,
    isPrintDialogOpen: false,
    openPrintDialog: noop,
    closePrintDialog: noop,
  });
  const primaryImageProperties = { ...adjustments.primaryImageAdjustments, rotation: 0 };
  const compareImageProperties = { ...adjustments.compareImageAdjustments, rotation: 0 };
  expose.adjustments = adjustments;
  expose.transforms = transforms;
  expose.dispatch = dispatch;

  const panel = (pane) => createElement(CompareTransformControls, {
    pane,
    transform: transforms[pane],
    imageProperties: pane === 'compare' ? compareImageProperties : primaryImageProperties,
    imageHandlers: adjustments.compareImageHandlers,
    onAction: dispatch,
  });

  return createElement(Fragment, null,
    createElement('div', { className: 'harness-toolbar' }, createElement(DocumentToolbar, {
      pageNumber: 1,
      totalPages: 2,
      prevPageDisabled: true,
      nextPageDisabled: false,
      firstPageDisabled: true,
      lastPageDisabled: false,
      setPageNumber: noop,
      setComparePageNumber: noop,
      zoomIn: noop,
      zoomOut: noop,
      fitToScreen: noop,
      fitToCustomWidth: noop,
      fitToWidth: noop,
      documentRenderRef,
      compareRef,
      viewerContainerRef,
      printPipeline: pipeline,
      handleCompare: noop,
      isComparing,
      comparePageNumber: isComparing ? 2 : null,
      comparePageNumberDisplay: isComparing ? 2 : null,
      primaryImageProperties,
      compareImageProperties,
      compareTransforms: transforms,
      handleRotationChange: (delta, target) => dispatch({ type: 'rotate', target, delta }),
      handleBrightnessChange: adjustments.handleBrightnessChange,
      handleContrastChange: adjustments.handleContrastChange,
      resetImageProperties: adjustments.resetImageProperties,
      fineTuneVisible,
      onToggleFineTune: () => setFineTuneVisible((visible) => !visible),
      allPages: [{}, {}],
    })),
    fineTuneVisible ? createElement('div', { className: 'harness-primary' }, panel('primary')) : null,
    fineTuneVisible && isComparing ? createElement('div', { className: 'harness-compare' }, panel('compare')) : null,
  );
}

async function renderViewer({ isComparing = true } = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const expose = { adjustments: null, transforms: null };
  const props = { isComparing, expose };
  const render = () => act(() => root.render(createElement(Viewer, props)));
  await render();
  return {
    container,
    expose,
    /** @param {Partial<typeof props>} next */
    rerender: async (next) => { Object.assign(props, next); await render(); },
    cleanup: async () => {
      await act(() => root.unmount());
      container.remove();
    },
  };
}

/** Presses the toolbar's Fine tuning toggle. @param {HTMLElement} container */
async function toggleFineTune(container) {
  const toggle = /** @type {HTMLButtonElement} */ (container.querySelector('.harness-toolbar .fine-tune-toggle'));
  await act(() => { toggle.click(); });
}

/** @param {HTMLElement} container */
function coarsePresence(container) {
  return Object.fromEntries(Object.entries(COARSE).map(([key, selector]) => [key, !!container.querySelector(selector)]));
}

const ALL_PRESENT = { rotateLeft: true, rotateRight: true, brightness: true, contrast: true, reset: true };
const ALL_ABSENT = { rotateLeft: false, rotateRight: false, brightness: false, contrast: false, reset: false };

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});
afterEach(() => {
  delete window.__ODV_CONFIG__;
  vi.unstubAllGlobals();
});

describe('fine tuning enabled (default): the toolbar has no image group', () => {
  it.each([
    ['with one page shown', false],
    ['in compare mode', true],
  ])('%s, whether fine tuning is shown or hidden', async (_label, isComparing) => {
    const { container, cleanup } = await renderViewer({ isComparing });
    expect(container.querySelector('.editing-tools')).toBeNull();
    expect(coarsePresence(container)).toEqual(ALL_ABSENT);
    expect(container.querySelector('.harness-toolbar [aria-label="toolbar.imageAdjustments"]')).toBeNull();
    await toggleFineTune(container);
    expect(container.querySelectorAll('.compare-transform-controls')).toHaveLength(isComparing ? 2 : 1);
    expect(container.querySelector('.editing-tools')).toBeNull();
    await cleanup();
  });

  it('leaves no separator behind where the group stood', async () => {
    const { container, cleanup } = await renderViewer();
    const toolbar = container.querySelector('.harness-toolbar .toolbar');
    // Nothing but the spacer follows the last separator's own group: no separator stands
    // directly before the spacer.
    const spacer = toolbar.querySelector('.toolbar-spacer');
    expect(spacer.previousElementSibling.classList.contains('separator')).toBe(false);
    await cleanup();
  });

  it.each(['mirror', 'hide', 'Hidden'])('the retired compare.adjust.toolbarMode %s changes nothing', async (toolbarMode) => {
    window.__ODV_CONFIG__ = { compare: { adjust: { toolbarMode } } };
    const { container, cleanup } = await renderViewer();
    expect(container.querySelector('.editing-tools')).toBeNull();
    await toggleFineTune(container);
    expect(container.querySelector('.editing-tools')).toBeNull();
    await cleanup();
  });

  it('the one toggle shows the panel of both pages, and neither panel has a switch of its own', async () => {
    const { container, cleanup } = await renderViewer();
    await toggleFineTune(container);
    for (const pane of ['primary', 'compare']) {
      expect(container.querySelector(`.harness-${pane} .compare-transform-controls`)).not.toBeNull();
      expect(container.querySelector(`.harness-${pane} .compare-transform-toggle`)).toBeNull();
    }
    expect(container.querySelector('.fine-tune-toggle').getAttribute('aria-pressed')).toBe('true');
    await cleanup();
  });
});

describe('fineTune.enabled false: the toolbar holds the image group', () => {
  beforeEach(() => {
    window.__ODV_CONFIG__ = { fineTune: { enabled: false } };
  });

  it.each([
    ['with one page shown', false],
    ['in compare mode', true],
  ])('has every control of the group %s, and no Fine tuning toggle', async (_label, isComparing) => {
    const { container, cleanup } = await renderViewer({ isComparing });
    expect(container.querySelector('.fine-tune-toggle')).toBeNull();
    expect(coarsePresence(container)).toEqual(ALL_PRESENT);
    const groupIcons = [...container.querySelectorAll('.editing-tools > button > .material-icons, .editing-tools > .toolbar-menu-shell > button > .material-icons')]
      .map((node) => node.textContent);
    expect(groupIcons).toEqual(['rotate_left', 'rotate_right', 'high_quality', 'brightness_6', 'tonality', 'restart_alt']);
    // A separator stands before the group.
    expect(container.querySelector('.editing-tools').previousElementSibling.classList.contains('separator')).toBe(true);
    await cleanup();
  });

  it('the retired compare.adjust.toolbarMode hide does not hide it', async () => {
    window.__ODV_CONFIG__ = { fineTune: { enabled: false }, compare: { adjust: { toolbarMode: 'hide' } } };
    const { container, cleanup } = await renderViewer();
    expect(coarsePresence(container)).toEqual(ALL_PRESENT);
    await cleanup();
  });

  it('displays the pane values in compare mode, and writes to the same pane state', async () => {
    const { container, expose, cleanup } = await renderViewer();
    const brightnessButton = () => container.querySelector(COARSE.brightness);
    const contrastButton = () => container.querySelector(COARSE.contrast);
    const resetButton = () => container.querySelector(COARSE.reset);

    // Neutral: no value chip, nothing marked.
    expect(brightnessButton().querySelector('.toolbar-adjustment-value')).toBeNull();
    expect(resetButton().classList.contains('is-active')).toBe(false);

    // The pane state changes; the toolbar displays it.
    await act(() => { expose.adjustments.compareImageHandlers.onBrightnessChange({ target: { value: 140 } }, 'primary'); });
    expect(brightnessButton().classList.contains('is-active')).toBe(true);
    expect(brightnessButton().querySelector('.toolbar-adjustment-value').textContent).toBe('140');
    expect(brightnessButton().getAttribute('title')).toBe('toolbar.adjustBrightness (140 %)');
    expect(resetButton().classList.contains('is-active')).toBe(true);

    // Grayscale and invert have no toolbar control of their own, but the toolbar still shows that
    // the pane is adjusted.
    await act(() => { expose.adjustments.clearImageAdjustments('primary'); });
    expect(resetButton().classList.contains('is-active')).toBe(false);
    await act(() => { expose.adjustments.compareImageHandlers.onInvertChange({ target: { type: 'checkbox', checked: true } }, 'primary'); });
    expect(resetButton().classList.contains('is-active')).toBe(true);
    await act(() => { expose.adjustments.clearImageAdjustments('primary'); });

    // The toolbar writes through the same handler.
    await act(() => { contrastButton().click(); });
    const slider = /** @type {HTMLInputElement} */ (container.querySelector('.toolbar-adjustment-slider'));
    expect(slider.value).toBe('100');
    await act(() => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setValue.call(slider, '60');
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(expose.adjustments.primaryImageAdjustments.contrast).toBe(60);
    expect(contrastButton().querySelector('.toolbar-adjustment-value').textContent).toBe('60');

    // In compare mode the toolbar reset is the full reset of the pane.
    await act(() => { expose.adjustments.compareImageHandlers.onGrayscaleChange({ target: { value: 50 } }, 'primary'); });
    await act(() => { container.querySelector(COARSE.rotateRight).click(); });
    expect(expose.transforms.primary.rotation).toBe(90);
    await act(() => { resetButton().click(); });
    expect(expose.adjustments.primaryImageAdjustments).toMatchObject({ contrast: 100, grayscale: 0, invert: false });
    expect(expose.transforms.primary.rotation).toBe(0);
    await cleanup();
  });

  it('marks the toolbar reset while only the pane transform is set', async () => {
    const { container, expose, cleanup } = await renderViewer();
    const resetButton = () => container.querySelector(COARSE.reset);

    // No image adjustment: the marker starts off.
    expect(resetButton().classList.contains('is-active')).toBe(false);

    // A pane-only scale lights the marker; back to identity clears it.
    await act(() => { expose.dispatch({ type: 'set', target: 'primary', transform: { scale: 1.5 } }); });
    expect(resetButton().classList.contains('is-active')).toBe(true);
    await act(() => { expose.dispatch({ type: 'reset', target: 'primary' }); });
    expect(resetButton().classList.contains('is-active')).toBe(false);

    // A pane-only pan offset lights the marker; back to identity clears it.
    await act(() => { expose.dispatch({ type: 'set', target: 'primary', transform: { dx: 12, dy: -7 } }); });
    expect(resetButton().classList.contains('is-active')).toBe(true);
    await act(() => { expose.dispatch({ type: 'reset', target: 'primary' }); });
    expect(resetButton().classList.contains('is-active')).toBe(false);

    // A pane-only fine rotation lights the marker; the toolbar reset clears it.
    await act(() => { expose.dispatch({ type: 'set', target: 'primary', transform: { rotation: 4.6 } }); });
    expect(resetButton().classList.contains('is-active')).toBe(true);
    await act(() => { resetButton().click(); });
    expect(resetButton().classList.contains('is-active')).toBe(false);
    await cleanup();
  });

  it('has no value chips with one page shown', async () => {
    const { container, expose, cleanup } = await renderViewer({ isComparing: false });
    await act(() => { expose.adjustments.compareImageHandlers.onBrightnessChange({ target: { value: 140 } }, 'primary'); });
    expect(container.querySelector('.toolbar-adjustment-value')).toBeNull();
    await cleanup();
  });
});
