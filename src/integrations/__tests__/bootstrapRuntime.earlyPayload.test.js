// File: src/integrations/__tests__/bootstrapRuntime.earlyPayload.test.js
// @vitest-environment node
/**
 * A host page may put its payload in `window.ODV = { __pending: payload }` before the viewer's
 * script loads (docs-src/integrations.md): the startup detection opens that payload.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const ORIGIN = 'https://viewer.example';
const payload = {
  bundle: {
    session: { id: 'session' },
    documents: [{ documentId: '101', files: [{ id: '101', url: '/files/101.pdf', ext: 'pdf' }] }],
  },
};

beforeEach(() => { vi.resetModules(); });
afterEach(() => { vi.unstubAllGlobals(); });

it('opens a payload that was queued before the script loaded, once', async () => {
  const page = { location: { href: `${ORIGIN}/viewer/`, origin: ORIGIN, search: '' }, ODV: { __pending: payload } };
  vi.stubGlobal('window', page);

  const { ODV_BOOTSTRAP_MODES, bootstrapDetect } = await import('../bootstrapRuntime.js');
  const result = await bootstrapDetect();

  expect(result.mode).toBe(ODV_BOOTSTRAP_MODES.JS_API);
  expect(result.bundle.documents.map((entry) => entry.documentId)).toEqual(['101']);
  expect(page.ODV.__pending).toBeUndefined();
  expect(page.ODV.start).toBeTypeOf('function');
});
