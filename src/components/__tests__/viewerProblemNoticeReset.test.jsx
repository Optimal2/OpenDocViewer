// @vitest-environment jsdom
// File: src/components/__tests__/viewerProblemNoticeReset.test.jsx
/**
 * The "Reset session" button of the problem notice (ViewerProblemNotice.jsx) with
 * `viewer.problemNotice.resetSessionTarget: 'none'`: the viewer reloads nothing itself, and the
 * embedding page is told so that it can do the recovery (docs-src/runtime-configuration.md). A
 * same-origin parent gets the event, any other parent gets the message.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import ViewerProblemNotice from '../ViewerProblemNotice.jsx';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key, options) => (options && options.defaultValue) || key,
    i18n: { language: 'en' },
  }),
}));

const EVENT_NAME = 'odv:session-reset-requested';
const HOST_ORIGIN = 'https://host.example';
const originalParent = Object.getOwnPropertyDescriptor(window, 'parent');

let mounted = null;

/** @param {Object} parent Stand-in for the embedding window. */
async function clickReset(parent) {
  Object.defineProperty(window, 'parent', { configurable: true, value: parent });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  mounted = { container, root };
  await act(() => root.render(createElement(ViewerProblemNotice, {
    error: 'The session has ended',
    pageLoadState: { failedPages: 2, expectedPages: 3 },
    loadingRunActive: false,
  })));
  await act(() => { container.querySelector('.viewer-problem-notice-button.primary').click(); });
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  window.__ODV_CONFIG__ = {
    viewer: { problemNotice: { resetSessionTarget: 'none', resetSessionAllowedOrigin: HOST_ORIGIN } },
  };
});
afterEach(async () => {
  if (mounted) {
    await act(() => mounted.root.unmount());
    mounted.container.remove();
    mounted = null;
  }
  Object.defineProperty(window, 'parent', originalParent);
  delete window.__ODV_CONFIG__;
  vi.unstubAllGlobals();
});

describe('problem notice: reset with target none', () => {
  it('sends the event to a same-origin parent and does not reload it', async () => {
    const reload = vi.fn();
    const dispatchEvent = vi.fn(() => true);
    await clickReset({ location: { href: window.location.href, reload }, dispatchEvent, postMessage: vi.fn() });
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    const event = dispatchEvent.mock.calls[0][0];
    expect(event.type).toBe(EVENT_NAME);
    expect(event.detail).toMatchObject({ reason: 'loader-error', failedPages: 2, expectedPages: 3 });
    expect(reload).not.toHaveBeenCalled();
  });

  it('posts the message to a parent of another origin', async () => {
    const postMessage = vi.fn();
    await clickReset({
      get location() { throw new Error('Not readable from another origin'); },
      postMessage,
    });
    expect(postMessage).toHaveBeenCalledTimes(1);
    const [message, targetOrigin] = postMessage.mock.calls[0];
    expect(message).toMatchObject({ type: EVENT_NAME, detail: { reason: 'loader-error' } });
    expect(targetOrigin).toBe(HOST_ORIGIN);
  });
});

describe('problem notice: dismissal', () => {
  it('stays dismissed while more pages fail, and returns with the next load', async () => {
    window.__ODV_CONFIG__ = {
      viewer: {
        problemNotice: {
          enabled: true, dismissible: true, showResetSessionButton: false, showReloadButton: false,
          showForFailedPages: true, requireLoadComplete: false, minFailedPages: 1, failedPageRatio: 0,
        },
      },
    };
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    mounted = { container, root };
    const draw = (failedPages, loadingRunActive) => act(() => root.render(createElement(ViewerProblemNotice, {
      error: null,
      pageLoadState: { failedPages, expectedPages: 9 },
      loadingRunActive,
    })));
    const notice = () => container.querySelector('.viewer-problem-notice');

    await draw(1, true);
    expect(notice()).not.toBeNull();
    await act(() => { container.querySelector('.viewer-problem-notice-button').click(); });
    expect(notice()).toBeNull();
    await draw(2, true);
    expect(notice()).toBeNull();
    await draw(2, false);
    expect(notice()).toBeNull();
    await draw(1, true);
    expect(notice()).not.toBeNull();
  });
});
