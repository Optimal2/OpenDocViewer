// @vitest-environment jsdom
// File: src/components/__tests__/printSelectionHeldKeys.test.jsx
/**
 * A held key in the print selection workspace: adding, removing, selecting and closing happen once
 * per press. The browser sends the repeats of a held key as keydown events with `repeat` set.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import PrintSelectionWorkspace from '../PrintSelectionWorkspace.jsx';

vi.mock('react-i18next', () => {
  const t = (key, options) => (options && options.defaultValue) || key;
  return { useTranslation: () => ({ t, i18n: { language: 'en' } }) };
});

const PAGES = [
  { documentId: 'A', documentNumber: 1, totalDocuments: 2, documentPageNumber: 1, documentPageCount: 2, thumbnailStatus: 1 },
  { documentId: 'A', documentNumber: 1, totalDocuments: 2, documentPageNumber: 2, documentPageCount: 2, thumbnailStatus: 1 },
  { documentId: 'B', documentNumber: 2, totalDocuments: 2, documentPageNumber: 1, documentPageCount: 1, thumbnailStatus: 1 },
];
const BUNDLE = { documents: [{ documentId: 'A' }, { documentId: 'B' }] };
const ALL = [1, 2, 3];

let container;
let root;
let onCancel;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  onCancel = vi.fn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(() => root.render(createElement(PrintSelectionWorkspace, {
    allPages: PAGES, bundle: BUNDLE, initialSequence: ALL, onSave: () => {}, onCancel,
  })));
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const tiles = (side) => Array.from(container.querySelectorAll(`.print-selection-panel-${side} .print-selection-tile`));
const lightbox = () => container.querySelector('.print-selection-lightbox');
/** The pages in the selection, 1-based. */
const selection = () => tiles('right').map((tile) => Number(tile.getAttribute('data-selection-page')) + 1);

/** Opens the enlarged page from the tile's Show page button. */
async function openPage(side, position) {
  await act(() => { tiles(side)[position].nextElementSibling.click(); });
  expect(lightbox()).not.toBeNull();
}

async function press(key, init = {}, target = document.body) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  await act(() => { target.dispatchEvent(event); });
  return event;
}

describe('a held key in the print selection workspace', () => {
  it('removes one page for a held Space and the next page for a new press', async () => {
    await openPage('right', 0);
    await press(' ');
    expect(selection()).toEqual([2, 3]);

    const repeats = [await press(' ', { repeat: true }), await press(' ', { repeat: true })];
    expect(selection()).toEqual([2, 3]);
    expect(repeats.map((event) => event.defaultPrevented)).toEqual([true, true]);

    await press(' ');
    expect(selection()).toEqual([3]);
  });

  it('changes a page shown from the left panel once for a held Space', async () => {
    await openPage('left', 1);
    await press(' ');
    expect(selection()).toEqual([1, 3]);
    await press(' ', { repeat: true });
    expect(selection()).toEqual([1, 3]);
    await press(' ');
    expect(selection()).toHaveLength(3);
  });

  it('keeps the repeats of Enter from the add and remove buttons only', async () => {
    await openPage('right', 0);
    const remove = container.querySelector('.print-selection-lightbox-remove-action');
    const step = Array.from(container.querySelectorAll('.print-selection-lightbox-step')).pop();
    // The browser clicks the button for every keydown that is not prevented.
    expect((await press('Enter', {}, remove)).defaultPrevented).toBe(false);
    expect((await press('Enter', { repeat: true }, remove)).defaultPrevented).toBe(true);
    expect((await press('Enter', { repeat: true }, step)).defaultPrevented).toBe(false);
  });

  it('closes the enlarged page with Escape and leaves the workspace only on a new press', async () => {
    await openPage('right', 0);
    await press('Escape');
    expect(lightbox()).toBeNull();
    const repeat = await press('Escape', { repeat: true });
    expect(onCancel).not.toHaveBeenCalled();
    expect(repeat.defaultPrevented).toBe(true);
    await press('Escape');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('switches the selection of a tile once for a held Ctrl+Space', async () => {
    const pressed = () => tiles('right')[0].getAttribute('aria-pressed');
    await press(' ', { ctrlKey: true }, tiles('right')[0]);
    expect(pressed()).toBe('true');
    const repeat = await press(' ', { ctrlKey: true, repeat: true }, tiles('right')[0]);
    expect(pressed()).toBe('true');
    expect(repeat.defaultPrevented).toBe(true);
    await press(' ', { ctrlKey: true }, tiles('right')[0]);
    expect(pressed()).toBe('false');
  });
});
