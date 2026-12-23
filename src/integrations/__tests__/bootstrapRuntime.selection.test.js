// File: src/integrations/__tests__/bootstrapRuntime.selection.test.js
// @vitest-environment node
/**
 * Which documents the startup detection hands to the viewer when the page that hosts it exposes a
 * payload: only those named by `sessiondata.caseIds`, and none when an explicit session URL was
 * requested (docs-src/integrations.md, docs-src/architecture.md).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ODV_BOOTSTRAP_MODES, bootstrapDetect } from '../bootstrapRuntime.js';

const ORIGIN = 'https://viewer.example';

const objectModel = {
  SessionId: 'session',
  UserId: 'user',
  PortableDocuments: Object.fromEntries(['101', '102', '103'].map((id) => [`key-${id}`, {
    DocumentId: id,
    FileCollection: { file: { FileId: `file-${id}`, FileName: `${id}.pdf`, FilePath: `files/${id}.pdf` } },
  }])),
};
const neutralBundle = {
  session: { id: 'session' },
  documents: ['101', '102', '103'].map((id) => ({ documentId: id, files: [{ id, url: `/files/${id}.pdf`, ext: 'pdf' }] })),
};

/** Open the viewer with this query string in a page that exposes this payload. */
function openInHostPage(search, payload) {
  const href = `${ORIGIN}/viewer/${search}`;
  vi.stubGlobal('window', {
    location: { href, origin: ORIGIN, search },
    parent: { location: { href: `${ORIGIN}/host/` }, ODV_BOOTSTRAP: payload },
  });
}

const withCaseIds = (caseIds) => `?sessiondata=${encodeURIComponent(btoa(JSON.stringify({ caseIds })))}`;
const documentIds = (result) => result.bundle?.documents.map((entry) => entry.documentId);

describe('startup with a payload from the host page', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([
    ['an object-document model', objectModel],
    ['a neutral bundle', neutralBundle],
  ])('opens only the documents named by caseIds from %s', async (_name, payload) => {
    openInHostPage(withCaseIds([103, '101']), payload);

    const result = await bootstrapDetect();

    expect(result.mode).toBe(ODV_BOOTSTRAP_MODES.PARENT_PAGE);
    expect(documentIds(result)).toEqual(['101', '103']);
  });

  it('opens no document when caseIds matches none of them', async () => {
    openInHostPage(withCaseIds(['999']), objectModel);

    const result = await bootstrapDetect();

    expect(result.bundle).toBeUndefined();
    expect(result.mode).toBe(ODV_BOOTSTRAP_MODES.DEMO);
  });

  it('does not open the host page payload when the requested session URL fails', async () => {
    openInHostPage('?sessionurl=/host/bundle.json', neutralBundle);
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: false, status: 404, statusText: 'Not Found', url: `${ORIGIN}/host/bundle.json`, text: async () => '',
    })));

    const result = await bootstrapDetect();

    expect(result.bundle).toBeUndefined();
    expect(result.debugInfo.hostPayloadSource).toBe('session-url-unavailable');
  });
});
