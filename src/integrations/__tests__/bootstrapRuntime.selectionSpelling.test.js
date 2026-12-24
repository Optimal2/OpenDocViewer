// File: src/integrations/__tests__/bootstrapRuntime.selectionSpelling.test.js
// @vitest-environment node
/**
 * The selection in `sessiondata` limits the documents of the host page also when the host writes
 * its name with another capitalization than `caseIds`.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ODV_BOOTSTRAP_MODES, bootstrapDetect } from '../bootstrapRuntime.js';

const ORIGIN = 'https://viewer.example';

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each(['CaseIds', 'caseIDs'])('opens only the documents named by %s', async (property) => {
  const token = encodeURIComponent(btoa(JSON.stringify({ [property]: ['102'] })));
  const search = `?sessiondata=${token}`;
  vi.stubGlobal('window', {
    location: { href: `${ORIGIN}/viewer/${search}`, origin: ORIGIN, search },
    parent: {
      location: { href: `${ORIGIN}/host/` },
      ODV_BOOTSTRAP: {
        session: { id: 'session' },
        documents: ['101', '102', '103'].map((id) => ({ documentId: id, files: [{ id, url: `/files/${id}.pdf`, ext: 'pdf' }] })),
      },
    },
  });

  const result = await bootstrapDetect();

  expect(result.mode).toBe(ODV_BOOTSTRAP_MODES.PARENT_PAGE);
  expect(result.bundle.documents.map((entry) => entry.documentId)).toEqual(['102']);
});
