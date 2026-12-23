// @vitest-environment node
// File: src/integrations/__tests__/parentBridge.test.js
/**
 * Unit tests for the same-origin parent bridge: the payload is copied, and members that cannot be
 * cloned are dropped without losing the rest of the payload.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFromParent } from '../parentBridge.js';

function installParent(members) {
  vi.stubGlobal('window', {
    parent: { location: { href: 'http://viewer.example/host' }, ...members },
    opener: null,
  });
}

function documents() {
  return [{ documentId: 'doc-1', files: [{ id: 'file-1', url: '/files/1.pdf' }] }];
}

describe('readFromParent', () => {
  afterEach(() => vi.unstubAllGlobals());

  // Control: passes before and after the fix.
  it('returns a copy of a plain payload', () => {
    const payload = { documents: documents() };
    installParent({ ODV_BOOTSTRAP: payload });

    const result = readFromParent();

    expect(result).toEqual({ source: 'parent', data: { documents: documents() } });
    expect(result.data).not.toBe(payload);
  });

  it('keeps the payload and drops the function when ODV_BOOTSTRAP carries one', () => {
    installParent({ ODV_BOOTSTRAP: { documents: documents(), onReady: () => {} } });

    expect(readFromParent()).toEqual({ source: 'parent', data: { documents: documents() } });
  });

  it('keeps the payload and drops the function when the legacy model carries one', () => {
    installParent({ model: { documents: documents(), onReady: () => {} } });

    expect(readFromParent()).toEqual({ source: 'parent', data: { documents: documents() } });
  });
});
