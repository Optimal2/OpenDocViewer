// @vitest-environment jsdom
// File: src/hooks/__tests__/useDocumentLoadSettledEvicted.test.jsx
/**
 * useDocumentLoadSettled with a very small full-image cache: a page can be rendered and evicted
 * before React commits it, so the hook never sees its image, only that it was rendered once.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import useDocumentLoadSettled from '../useDocumentLoadSettled.js';

const page = (index, overrides = {}) => ({ sourceKey: 'doc', pageIndex: index, status: 1, fullSizeStatus: 0, ...overrides });

let root;
let latest;

function Harness(props) {
  latest = useDocumentLoadSettled(props);
  return null;
}
const render = (props) => act(async () => { root.render(createElement(Harness, { enabled: true, ...props })); });

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  root = createRoot(document.createElement('div'));
  latest = undefined;
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('settles without the stall time when a page was evicted before it was seen rendered', async () => {
  const shown = page(0, { fullSizeStatus: 1, fullSizeRenderedOnce: true });
  await render({ pages: [shown, page(1)], loadingRunActive: false });
  expect(latest).toBe(false);
  await render({ pages: [shown, page(1, { fullSizeRenderedOnce: true })], loadingRunActive: false });
  expect(latest).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});
