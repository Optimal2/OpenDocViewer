// @vitest-environment jsdom
// File: src/hooks/__tests__/usePresence.test.jsx
/**
 * usePresence: something hidden stays mounted for its leaving animation, and only then.
 * - Where motion is allowed, `mounted` outlives `shown` by `leaveMs` and `leaving` says so.
 * - Showing again while leaving cancels the wait.
 * - With reduced motion, or where the preference cannot be read (jsdom has no matchMedia),
 *   `mounted` follows `shown` at once.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import usePresence from '../usePresence.js';

const LEAVE_MS = 110;

/** @param {{ shown: boolean, seen: Array<string> }} props */
function Probe({ shown, seen }) {
  const { mounted, leaving } = usePresence(shown, LEAVE_MS);
  seen.push(`${mounted ? 'mounted' : 'gone'}${leaving ? ' leaving' : ''}`);
  return mounted ? createElement('div', { className: leaving ? 'panel is-leaving' : 'panel' }) : null;
}

async function mount(shown) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  const seen = [];
  const render = (next) => act(() => root.render(createElement(Probe, { shown: next, seen })));
  await render(shown);
  return {
    container,
    seen,
    render,
    cleanup: async () => {
      await act(() => root.unmount());
      container.remove();
    },
  };
}

/** @param {boolean} reduce What `(prefers-reduced-motion: reduce)` answers. */
function stubMotionPreference(reduce) {
  vi.stubGlobal('matchMedia', (query) => ({ matches: reduce && /reduce/.test(query), media: query }));
}

describe('usePresence', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps a hidden panel mounted and marked as leaving for the leaving time, then lets it go', async () => {
    stubMotionPreference(false);
    const { container, seen, render, cleanup } = await mount(true);
    expect(container.querySelector('.panel')).not.toBeNull();

    await render(false);
    // No render in between in which the panel was gone: it would have been unmounted and remounted.
    expect(seen).not.toContain('gone');
    expect(container.querySelector('.panel.is-leaving')).not.toBeNull();

    await act(() => { vi.advanceTimersByTime(LEAVE_MS - 1); });
    expect(container.querySelector('.panel.is-leaving')).not.toBeNull();
    await act(() => { vi.advanceTimersByTime(1); });
    expect(container.querySelector('.panel')).toBeNull();
    await cleanup();
  });

  it('shown again while leaving: back at once, and the old wait does not take it away', async () => {
    stubMotionPreference(false);
    const { container, render, cleanup } = await mount(true);
    await render(false);
    await act(() => { vi.advanceTimersByTime(40); });
    await render(true);
    expect(container.querySelector('.panel')).not.toBeNull();
    expect(container.querySelector('.panel.is-leaving')).toBeNull();
    await act(() => { vi.advanceTimersByTime(LEAVE_MS * 3); });
    expect(container.querySelector('.panel')).not.toBeNull();
    expect(container.querySelector('.panel.is-leaving')).toBeNull();
    await cleanup();
  });

  it('starts hidden without ever having been mounted', async () => {
    stubMotionPreference(false);
    const { container, seen, render, cleanup } = await mount(false);
    expect(seen).toEqual(['gone']);
    await render(true);
    expect(container.querySelector('.panel')).not.toBeNull();
    await cleanup();
  });

  it('with reduced motion nothing lingers', async () => {
    stubMotionPreference(true);
    const { container, render, cleanup } = await mount(true);
    await render(false);
    expect(container.querySelector('.panel')).toBeNull();
    await cleanup();
  });

  it('where the preference cannot be read nothing lingers', async () => {
    vi.stubGlobal('matchMedia', undefined);
    const { container, render, cleanup } = await mount(true);
    await render(false);
    expect(container.querySelector('.panel')).toBeNull();
    await cleanup();
  });
});
