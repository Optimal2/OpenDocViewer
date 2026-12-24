// @vitest-environment jsdom
// File: src/components/__tests__/heldKeysOncePerPress.test.jsx
/**
 * Keys that close, stop or switch something act once per press. The browser sends the repeats of a
 * held key as keydown events with `repeat` set: a press of Escape that closed one thing must not go
 * on to close what lies under it.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, useContext, useRef } from 'react';
import { createRoot } from 'react-dom/client';

vi.mock('react-i18next', () => {
  const t = (key, options) => (options && options.defaultValue) || key;
  const i18n = { language: 'en', resolvedLanguage: 'en', changeLanguage: () => Promise.resolve() };
  return { useTranslation: () => ({ t, i18n }) };
});

import ThumbnailPaneEdge from '../DocumentViewer/ThumbnailPaneEdge.jsx';
import CompareZoomOverlay from '../DocumentViewer/CompareZoomOverlay.jsx';
import LoadPressureDialog from '../DocumentLoader/LoadPressureDialog.jsx';
import SignatureOverviewDialog from '../SignatureOverviewDialog.jsx';
import ReadAloudProvider from '../ReadAloudProvider.jsx';
import ReadAloudContext from '../../contexts/readAloudContext.js';
import { useThumbnailPaneWidth } from '../DocumentViewer/hooks/useThumbnailPaneWidth.js';
import { useCompareLayerGestures } from '../DocumentViewer/hooks/useCompareLayerGestures.js';
import { buildSignatureDocuments } from '../../utils/pdfSignatureDocuments.js';

let container;
let root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const render = (element) => act(() => root.render(element));

async function press(key, init = {}, target = document.body) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  await act(() => { target.dispatchEvent(event); });
  return event;
}

/** A repeat of Escape does nothing but is kept from the page; a new press acts. */
async function expectOncePerPress(action) {
  const repeat = await press('Escape', { repeat: true });
  expect(action).not.toHaveBeenCalled();
  expect(repeat.defaultPrevented).toBe(true);
  await press('Escape');
  expect(action).toHaveBeenCalledTimes(1);
}

/** The edge wired to the real width state, as DocumentViewer wires it. */
function EdgeHarness() {
  const state = useThumbnailPaneWidth();
  return createElement(ThumbnailPaneEdge, {
    width: state.thumbnailWidth,
    maxWidth: state.thumbnailWidthMax,
    ...state.thumbnailPaneEdge,
  });
}

function CompareViewHarness({ onClose }) {
  const stageRef = useRef(null);
  const layerRefs = useRef({ primary: null, compare: null });
  const { stageHandlers } = useCompareLayerGestures({
    isEnabled: () => true,
    stageRef,
    layerRefs,
    selected: 'compare',
    transforms: { primary: {}, compare: {} },
    onTransformAction: () => {},
    onClose,
  });
  return createElement('div', { ref: stageRef, ...stageHandlers });
}

describe('a held key acts once per press', () => {
  it('hides or shows the thumbnail pane once, while the arrows keep stepping', async () => {
    await render(createElement(EdgeHarness));
    const handle = () => container.querySelector('.thumbnail-pane-edge-handle');
    const width = () => Number(handle().getAttribute('aria-valuenow'));
    const start = width();
    await press('ArrowRight', {}, handle());
    const once = width();
    expect(once).toBeGreaterThan(start);
    await press('ArrowRight', { repeat: true }, handle());
    const shown = width();
    expect(shown).toBeGreaterThan(once);

    await press('Enter', {}, handle());
    expect(width()).toBe(0);
    const repeat = await press('Enter', { repeat: true }, handle());
    expect(width()).toBe(0);
    expect(repeat.defaultPrevented).toBe(true);

    await press(' ', {}, handle());
    expect(width()).toBe(shown);
    await press(' ', { repeat: true }, handle());
    expect(width()).toBe(shown);
  });

  it('closes a compare view only on a new press of Escape', async () => {
    const onClose = vi.fn();
    await render(createElement(CompareViewHarness, { onClose }));
    await expectOncePerPress(onClose);
  });

  it('folds the zone of a pane only on a new press of Escape', async () => {
    await render(createElement(CompareZoomOverlay, { value: 1, onInc: () => {}, onDec: () => {}, onAction: () => {} }));
    const head = container.querySelector('.odv-pane-tools-head');
    await act(() => { head.focus(); head.click(); });
    expect(head.getAttribute('aria-expanded')).toBe('true');
    await press('Escape', { repeat: true }, head);
    expect(head.getAttribute('aria-expanded')).toBe('true');
    await press('Escape', {}, head);
    expect(head.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes the signature overview only on a new press of Escape', async () => {
    const onClose = vi.fn();
    const documents = buildSignatureDocuments(
      [{ sourceKey: 'a1', allPagesIndex: 0, documentId: 'A', documentNumber: 1, totalDocuments: 1 }],
      { a1: { signatures: [{ integrity: 'intact' }] } }
    );
    await render(createElement(SignatureOverviewDialog, {
      isOpen: true, onClose, documents, onNavigate: () => {}, onOpenDetails: () => {},
    }));
    await expectOncePerPress(onClose);
  });

  it('stops a large load only on a new press of Escape', async () => {
    const onStop = vi.fn();
    await render(createElement(LoadPressureDialog, {
      open: true, summary: { phase: 'analysis', sourceCount: 2000 }, onStop, onContinue: () => {},
    }));
    await expectOncePerPress(onStop);
  });
});

describe('a held Escape while text is read aloud', () => {
  let cancel;
  let state;

  function Probe() {
    state = useContext(ReadAloudContext);
    return null;
  }

  beforeEach(() => {
    cancel = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { cancel, speak: () => {}, getVoices: () => [{ name: 'English US', lang: 'en-US', localService: true }] },
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class { constructor(text) { this.text = text; } },
    });
  });

  afterEach(() => {
    window.getSelection().removeAllRanges();
    delete window.speechSynthesis;
    delete window.SpeechSynthesisUtterance;
  });

  it('stops the reading only on a new press', async () => {
    await render(createElement(ReadAloudProvider, null, createElement(Probe)));
    const layer = document.createElement('div');
    layer.className = 'ocr-text-layer';
    layer.innerHTML = '<div class="ocr-text-layer-flow"><span class="ocr-text-layer-line">'
      + '<span class="ocr-text-layer-word">Hello</span></span></div>';
    container.parentNode.appendChild(layer);
    try {
      const range = document.createRange();
      range.selectNodeContents(layer);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      await act(() => { document.dispatchEvent(new Event('selectionchange')); });
      await act(() => { state.speak(); });
      expect(state.speaking).toBe(true);
      cancel.mockClear();

      await press('Escape', { repeat: true });
      expect(cancel).not.toHaveBeenCalled();
      await press('Escape');
      expect(cancel).toHaveBeenCalled();
    } finally {
      layer.remove();
    }
  });
});
